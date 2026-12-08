import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  ATTRACTION_ICONS,
  Attraction,
  AttractionIconKey,
  DEFAULT_ATTRACTIONS,
  DEFAULT_SETTINGS,
  Settings,
} from '../models';
import { deleteStoredImage } from '../services/cloudinaryService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const isValidIcon = (value: unknown): value is AttractionIconKey => {
  return (
    typeof value === 'string' &&
    (ATTRACTION_ICONS as readonly string[]).includes(value)
  );
};

const ensureDefaultAttractionsSeeded = async (): Promise<void> => {
  const existingCount = await Attraction.countDocuments();
  if (existingCount > 0) {
    return;
  }

  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create(DEFAULT_SETTINGS);
  }

  if (!settings.hasSeededAttractions) {
    await Attraction.insertMany(DEFAULT_ATTRACTIONS);
    settings.hasSeededAttractions = true;
    await settings.save();
  }
};

export const getAttractions = asyncHandler(
  async (req: Request, res: Response) => {
    await ensureDefaultAttractionsSeeded();

    const filter: Record<string, unknown> = {};
    if (req.query.activeOnly === 'true') {
      filter.isActive = true;
    }

    const attractions = await Attraction.find(filter).sort({
      sortOrder: 1,
      createdAt: 1,
    });

    res.status(200).json({
      success: true,
      count: attractions.length,
      data: attractions,
    });
  }
);

export const createAttraction = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      title,
      subtitle,
      description,
      distance,
      travelTime,
      bestTime,
      mapUrl,
      imageUrl,
      icon,
      isActive,
      sortOrder,
    } = req.body as Record<string, unknown>;

    if (typeof title !== 'string' || !title.trim()) {
      throw new AppError('Attraction title is required.', 400);
    }

    if (typeof description !== 'string' || !description.trim()) {
      throw new AppError('Attraction description is required.', 400);
    }

    const resolvedIcon: AttractionIconKey = isValidIcon(icon)
      ? icon
      : 'compass';

    const totalExisting = await Attraction.countDocuments();

    const attraction = await Attraction.create({
      title: title.trim(),
      subtitle:
        typeof subtitle === 'string' && subtitle.trim()
          ? subtitle.trim()
          : 'Cultural Triangle Landmark',
      description: description.trim(),
      distance: typeof distance === 'string' ? distance.trim() : '',
      travelTime: typeof travelTime === 'string' ? travelTime.trim() : '',
      bestTime: typeof bestTime === 'string' ? bestTime.trim() : '',
      mapUrl: typeof mapUrl === 'string' ? mapUrl.trim() : '',
      imageUrl:
        typeof imageUrl === 'string' && imageUrl.trim()
          ? imageUrl.trim()
          : '/images/sigiriya-lion-rock.jpg',
      icon: resolvedIcon,
      isActive: typeof isActive === 'boolean' ? isActive : true,
      sortOrder: Number.isFinite(Number(sortOrder))
        ? Number(sortOrder)
        : totalExisting,
    });

    await Settings.updateOne({}, { $set: { hasSeededAttractions: true } });

    res.status(201).json({
      success: true,
      message: 'Attraction created successfully.',
      data: attraction,
    });
  }
);

export const updateAttraction = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid attraction ID.', 400);
    }

    const attraction = await Attraction.findById(id);
    if (!attraction) {
      throw new AppError('Attraction not found.', 404);
    }

    const {
      title,
      subtitle,
      description,
      distance,
      travelTime,
      bestTime,
      mapUrl,
      imageUrl,
      icon,
      isActive,
      sortOrder,
    } = req.body as Record<string, unknown>;

    if (typeof title === 'string') {
      if (!title.trim()) {
        throw new AppError('Attraction title cannot be empty.', 400);
      }
      attraction.title = title.trim();
    }
    if (typeof subtitle === 'string') attraction.subtitle = subtitle.trim();
    if (typeof description === 'string') {
      if (!description.trim()) {
        throw new AppError('Attraction description cannot be empty.', 400);
      }
      attraction.description = description.trim();
    }
    if (typeof distance === 'string') attraction.distance = distance.trim();
    if (typeof travelTime === 'string')
      attraction.travelTime = travelTime.trim();
    if (typeof bestTime === 'string') attraction.bestTime = bestTime.trim();
    if (typeof mapUrl === 'string') attraction.mapUrl = mapUrl.trim();
    if (typeof imageUrl === 'string' && imageUrl.trim()) {
      attraction.imageUrl = imageUrl.trim();
    }
    if (isValidIcon(icon)) attraction.icon = icon;
    if (typeof isActive === 'boolean') attraction.isActive = isActive;
    if (sortOrder !== undefined && Number.isFinite(Number(sortOrder))) {
      attraction.sortOrder = Number(sortOrder);
    }

    await attraction.save();

    res.status(200).json({
      success: true,
      message: 'Attraction updated successfully.',
      data: attraction,
    });
  }
);

export const deleteAttraction = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid attraction ID.', 400);
    }

    const attraction = await Attraction.findByIdAndDelete(id);
    if (!attraction) {
      throw new AppError('Attraction not found.', 404);
    }

    await deleteStoredImage(attraction.imageUrl);

    res.status(200).json({
      success: true,
      message: `Attraction "${attraction.title}" deleted successfully.`,
    });
  }
);
