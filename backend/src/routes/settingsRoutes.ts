import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController';
import { authenticateAdmin, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', getSettings);
router.put('/', authenticateAdmin, requireRole('super_admin'), updateSettings);

export default router;
