import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  GALLERY_CATEGORIES,
  GalleryCategory,
  GalleryItem,
} from '../models';
import { deleteStoredImage } from '../services/cloudinaryService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const isValidCategory = (value: unknown): value is GalleryCategory => {
  return (
    typeof value === 'string' &&
    (GALLERY_CATEGORIES as readonly string[]).includes(value)
  );
};

export const getGalleryItems = asyncHandler(
  async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.visibleOnly === 'true') {
      filter.isVisible = true;
    }
    if (req.query.category && isValidCategory(req.query.category)) {
      filter.category = req.query.category;
    }

    const items = await GalleryItem.find(filter).sort({
      sortOrder: 1,
      createdAt: 1,
    });

    res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  }
);

export const createGalleryItem = asyncHandler(
  async (req: Request, res: Response) => {
    const { title, category, imageUrl, isVisible, sortOrder } =
      req.body as Record<string, unknown>;

    if (typeof title !== 'string' || !title.trim()) {
      throw new AppError('Gallery caption / title is required.', 400);
    }

    if (typeof imageUrl !== 'string' || !imageUrl.trim()) {
      throw new AppError('Gallery image URL is required.', 400);
    }

    const resolvedCategory: GalleryCategory = isValidCategory(category)
      ? category
      : 'Cabana';

    const totalExisting = await GalleryItem.countDocuments();

    const item = await GalleryItem.create({
      title: title.trim(),
      category: resolvedCategory,
      imageUrl: imageUrl.trim(),
      isVisible: typeof isVisible === 'boolean' ? isVisible : true,
      sortOrder: Number.isFinite(Number(sortOrder))
        ? Number(sortOrder)
        : totalExisting,
    });

    res.status(201).json({
      success: true,
      message: 'Gallery photo added successfully.',
      data: item,
    });
  }
);

export const updateGalleryItem = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid gallery item ID.', 400);
    }

    const item = await GalleryItem.findById(id);
    if (!item) {
      throw new AppError('Gallery item not found.', 404);
    }

    const { title, category, imageUrl, isVisible, sortOrder } =
      req.body as Record<string, unknown>;

    if (typeof title === 'string') {
      if (!title.trim()) {
        throw new AppError('Caption / title cannot be empty.', 400);
      }
      item.title = title.trim();
    }
    if (category !== undefined) {
      if (!isValidCategory(category)) {
        throw new AppError(
          `Invalid category. Allowed values: ${GALLERY_CATEGORIES.join(', ')}.`,
          400
        );
      }
      item.category = category;
    }
    if (typeof imageUrl === 'string' && imageUrl.trim()) {
      item.imageUrl = imageUrl.trim();
    }
    if (typeof isVisible === 'boolean') {
      item.isVisible = isVisible;
    }
    if (sortOrder !== undefined && Number.isFinite(Number(sortOrder))) {
      item.sortOrder = Number(sortOrder);
    }

    await item.save();

    res.status(200).json({
      success: true,
      message: 'Gallery item updated successfully.',
      data: item,
    });
  }
);

export const deleteGalleryItem = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid gallery item ID.', 400);
    }

    const item = await GalleryItem.findByIdAndDelete(id);
    if (!item) {
      throw new AppError('Gallery item not found.', 404);
    }

    await deleteStoredImage(item.imageUrl);

    res.status(200).json({
      success: true,
      message: `Gallery photo "${item.title}" deleted successfully.`,
    });
  }
);
