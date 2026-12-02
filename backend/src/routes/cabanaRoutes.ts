import { Router } from 'express';
import {
  createCabana,
  deleteCabana,
  getAllCabanas,
  getCabanaByIdOrSlug,
  toggleCabanaStatus,
  updateCabana,
} from '../controllers/cabanaController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/', getAllCabanas);
router.get('/:idOrSlug', getCabanaByIdOrSlug);

// Admin-protected routes
router.post('/', authenticateAdmin, createCabana);
router.put('/:id', authenticateAdmin, updateCabana);
router.patch('/:id/status', authenticateAdmin, toggleCabanaStatus);
router.delete('/:id', authenticateAdmin, deleteCabana);

export default router;
