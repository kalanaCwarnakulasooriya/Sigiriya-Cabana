import { Request, Response } from 'express';
import {
  DEFAULT_SETTINGS,
  LEGACY_DEFAULT_CONTACT_EMAIL,
  LEGACY_DEFAULT_HERO_IMAGE,
  LEGACY_DEFAULT_HERO_SUBTITLES,
  LEGACY_DEFAULT_HERO_TITLES,
  Settings,
} from '../models';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const getOrCreateSettings = async () => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create(DEFAULT_SETTINGS);
  } else {
    let dirty = false;
    if (
      !settings.contactEmail ||
      settings.contactEmail === LEGACY_DEFAULT_CONTACT_EMAIL
    ) {
      settings.contactEmail = DEFAULT_SETTINGS.contactEmail;
      dirty = true;
    }
    if (
      !settings.heroTitle ||
      (LEGACY_DEFAULT_HERO_TITLES as readonly string[]).includes(
        settings.heroTitle
      )
    ) {
      settings.heroTitle = DEFAULT_SETTINGS.heroTitle;
      dirty = true;
    }
    if (settings.heroImage === LEGACY_DEFAULT_HERO_IMAGE) {
      settings.heroImage = DEFAULT_SETTINGS.heroImage;
      dirty = true;
    }
    if (
      !settings.heroSubtitle ||
      (LEGACY_DEFAULT_HERO_SUBTITLES as readonly string[]).includes(
        settings.heroSubtitle
      )
    ) {
      settings.heroSubtitle = DEFAULT_SETTINGS.heroSubtitle;
      dirty = true;
    }
    if (!settings.whatsappReservations) {
      settings.whatsappReservations =
        settings.whatsappNumber || DEFAULT_SETTINGS.whatsappReservations;
      dirty = true;
    }
    if (!settings.whatsappHelp) {
      settings.whatsappHelp =
        settings.whatsappNumber || DEFAULT_SETTINGS.whatsappHelp;
      dirty = true;
    }
    if (!settings.whatsappGulf) {
      settings.whatsappGulf =
        settings.whatsappNumber || DEFAULT_SETTINGS.whatsappGulf;
      dirty = true;
    }
    if (!settings.propertyAddress) {
      settings.propertyAddress = DEFAULT_SETTINGS.propertyAddress;
      dirty = true;
    }
    if (!settings.mapCoordinates) {
      settings.mapCoordinates = DEFAULT_SETTINGS.mapCoordinates;
      dirty = true;
    }
    if (!settings.mapPinUrl) {
      settings.mapPinUrl = DEFAULT_SETTINGS.mapPinUrl;
      dirty = true;
    }
    if (!settings.checkInTime) {
      settings.checkInTime = DEFAULT_SETTINGS.checkInTime;
      dirty = true;
    }
    if (!settings.checkOutTime) {
      settings.checkOutTime = DEFAULT_SETTINGS.checkOutTime;
      dirty = true;
    }
    if (dirty) {
      await settings.save();
    }
  }
  return settings;
};

export const getSettings = asyncHandler(
  async (_req: Request, res: Response) => {
    const settings = await getOrCreateSettings();

    res.status(200).json({
      success: true,
      data: settings,
    });
  }
);

