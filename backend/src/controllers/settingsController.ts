import { Request, Response } from 'express';
import {
  DEFAULT_SETTINGS,
  LEGACY_DEFAULT_HERO_IMAGE,
  LEGACY_DEFAULT_HERO_SUBTITLE,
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
    if (settings.heroImage === LEGACY_DEFAULT_HERO_IMAGE) {
      settings.heroImage = DEFAULT_SETTINGS.heroImage;
      dirty = true;
    }
    if (settings.heroSubtitle === LEGACY_DEFAULT_HERO_SUBTITLE) {
      settings.heroSubtitle = DEFAULT_SETTINGS.heroSubtitle;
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
      contactEmail,
      heroTitle,
      heroSubtitle,
      heroImage,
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

    await settings.save();

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      data: settings,
    });
  }
);
