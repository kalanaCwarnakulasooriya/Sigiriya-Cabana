import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

interface MongoDuplicateKeyError extends Error {
  code: number;
  keyValue?: Record<string, unknown>;
}

const isMongoDuplicateKeyError = (
  err: unknown
): err is MongoDuplicateKeyError => {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
};

export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = Math.round(env.maxUploadSizeBytes / (1024 * 1024));
      message = `File is too large. Maximum allowed size is ${maxMb}MB.`;
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = `Unexpected upload field "${err.field}".`;
    } else {
      message = err.message;
    }
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    const fieldErrors = Object.values(err.errors).map((e) => e.message);
    message = fieldErrors.join('. ') || 'Validation failed.';
    details = fieldErrors;
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: "${String(err.value)}".`;
  } else if (isMongoDuplicateKeyError(err)) {
    statusCode = 409;
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue) : [];
    message =
      duplicateFields.length > 0
        ? `Duplicate value for field(s): ${duplicateFields.join(', ')}.`
        : 'Duplicate resource conflict.';
  } else if (
    err instanceof Error &&
    (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')
  ) {
    statusCode = 401;
    message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please log in again.'
        : 'Invalid authentication token.';
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON payload.';
  } else if (err instanceof Error) {
    message = env.isProd ? 'Internal server error' : err.message;
  }

  if (statusCode >= 500 && !env.isProd) {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
    ...(!env.isProd && err instanceof Error && statusCode >= 500
      ? { stack: err.stack }
      : {}),
  });
};
