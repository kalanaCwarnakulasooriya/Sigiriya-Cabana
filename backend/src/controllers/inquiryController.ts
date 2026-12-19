import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import {
  sendGuestInquiryAutoReplyEmail,
  sendGuestInquiryEmail,
} from '../services/emailService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const submitGuestInquiry = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const rawTopic = typeof req.body?.topic === 'string' ? req.body.topic : '';
    const rawMessage =
      typeof req.body?.message === 'string' ? req.body.message : '';

    const name = rawName.trim();
    const email = rawEmail.trim().toLowerCase();
    const topic = rawTopic.trim() || 'General Inquiry';
    const message = rawMessage.trim();

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({
        success: false,
        message: 'Please enter your name (between 2 and 120 characters).',
      });
      return;
    }

    if (!EMAIL_PATTERN.test(email) || email.length > 200) {
      res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
      return;
    }

    if (topic.length > 160) {
      res.status(400).json({
        success: false,
        message: 'Inquiry topic must be 160 characters or fewer.',
      });
      return;
    }

    if (message.length < 5 || message.length > 3000) {
      res.status(400).json({
        success: false,
        message: 'Please enter a message (between 5 and 3,000 characters).',
      });
      return;
    }

    // Always route customer website inquiries exclusively to the dedicated inquiry inbox (info@),
    // never to the outgoing SMTP/admin support address (support@).
    const toEmail =
      env.inquiryReceiverEmail || 'info@junglelifesigiriya.com';

    const [inquiryResult, autoReplyResult] = await Promise.allSettled([
      sendGuestInquiryEmail({
        toEmail,
        guestName: name,
        guestEmail: email,
        topic,
        message,
      }),
      sendGuestInquiryAutoReplyEmail({
        guestName: name,
        guestEmail: email,
        topic,
        message,
        replyToEmail: toEmail,
      }),
    ]);

    if (inquiryResult.status === 'rejected') {
      throw inquiryResult.reason;
    }

    if (autoReplyResult.status === 'rejected') {
      console.error(
        '[Jungle Life Concierge] Guest auto-reply email failed (non-blocking):',
        autoReplyResult.reason
      );
    }

    const delivery = inquiryResult.value;

    res.status(200).json({
      success: true,
      message:
        'Thank you! Your inquiry has been sent to our Jungle Life concierge.',
      data: {
        deliveredVia: delivery.deliveredVia,
        autoReplyDeliveredVia:
          autoReplyResult.status === 'fulfilled'
            ? autoReplyResult.value.deliveredVia
            : null,
      },
    });
  } catch (error) {
    next(error);
  }
};
