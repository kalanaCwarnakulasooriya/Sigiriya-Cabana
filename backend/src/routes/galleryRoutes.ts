import { Router } from 'express';
import {
  createGalleryItem,
  deleteGalleryItem,
  getGalleryItems,
  updateGalleryItem,
} from '../controllers/galleryController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

// Public list
router.get('/', getGalleryItems);

// Admin CRUD (Super Admin & Content Editor)
const contentAccess = [
  authenticateAdmin,
  requireRole('super_admin', 'content_editor'),
];

router.post('/', ...contentAccess, createGalleryItem);
router.put('/:id', ...contentAccess, updateGalleryItem);
router.delete('/:id', ...contentAccess, deleteGalleryItem);

export default router;
