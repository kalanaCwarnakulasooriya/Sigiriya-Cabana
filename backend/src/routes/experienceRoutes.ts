import { Router } from 'express';
import {
  createExperience,
  deleteExperience,
  getExperiences,
  updateExperience,
} from '../controllers/experienceController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/', getExperiences);

// Admin-protected routes
router.post('/', authenticateAdmin, createExperience);
router.put('/:id', authenticateAdmin, updateExperience);
router.delete('/:id', authenticateAdmin, deleteExperience);

export default router;
