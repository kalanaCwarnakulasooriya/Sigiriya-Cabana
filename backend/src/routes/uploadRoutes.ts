import { Router } from 'express';
import {
  deleteUploadedImage,
  uploadMultipleImages,
  uploadSingleImage,
} from '../controllers/uploadController';
import { authenticateAdmin, requireRole } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';

const router = Router();

const uploadAccess = [
  authenticateAdmin,
  requireRole('super_admin', 'content_editor'),
];

router.post(
  '/',
  ...uploadAccess,
  uploadMiddleware.single('image'),
  uploadSingleImage
);

router.post(
  '/multiple',
  ...uploadAccess,
  uploadMiddleware.array('images', 10),
  uploadMultipleImages
);

router.delete('/', ...uploadAccess, deleteUploadedImage);
router.delete('/:filename', ...uploadAccess, deleteUploadedImage);

export default router;
