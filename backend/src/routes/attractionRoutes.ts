import { Router } from 'express';
import {
  createAttraction,
  deleteAttraction,
  getAttractions,
  updateAttraction,
} from '../controllers/attractionController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

// Public list
router.get('/', getAttractions);

// Admin CRUD (Super Admin & Content Editor)
const contentAccess = [
  authenticateAdmin,
  requireRole('super_admin', 'content_editor'),
];

router.post('/', ...contentAccess, createAttraction);
router.put('/:id', ...contentAccess, updateAttraction);
router.delete('/:id', ...contentAccess, deleteAttraction);

export default router;
