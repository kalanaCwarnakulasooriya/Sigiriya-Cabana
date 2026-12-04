import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './authRoutes';
import attractionRoutes from './attractionRoutes';
import bookingRoutes from './bookingRoutes';
import cabanaRoutes from './cabanaRoutes';
import experienceRoutes from './experienceRoutes';
import galleryRoutes from './galleryRoutes';
import settingsRoutes from './settingsRoutes';
import uploadRoutes from './uploadRoutes';

const router = Router();

router.get('/health', (_req, res) => {
  const readyStates: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: readyStates[mongoose.connection.readyState] || 'unknown',
  });
});

router.use('/auth', authRoutes);
router.use('/attractions', attractionRoutes);
router.use('/cabanas', cabanaRoutes);
router.use('/bookings', bookingRoutes);
router.use('/experiences', experienceRoutes);
router.use('/gallery', galleryRoutes);
router.use('/settings', settingsRoutes);
router.use('/upload', uploadRoutes);

export default router;
