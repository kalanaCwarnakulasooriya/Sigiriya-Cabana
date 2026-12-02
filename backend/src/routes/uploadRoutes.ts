import { Router } from 'express';
import {
  deleteUploadedImage,
  uploadMultipleImages,
  uploadSingleImage,
} from '../controllers/uploadController';
import { authenticateAdmin } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';

const router = Router();

router.post(
  '/',
  authenticateAdmin,
  uploadMiddleware.single('image'),
  uploadSingleImage
);

router.post(
  '/multiple',
  authenticateAdmin,
  uploadMiddleware.array('images', 10),
  uploadMultipleImages
);

router.delete('/:filename', authenticateAdmin, deleteUploadedImage);

export default router;
