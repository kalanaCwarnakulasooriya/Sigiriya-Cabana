import { Router } from 'express';
import {
  adminResetUserPassword,
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  updateAdminUser,
} from '../controllers/userController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticateAdmin, requireRole('super_admin'));

router.get('/', listAdminUsers);
router.post('/', createAdminUser);
router.patch('/:id', updateAdminUser);
router.put('/:id', updateAdminUser);
router.post('/:id/reset-password', adminResetUserPassword);
router.delete('/:id', deleteAdminUser);

export default router;
