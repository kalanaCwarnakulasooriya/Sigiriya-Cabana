import { Router } from 'express';
import {
  approveBooking,
  createBooking,
  createManualDateBlock,
  deleteBooking,
  getAllBookings,
  getBookingById,
  getBookingPaymentStatus,
  getUnavailableDates,
  handlePayHereNotify,
  rejectBooking,
  updateBookingStatus,
} from '../controllers/bookingController';
import { authenticateAdmin, requireRole } from '../middleware/auth';
import { optionalPaymentSlipUpload } from '../middleware/upload';

const router = Router();

// Public routes
router.post('/', optionalPaymentSlipUpload, createBooking);
router.post('/payment/notify', handlePayHereNotify);
router.get('/payment/status/:id', getBookingPaymentStatus);
router.get('/unavailable/:cabanaId', getUnavailableDates);

// Admin-protected routes (Super Admin & Reservation Manager)
const bookingAccess = [
  authenticateAdmin,
  requireRole('super_admin', 'reservation_manager'),
];

router.post('/block', ...bookingAccess, createManualDateBlock);
router.get('/', ...bookingAccess, getAllBookings);
router.get('/:id', ...bookingAccess, getBookingById);
router.patch('/:id/approve', ...bookingAccess, approveBooking);
router.patch('/:id/reject', ...bookingAccess, rejectBooking);
router.patch('/:id/status', ...bookingAccess, updateBookingStatus);
router.patch('/:id', ...bookingAccess, updateBookingStatus);
router.put('/:id', ...bookingAccess, updateBookingStatus);
router.delete('/:id', ...bookingAccess, deleteBooking);

export default router;
