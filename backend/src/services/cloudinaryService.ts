import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export const CLOUDINARY_FOLDER = 'jungle-life-sigiriya';

export const isCloudinaryConfigured = (): boolean =>
  Boolean(
    env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export const logCloudinaryStatus = (): void => {
  if (isCloudinaryConfigured()) {
    console.log(
      `[Media] Cloudinary configured (cloud: ${env.cloudinaryCloudName}, folder: ${CLOUDINARY_FOLDER})`
    );
  } else {
    console.warn(
      '[Media] Cloudinary credentials not configured — image uploads will fail until CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set.'
    );
  }
};

export interface CloudinaryUploadResult {
  publicId: string;
  url: string;
  bytes: number;
  format: string;
  width: number;
  height: number;
}

export const uploadImageBufferToCloudinary = async (
  buffer: Buffer
): Promise<CloudinaryUploadResult> => {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      'Cloudinary media storage is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      500
    );
  }

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: CLOUDINARY_FOLDER,
        resource_type: 'image',
        quality: 'auto',
        fetch_format: 'auto',
      },
      (error, result?: UploadApiResponse) => {
        if (error || !result?.secure_url) {
          reject(
            new AppError(
              error?.message || 'Failed to upload image to Cloudinary.',
              502
            )
          );
          return;
        }

        resolve({
          publicId: result.public_id,
          url: result.secure_url,
          bytes: result.bytes,
          format: result.format,
          width: result.width,
          height: result.height,
        });
      }
    );

    uploadStream.end(buffer);
  });
};

export interface PaymentSlipUploadResult {
  url: string;
  filename: string;
  mimeType: string;
  bytes: number;
  storedVia: 'cloudinary' | 'local';
}

const sanitizeSlipFilename = (originalName: string): string => {
  const ext = path.extname(originalName).toLowerCase() || '.bin';
  const base = path
    .basename(originalName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  const suffix = crypto.randomBytes(4).toString('hex');
  return `slip-${Date.now()}-${suffix}-${base || 'payment'}${ext}`;
};

/**
 * Stores an uploaded bank transfer payment slip (JPG/PNG/WebP/PDF).
 * Uses Cloudinary when configured, with automatic fallback to local `/uploads/payment-slips/`.
 */
export const uploadPaymentSlipBuffer = async (params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}): Promise<PaymentSlipUploadResult> => {
  const { buffer, originalName, mimeType } = params;
  const safeFilename = sanitizeSlipFilename(originalName);
  const isPdf = mimeType === 'application/pdf';

  if (isCloudinaryConfigured()) {
    try {
      const uploaded = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: `${CLOUDINARY_FOLDER}/payment-slips`,
              resource_type: isPdf ? 'raw' : 'image',
              public_id: safeFilename.replace(/\.[^/.]+$/, ''),
              ...(isPdf ? { format: 'pdf' } : { quality: 'auto' }),
            },
            (error, result?: UploadApiResponse) => {
              if (error || !result?.secure_url) {
                reject(
                  error || new Error('Failed to upload payment slip to Cloudinary.')
                );
                return;
              }
              resolve(result);
            }
          );
          uploadStream.end(buffer);
        }
      );

      return {
        url: uploaded.secure_url,
        filename: originalName,
        mimeType,
        bytes: uploaded.bytes || buffer.length,
        storedVia: 'cloudinary',
      };
    } catch (err) {
      console.warn(
        '[Payment Slip] Cloudinary upload failed; falling back to local storage:',
        err instanceof Error ? err.message : err
      );
    }
  }

  const slipsDir = path.join(env.uploadsDir, 'payment-slips');
  await fs.mkdir(slipsDir, { recursive: true });
  const targetPath = path.join(slipsDir, safeFilename);
  await fs.writeFile(targetPath, buffer);

  return {
    url: `/uploads/payment-slips/${safeFilename}`,
    filename: originalName,
    mimeType,
    bytes: buffer.length,
    storedVia: 'local',
  };
};

/**
 * Extracts the Cloudinary `public_id` from a `res.cloudinary.com` delivery URL.
 * Supports optional transformation segments and version segments (`v1234567890`).
 * Returns `null` for non-Cloudinary URLs or URLs belonging to a different cloud.
 */
