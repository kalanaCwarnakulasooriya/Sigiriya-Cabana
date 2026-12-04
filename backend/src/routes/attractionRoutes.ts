import { Router } from 'express';
import {
  createAttraction,
  deleteAttraction,
  getAttractions,
  updateAttraction,
} from '../controllers/attractionController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

// Public list
router.get('/', getAttractions);

// Admin CRUD
router.post('/', authenticateAdmin, createAttraction);
router.put('/:id', authenticateAdmin, updateAttraction);
router.delete('/:id', authenticateAdmin, deleteAttraction);

export default router;
