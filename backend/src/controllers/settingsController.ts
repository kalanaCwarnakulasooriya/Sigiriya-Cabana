import { Request, Response } from 'express';
import { env } from '../config/env';
import { DEFAULT_SETTINGS, Settings } from '../models';
import { getActivePaymentProvider } from '../services/paymentService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const getOrCreateSettings = async () => {
  let settings = await Settings.findOne().sort({ createdAt: 1 });
  if (!settings) {
    settings = await Settings.create({
      ...DEFAULT_SETTINGS,
      hasSeededAttractions: true,
      hasSeededGallery: true,
    });
  }
  return settings;
};

export const getSettings = asyncHandler(
  async (_req: Request, res: Response) => {
    const settings = await getOrCreateSettings();

    res.status(200).json({
      success: true,
      data: {
        ...settings.toObject(),
        enablePayHere: env.enablePayHere,
        paymentProvider: getActivePaymentProvider(),
        payhereSandbox: env.payhereSandbox,
      },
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
