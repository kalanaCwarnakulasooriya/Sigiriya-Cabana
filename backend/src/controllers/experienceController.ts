import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  DEFAULT_SETTINGS,
  EXPERIENCE_ICONS,
  Experience,
  ExperienceIconKey,
  Settings,
} from '../models';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const getExchangeRate = async (): Promise<number> => {
  const settings = await Settings.findOne().lean();
  return settings?.usdToLkrRate || DEFAULT_SETTINGS.usdToLkrRate;
};

const parseIcon = (raw: unknown): ExperienceIconKey => {
  if (
    typeof raw === 'string' &&
    EXPERIENCE_ICONS.includes(raw as ExperienceIconKey)
  ) {
    return raw as ExperienceIconKey;
  }
  return 'sparkles';
};

/**
 * GET /api/experiences
 * Public: fetches experiences; supports ?bookableOnly=true for BookingModal add-ons.
 */
export const getExperiences = asyncHandler(
  async (req: Request, res: Response) => {
    const bookableOnly = req.query.bookableOnly === 'true';

    const filter: Record<string, unknown> = {};
    if (bookableOnly) {
      filter.isActive = true;
      filter.isBookableAddon = true;
    }

    const experiences = await Experience.find(filter)
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: experiences.length,
      data: experiences,
    });
  }
);

/**
 * POST /api/experiences
 * Admin: creates a new experience / optional booking add-on.
 */
export const createExperience = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      name,
      description = '',
      priceUSD,
      priceLKR,
      icon,
      isBookableAddon = true,
      isActive = true,
      sortOrder = 0,
    } = req.body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim()) {
      throw new AppError('Experience name is required.', 400);
    }

    const parsedUsd = Number(priceUSD);
    if (!Number.isFinite(parsedUsd) || parsedUsd < 0) {
      throw new AppError('Price in USD must be a valid non-negative number.', 400);
    }

    const rate = await getExchangeRate();
    const parsedLkr =
      priceLKR !== undefined && priceLKR !== '' && priceLKR !== null
        ? Number(priceLKR)
        : Math.round(parsedUsd * rate);

    if (!Number.isFinite(parsedLkr) || parsedLkr < 0) {
      throw new AppError('Price in LKR must be a valid non-negative number.', 400);
    }

    const created = await Experience.create({
      name: name.trim(),
      description: typeof description === 'string' ? description.trim() : '',
      priceUSD: parsedUsd,
      priceLKR: parsedLkr,
      icon: parseIcon(icon),
      isBookableAddon: Boolean(isBookableAddon),
      isActive: Boolean(isActive),
      sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
    });

    res.status(201).json({
      success: true,
      message: 'Experience created successfully.',
      data: created,
    });
  }
);

/**
 * PUT /api/experiences/:id
 * Admin: updates an existing experience / add-on.
 */
export const updateExperience = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid experience ID.', 400);
    }

    const existing = await Experience.findById(id);
    if (!existing) {
      throw new AppError('Experience not found.', 404);
    }

    const {
      name,
      description,
      priceUSD,
      priceLKR,
      icon,
      isBookableAddon,
      isActive,
      sortOrder,
    } = req.body as Record<string, unknown>;

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        throw new AppError('Experience name cannot be empty.', 400);
      }
      existing.name = name.trim();
    }

    if (description !== undefined) {
      existing.description =
        typeof description === 'string' ? description.trim() : '';
    }

    if (priceUSD !== undefined) {
      const parsedUsd = Number(priceUSD);
      if (!Number.isFinite(parsedUsd) || parsedUsd < 0) {
        throw new AppError(
          'Price in USD must be a valid non-negative number.',
          400
        );
      }
      existing.priceUSD = parsedUsd;
    }

    if (priceLKR !== undefined && priceLKR !== '' && priceLKR !== null) {
      const parsedLkr = Number(priceLKR);
      if (!Number.isFinite(parsedLkr) || parsedLkr < 0) {
        throw new AppError(
          'Price in LKR must be a valid non-negative number.',
          400
        );
      }
      existing.priceLKR = parsedLkr;
    } else if (priceUSD !== undefined) {
      const rate = await getExchangeRate();
      existing.priceLKR = Math.round(existing.priceUSD * rate);
    }

    if (icon !== undefined) {
      existing.icon = parseIcon(icon);
    }

    if (isBookableAddon !== undefined) {
      existing.isBookableAddon = Boolean(isBookableAddon);
    }

    if (isActive !== undefined) {
      existing.isActive = Boolean(isActive);
    }

    if (sortOrder !== undefined && Number.isFinite(Number(sortOrder))) {
      existing.sortOrder = Number(sortOrder);
    }

    await existing.save();

    res.status(200).json({
      success: true,
      message: 'Experience updated successfully.',
      data: existing,
    });
  }
);

/**
 * DELETE /api/experiences/:id
 * Admin: removes an experience / add-on.
 */
export const deleteExperience = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid experience ID.', 400);
    }

    const deleted = await Experience.findByIdAndDelete(id);
    if (!deleted) {
      throw new AppError('Experience not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Experience deleted successfully.',
      data: deleted,
    });
  }
);
