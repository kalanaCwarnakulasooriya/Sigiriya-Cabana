import fs from 'fs/promises';
import path from 'path';
import { Request, Response } from 'express';
import { env } from '../config/env';
import {
  CLOUDINARY_FOLDER,
  deleteCloudinaryImageByPublicId,
  extractCloudinaryPublicId,
  uploadImageBufferToCloudinary,
  type CloudinaryUploadResult,
} from '../services/cloudinaryService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const formatUploadedFile = (
  file: Express.Multer.File,
  uploaded: CloudinaryUploadResult
) => ({
  filename: uploaded.publicId,
  publicId: uploaded.publicId,
  originalName: file.originalname,
  mimetype: file.mimetype,
  size: uploaded.bytes || file.size,
  url: uploaded.url,
});

export const uploadSingleImage = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file || !req.file.buffer) {
      throw new AppError(
        'No image file uploaded. Send multipart/form-data with field name "image".',
        400
      );
    }

    const uploaded = await uploadImageBufferToCloudinary(req.file.buffer);

    res.status(201).json({
      success: true,
      message: 'Image uploaded successfully.',
      data: formatUploadedFile(req.file, uploaded),
    });
  }
);

export const uploadMultipleImages = asyncHandler(
  async (req: Request, res: Response) => {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      throw new AppError(
        'No image files uploaded. Send multipart/form-data with field name "images".',
        400
      );
    }

    const uploadedFiles = await Promise.all(
      files.map(async (file) => {
        const uploaded = await uploadImageBufferToCloudinary(file.buffer);
        return formatUploadedFile(file, uploaded);
      })
    );

    res.status(201).json({
      success: true,
      message: `${uploadedFiles.length} image(s) uploaded successfully.`,
      data: uploadedFiles,
    });
  }
);

export const deleteUploadedImage = asyncHandler(
  async (req: Request, res: Response) => {
    const queryUrl =
      typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const bodyUrl =
      typeof (req.body as { url?: unknown } | undefined)?.url === 'string'
        ? ((req.body as { url: string }).url).trim()
        : '';
    const queryPublicId =
      typeof req.query.publicId === 'string' ? req.query.publicId.trim() : '';
    const bodyPublicId =
      typeof (req.body as { publicId?: unknown } | undefined)?.publicId ===
      'string'
        ? ((req.body as { publicId: string }).publicId).trim()
        : '';
    const paramRef =
      typeof req.params.filename === 'string' ? req.params.filename.trim() : '';

    const targetRef = queryUrl || bodyUrl || queryPublicId || bodyPublicId || paramRef;

    if (!targetRef) {
      throw new AppError('Image URL, publicId, or filename is required.', 400);
    }

    // 1. Cloudinary URL or explicit publicId
    const extractedPublicId =
      extractCloudinaryPublicId(targetRef) ||
      (queryPublicId || bodyPublicId || targetRef.startsWith(`${CLOUDINARY_FOLDER}/`)
        ? targetRef.replace(/\.[^/.]+$/, '')
        : null);

    if (extractedPublicId) {
      await deleteCloudinaryImageByPublicId(extractedPublicId);
      res.status(200).json({
        success: true,
        message: `Cloudinary image "${extractedPublicId}" deleted successfully.`,
      });
      return;
    }

    // 2. Backwards compatibility for legacy local `/uploads/...` filenames
    const normalizedLocal = targetRef.startsWith('/uploads/')
      ? targetRef.slice('/uploads/'.length)
      : targetRef;
    const safeFilename = path.basename(normalizedLocal);

    if (
      !safeFilename ||
      safeFilename !== normalizedLocal ||
      safeFilename === '.gitkeep'
    ) {
      // Relative static assets like `/images/...` or third-party external URLs are safely ignored
      if (targetRef.startsWith('/images/') || /^https?:\/\//i.test(targetRef)) {
        res.status(200).json({
          success: true,
          message: 'External or static asset reference skipped safely.',
        });
        return;
      }
      throw new AppError('Invalid filename.', 400);
    }

    const filePath = path.join(env.uploadsDir, safeFilename);

    try {
      await fs.unlink(filePath);
    } catch (error) {
      const nodeErr = error as NodeJS.ErrnoException;
      if (nodeErr.code === 'ENOENT') {
        throw new AppError('Uploaded file not found.', 404);
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      message: `File "${safeFilename}" deleted successfully.`,
    });
  }
);
