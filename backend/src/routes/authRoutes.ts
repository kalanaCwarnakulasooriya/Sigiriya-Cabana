import { Router } from 'express';
import {
  changePassword,
  getCurrentAdmin,
  login,
} from '../controllers/authController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

router.post('/login', login);
router.get('/me', authenticateAdmin, getCurrentAdmin);
router.put('/change-password', authenticateAdmin, changePassword);

export default router;