export const extractCloudinaryPublicId = (imageUrl: string): string | null => {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const trimmed = imageUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return null;
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    // Expected structure: /<cloud_name>/<resource_type>/upload/[transformations]/[v12345]/<public_id>.<ext>
    if (segments.length < 4) return null;

    if (
      env.cloudinaryCloudName &&
      segments[0].toLowerCase() !== env.cloudinaryCloudName.toLowerCase()
    ) {
      return null;
    }

    const uploadIndex = segments.indexOf('upload');
    if (uploadIndex === -1 || uploadIndex + 1 >= segments.length) {
      return null;
    }

    const afterUpload = segments.slice(uploadIndex + 1);
    const versionIndex = afterUpload.findIndex((seg) => /^v\d+$/.test(seg));

    let publicIdSegments: string[];
    if (versionIndex !== -1) {
      publicIdSegments = afterUpload.slice(versionIndex + 1);
    } else {
      // Skip leading transformation segments (e.g. `q_auto,f_auto`, `w_1200`)
      let startIdx = 0;
      while (
        startIdx < afterUpload.length - 1 &&
        (afterUpload[startIdx].includes(',') ||
          /^[a-z]{1,3}_[^/]+$/i.test(afterUpload[startIdx]))
      ) {
        startIdx += 1;
      }
      publicIdSegments = afterUpload.slice(startIdx);
    }

    if (publicIdSegments.length === 0) return null;

    const joined = publicIdSegments.map((s) => decodeURIComponent(s)).join('/');
    const withoutExt = joined.replace(/\.[^/.]+$/, '');
    return withoutExt || null;
  } catch {
    return null;
  }
};

export const deleteCloudinaryImageByPublicId = async (
  publicId: string
): Promise<'deleted' | 'not_found' | 'skipped'> => {
  if (!publicId || !isCloudinaryConfigured()) {
    return 'skipped';
  }

  try {
    const response = (await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    })) as { result?: string };
    if (response?.result === 'ok') {
      return 'deleted';
    }
    return 'not_found';
  } catch (error) {
    console.warn(
      `[Cloudinary] Failed to delete asset "${publicId}":`,
      error instanceof Error ? error.message : error
    );
    return 'skipped';
  }
};

/**
 * Safely deletes a stored image whether it lives on Cloudinary (`res.cloudinary.com`),
 * is a Cloudinary public_id under our folder, or is a legacy local file under `/uploads/...`.
 * Ignores relative `/images/...` assets and external third-party URLs.
 */
export const deleteStoredImage = async (
  imageRef: string
): Promise<'cloudinary' | 'local' | 'ignored'> => {
  if (!imageRef || typeof imageRef !== 'string') {
    return 'ignored';
  }

  const trimmed = imageRef.trim();
  if (!trimmed) {
    return 'ignored';
  }

  // 1. Full Cloudinary URL
  const cloudinaryPublicId = extractCloudinaryPublicId(trimmed);
  if (cloudinaryPublicId) {
    await deleteCloudinaryImageByPublicId(cloudinaryPublicId);
    return 'cloudinary';
  }

  // 2. Direct Cloudinary public_id inside our folder (e.g. "jungle-life-sigiriya/abc123")
  if (trimmed.startsWith(`${CLOUDINARY_FOLDER}/`)) {
    await deleteCloudinaryImageByPublicId(trimmed.replace(/\.[^/.]+$/, ''));
    return 'cloudinary';
  }

  // 3. Backwards compatibility for legacy local /uploads/... paths
  if (trimmed.startsWith('/uploads/')) {
    const rawName = trimmed.slice('/uploads/'.length);
    const safeFilename = path.basename(rawName);
    if (safeFilename && safeFilename === rawName && safeFilename !== '.gitkeep') {
      const filePath = path.join(env.uploadsDir, safeFilename);
      try {
        await fs.unlink(filePath);
        return 'local';
      } catch (error) {
        const nodeErr = error as NodeJS.ErrnoException;
        if (nodeErr.code !== 'ENOENT') {
          console.warn(
            `[Upload] Failed to delete legacy local file "${safeFilename}":`,
            nodeErr.message
          );
        }
      }
    }
  }

  return 'ignored';
};