export const updateSettings = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      usdToLkrRate,
      whatsappNumber,
      whatsappReservations,
      whatsappHelp,
      whatsappGulf,
      contactEmail,
      heroTitle,
      heroSubtitle,
      heroImage,
      propertyAddress,
      mapCoordinates,
      mapPinUrl,
      checkInTime,
      checkOutTime,
      instagramUrl,
      facebookUrl,
    } = req.body as Record<string, unknown>;

    const settings = await getOrCreateSettings();

    if (usdToLkrRate !== undefined) {
      const rate = Number(usdToLkrRate);
      if (!Number.isFinite(rate) || rate < 1) {
        throw new AppError(
          'usdToLkrRate must be a valid number greater than or equal to 1.',
          400
        );
      }
      settings.usdToLkrRate = rate;
    }

    if (whatsappNumber !== undefined) {
      if (typeof whatsappNumber !== 'string' || !whatsappNumber.trim()) {
        throw new AppError('whatsappNumber cannot be empty.', 400);
      }
      settings.whatsappNumber = whatsappNumber.trim();
    }

    if (whatsappReservations !== undefined) {
      if (typeof whatsappReservations !== 'string') {
        throw new AppError('whatsappReservations must be a string.', 400);
      }
      const trimmed = whatsappReservations.trim();
      if (!trimmed) {
        throw new AppError(
          'Reservations & Info WhatsApp number cannot be empty.',
          400
        );
      }
      settings.whatsappReservations = trimmed;
      settings.whatsappNumber = trimmed;
    }

    if (whatsappHelp !== undefined) {
      if (typeof whatsappHelp !== 'string') {
        throw new AppError('whatsappHelp must be a string.', 400);
      }
      settings.whatsappHelp = whatsappHelp.trim();
    }

    if (whatsappGulf !== undefined) {
      if (typeof whatsappGulf !== 'string') {
        throw new AppError('whatsappGulf must be a string.', 400);
      }
      settings.whatsappGulf = whatsappGulf.trim();
    }

    if (contactEmail !== undefined) {
      if (
        typeof contactEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())
      ) {
        throw new AppError('contactEmail must be a valid email address.', 400);
      }
      settings.contactEmail = contactEmail.trim().toLowerCase();
    }

    if (heroTitle !== undefined) {
      if (typeof heroTitle !== 'string' || !heroTitle.trim()) {
        throw new AppError('heroTitle cannot be empty.', 400);
      }
      settings.heroTitle = heroTitle.trim();
    }

    if (heroSubtitle !== undefined) {
      if (typeof heroSubtitle !== 'string' || !heroSubtitle.trim()) {
        throw new AppError('heroSubtitle cannot be empty.', 400);
      }
      settings.heroSubtitle = heroSubtitle.trim();
    }

    if (heroImage !== undefined) {
      if (typeof heroImage !== 'string' || !heroImage.trim()) {
        throw new AppError('heroImage cannot be empty.', 400);
      }
      settings.heroImage = heroImage.trim();
    }

    if (propertyAddress !== undefined) {
      if (typeof propertyAddress !== 'string' || !propertyAddress.trim()) {
        throw new AppError('propertyAddress cannot be empty.', 400);
      }
      settings.propertyAddress = propertyAddress.trim();
    }

    if (mapCoordinates !== undefined) {
      if (typeof mapCoordinates !== 'string') {
        throw new AppError('mapCoordinates must be a string.', 400);
      }
      settings.mapCoordinates = mapCoordinates.trim();
    }

    if (mapPinUrl !== undefined) {
      if (typeof mapPinUrl !== 'string') {
        throw new AppError('mapPinUrl must be a string.', 400);
      }
      settings.mapPinUrl = mapPinUrl.trim();
    }

    if (checkInTime !== undefined) {
      if (typeof checkInTime !== 'string' || !checkInTime.trim()) {
        throw new AppError('checkInTime cannot be empty.', 400);
      }
      settings.checkInTime = checkInTime.trim();
    }

    if (checkOutTime !== undefined) {
      if (typeof checkOutTime !== 'string' || !checkOutTime.trim()) {
        throw new AppError('checkOutTime cannot be empty.', 400);
      }
      settings.checkOutTime = checkOutTime.trim();
    }

    if (instagramUrl !== undefined) {
      if (typeof instagramUrl !== 'string') {
        throw new AppError('instagramUrl must be a string.', 400);
      }
      settings.instagramUrl = instagramUrl.trim();
    }

    if (facebookUrl !== undefined) {
      if (typeof facebookUrl !== 'string') {
        throw new AppError('facebookUrl must be a string.', 400);
      }
      settings.facebookUrl = facebookUrl.trim();
    }

    await settings.save();

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      data: settings,
    });
  }
);
