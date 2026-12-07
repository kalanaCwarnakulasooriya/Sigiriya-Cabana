import { Router } from 'express';
import {
  createCabana,
  deleteCabana,
  getAllCabanas,
  getCabanaByIdOrSlug,
  toggleCabanaStatus,
  updateCabana,
} from '../controllers/cabanaController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/', getAllCabanas);
router.get('/:idOrSlug', getCabanaByIdOrSlug);

// Admin-protected routes
router.post('/', authenticateAdmin, requireRole('super_admin'), createCabana);
router.put('/:id', authenticateAdmin, requireRole('super_admin'), updateCabana);
router.patch(
  '/:id/status',
  authenticateAdmin,
  requireRole('super_admin', 'reservation_manager'),
  toggleCabanaStatus
);
router.delete(
  '/:id',
  authenticateAdmin,
  requireRole('super_admin'),
  deleteCabana
);

export default router;
