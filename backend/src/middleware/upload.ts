import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

const SLIP_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const SLIP_ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
]);

const PAYMENT_SLIP_MAX_BYTES = 5 * 1024 * 1024; // 5MB

const storage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        'Invalid file type. Only JPEG, PNG, WebP, and AVIF images are allowed.',
        400
      )
    );
  }
};

const paymentSlipFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (
    SLIP_ALLOWED_MIME_TYPES.has(file.mimetype) &&
    SLIP_ALLOWED_EXTENSIONS.has(ext)
  ) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        'Invalid payment slip file type. Only JPG, PNG, WebP images and PDF files (max 5MB) are allowed.',
        400
      )
    );
  }
};

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 10,
  },
});

export const paymentSlipUploadMiddleware = multer({
  storage,
  fileFilter: paymentSlipFileFilter,
  limits: {
    fileSize: PAYMENT_SLIP_MAX_BYTES,
    files: 1,
  },
});

/**
 * Parses a single optional `paymentSlip` file when the booking request arrives
 * as `multipart/form-data`, while allowing regular `application/json` payloads
 * (Pay at Property / PayHere) to pass through unchanged.
 */
export const optionalPaymentSlipUpload = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (req.is('multipart/form-data')) {
    paymentSlipUploadMiddleware.single('paymentSlip')(req, res, next);
    return;
  }
  next();
};
