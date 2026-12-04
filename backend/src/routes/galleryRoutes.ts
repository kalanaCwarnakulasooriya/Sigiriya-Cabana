import { Router } from 'express';
import {
  createGalleryItem,
  deleteGalleryItem,
  getGalleryItems,
  updateGalleryItem,
} from '../controllers/galleryController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

// Public list
router.get('/', getGalleryItems);

// Admin CRUD
router.post('/', authenticateAdmin, createGalleryItem);
router.put('/:id', authenticateAdmin, updateGalleryItem);
router.delete('/:id', authenticateAdmin, deleteGalleryItem);

export default router;
