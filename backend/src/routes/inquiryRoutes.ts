import { Router } from 'express';
import { submitGuestInquiry } from '../controllers/inquiryController';

const router = Router();

// Public guest contact inquiry submission
router.post('/', submitGuestInquiry);

export default router;
