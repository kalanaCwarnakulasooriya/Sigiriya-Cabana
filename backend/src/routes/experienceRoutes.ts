import { Router } from 'express';
import {
  createExperience,
  deleteExperience,
  getExperiences,
  updateExperience,
} from '../controllers/experienceController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/', getExperiences);

// Admin-protected routes (Super Admin & Content Editor)
const contentAccess = [
  authenticateAdmin,
  requireRole('super_admin', 'content_editor'),
];

router.post('/', ...contentAccess, createExperience);
router.put('/:id', ...contentAccess, updateExperience);
router.delete('/:id', ...contentAccess, deleteExperience);

export default router;
