import fs from 'fs/promises';
import path from 'path';
import { Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const formatUploadedFile = (file: Express.Multer.File) => ({
  filename: file.filename,
  originalName: file.originalname,
  mimetype: file.mimetype,
  size: file.size,
  url: `/uploads/${file.filename}`,
});

export const uploadSingleImage = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(
        'No image file uploaded. Send multipart/form-data with field name "image".',
        400
      );
    }

    res.status(201).json({
      success: true,
      message: 'Image uploaded successfully.',
      data: formatUploadedFile(req.file),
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

    res.status(201).json({
      success: true,
      message: `${files.length} image(s) uploaded successfully.`,
      data: files.map(formatUploadedFile),
    });
  }
);

export const deleteUploadedImage = asyncHandler(
  async (req: Request, res: Response) => {
    const { filename } = req.params;
    const safeFilename = path.basename(filename);

    if (!safeFilename || safeFilename !== filename || safeFilename === '.gitkeep') {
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
