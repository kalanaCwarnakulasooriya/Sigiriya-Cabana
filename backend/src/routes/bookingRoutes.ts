import { Router } from 'express';
import {
  approveBooking,
  createBooking,
  createManualDateBlock,
  deleteBooking,
  getAllBookings,
  getBookingById,
  getUnavailableDates,
  rejectBooking,
  updateBookingStatus,
} from '../controllers/bookingController';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

// Public routes
router.post('/', createBooking);
router.get('/unavailable/:cabanaId', getUnavailableDates);

// Admin-protected routes (specific paths before :id)
router.post('/block', authenticateAdmin, createManualDateBlock);
router.get('/', authenticateAdmin, getAllBookings);
router.get('/:id', authenticateAdmin, getBookingById);
router.patch('/:id/approve', authenticateAdmin, approveBooking);
router.patch('/:id/reject', authenticateAdmin, rejectBooking);
router.patch('/:id/status', authenticateAdmin, updateBookingStatus);
router.delete('/:id', authenticateAdmin, deleteBooking);

export default router;
