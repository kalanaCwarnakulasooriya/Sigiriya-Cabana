import { Router } from 'express';
import {
  changePassword,
  completeFirstLoginPassword,
  forgotPassword,
  getCurrentAdmin,
  getHumanChallenge,
  getSecurityAuditLogs,
  login,
  logout,
  refreshSession,
  resetPassword,
} from '../controllers/authController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

router.get('/challenge', getHumanChallenge);
router.post('/login', login);
router.post('/first-login-password', completeFirstLoginPassword);
router.post('/refresh', refreshSession);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

router.get('/me', authenticateAdmin, getCurrentAdmin);
router.put('/change-password', authenticateAdmin, changePassword);
router.get(
  '/audit-logs',
  authenticateAdmin,
  requireRole('super_admin'),
  getSecurityAuditLogs
);

export default router;
