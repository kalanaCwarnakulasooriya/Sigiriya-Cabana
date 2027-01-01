import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import type { AdminRole, PaymentMethod, PaymentStatus } from '../models';

export interface EmailDeliveryResult {
  deliveredVia: 'resend' | 'smtp' | 'console';
  messageId?: string;
}

const RESEND_API_URL = 'https://api.resend.com/emails';

const ROLE_DISPLAY_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  reservation_manager: 'Reservation Manager',
  content_editor: 'Content Editor',
};

const getResendApiKey = (): string => {
  const directKey = (process.env.RESEND_API_KEY || '').trim();
  if (directKey) {
    return directKey;
  }

  const smtpPass = env.smtpPass.trim();
  if (smtpPass.startsWith('re_')) {
    return smtpPass;
  }

  return '';
};

const isResendConfigured = (): boolean => Boolean(getResendApiKey());

interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

const sendViaResendApi = async (params: {
  from: string;
  to: string | string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: EmailAttachment[];
}): Promise<{ id?: string }> => {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    throw new Error('Resend API key is not configured.');
  }

  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((addr) => addr.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    throw new Error('At least one recipient email address is required.');
  }

  const formattedAttachments =
    params.attachments && params.attachments.length > 0
      ? params.attachments.map((att) => ({
          filename: att.filename,
          content: att.content.toString('base64'),
        }))
      : undefined;

  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: recipients,
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      subject: params.subject,
      text: params.text,
      html: params.html,
      ...(formattedAttachments ? { attachments: formattedAttachments } : {}),
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(
      `Resend API request failed (${response.status} ${response.statusText})${
        errorBody ? `: ${errorBody}` : ''
      }`
    );
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  return { id: data?.id };
};

const isSmtpConfigured = (): boolean =>
  Boolean(env.smtpHost && env.smtpUser && env.smtpPass);

let cachedTransporter: Transporter | null = null;

const getSmtpTransporter = (): Transporter => {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return cachedTransporter;
};

export const verifySmtpTransporter = async (): Promise<boolean> => {
  if (isResendConfigured()) {
    console.log(
      `[Email] Resend HTTPS API ready (from: ${env.smtpFrom}, inquiries -> ${env.inquiryReceiverEmail})`
    );
    return true;
  }

  if (!isSmtpConfigured()) {
    console.log(
      `[Email] SMTP credentials not configured — using local console fallback (from: ${env.smtpFrom}, inquiries -> ${env.inquiryReceiverEmail})`
    );
    return false;
  }

  try {
    const transporter = getSmtpTransporter();
    await transporter.verify();
    console.log(
      `[Email] SMTP transporter ready (${env.smtpHost}:${env.smtpPort}, from: ${env.smtpFrom}, inquiries -> ${env.inquiryReceiverEmail})`
    );
    return true;
  } catch (err) {
    console.error(
      `[Email] SMTP transporter verification failed (${env.smtpHost}:${env.smtpPort}):`,
      err
    );
    return false;
  }
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const sendPasswordResetOtpEmail = async (params: {
  toEmail: string;
  username: string;
  otpCode: string;
  expiresInMinutes: number;
}): Promise<EmailDeliveryResult> => {
  const { toEmail, username, otpCode, expiresInMinutes } = params;

  const subject = `Jungle Life Admin — Password Reset Code (${otpCode})`;
  const text = [
    `Jungle Life — Sigiriya Admin Security`,
    ``,
    `Hello ${username},`,
    `Use this 6-digit verification code to reset your admin console password:`,
    ``,
    `    ${otpCode}`,
    ``,
    `This code expires in ${expiresInMinutes} minutes. If you did not request a password reset, you can safely ignore this email.`,
  ].join('\n');
  const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
          <div style="background: #1B362D; color: #F5F2EB; padding: 24px 28px;">
            <h1 style="margin: 0; font-family: Georgia, serif; font-size: 22px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
            <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">Nature's Embrace &bull; Sigiriya</p>
          </div>
          <div style="padding: 28px; color: #1B362D;">
            <p style="margin: 0 0 12px; font-size: 14px;">Hello <strong>${escapeHtml(username)}</strong>,</p>
            <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #525B56;">
              We received a request to reset the password for your Jungle Life Admin Console account. Enter the 6-digit code below within <strong>${expiresInMinutes} minutes</strong>:
            </p>
            <div style="text-align: center; margin: 24px 0;">
              <span style="display: inline-block; padding: 14px 28px; border-radius: 12px; background: #1B362D; color: #F5F2EB; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.28em;">
                ${escapeHtml(otpCode)}
              </span>
            </div>
            <p style="margin: 0; font-size: 12px; color: #6B7280; line-height: 1.5;">
              If you did not request this password reset, no action is needed and your current password remains secure.
            </p>
          </div>
        </div>
      `;

  if (isResendConfigured()) {
    await sendViaResendApi({
      from: env.smtpFrom,
      to: toEmail,
      subject,
      text,
      html,
    });

    return { deliveredVia: 'resend' };
  }

  if (isSmtpConfigured()) {
    const transporter = getSmtpTransporter();

    await transporter.sendMail({
      from: env.smtpFrom,
      to: toEmail,
      subject,
      text,
      html,
    });

    return { deliveredVia: 'smtp' };
  }

  // Local development fallback — log OTP cleanly in server console
  console.log('\n==============================================================');
  console.log('[Jungle Life Security] PASSWORD RESET 6-DIGIT OTP (LOCAL DEV)');
  console.log(`  From      : ${env.smtpFrom}`);
  console.log(`  Account   : ${username} (${toEmail})`);
  console.log(`  OTP Code  : ${otpCode}`);
  console.log(`  Expires In: ${expiresInMinutes} minutes`);
  console.log('  (Configure SMTP_HOST, SMTP_USER, SMTP_PASS to send via email)');
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};

export const sendAdminWelcomeEmail = async (params: {
  toEmail: string;
  fullName: string;
  username: string;
  temporaryPassword: string;
  role: AdminRole;
}): Promise<EmailDeliveryResult> => {
  const { toEmail, fullName, username, temporaryPassword, role } = params;
  const roleLabel = ROLE_DISPLAY_LABELS[role] ?? role;
  const loginUrl = `${env.frontendUrl}/admin/login`;

  const plainText = [
    `Jungle Life — Admin Console Access`,
    `Nature's Embrace • Sigiriya, Sri Lanka`,
    ``,
    `Hello ${fullName},`,
    ``,
    `An administrator account has been created for you on the Jungle Life Property Console.`,
    ``,
    `  Login URL          : ${loginUrl}`,
    `  Username           : ${username}`,
    `  Temporary Password : ${temporaryPassword}`,
    `  Assigned Role      : ${roleLabel}`,
    ``,
    `Security Notice: For your protection, you will be required to replace this temporary password with your own strong personal password upon your first sign-in.`,
  ].join('\n');

  const subject = 'Jungle Life — Admin Console Access';
  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
            <div style="background: #1B362D; color: #F5F2EB; padding: 26px 30px;">
              <h1 style="margin: 0; font-family: Georgia, serif; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
              <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">Nature's Embrace &bull; Admin Console Access</p>
            </div>
            <div style="padding: 28px 30px; color: #1B362D;">
              <p style="margin: 0 0 12px; font-size: 15px;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
              <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #525B56;">
                Welcome to the Jungle Life Property Console. Your team account is ready with the credentials below:
              </p>

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 18px 20px; margin-bottom: 22px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280; width: 42%;">Username</td>
                    <td style="padding: 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; color: #1B362D;">${escapeHtml(username)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Temporary Password</td>
                    <td style="padding: 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; color: #8F5732;">${escapeHtml(temporaryPassword)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Assigned Role</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(roleLabel)}</td>
                  </tr>
                </table>
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${escapeHtml(loginUrl)}" style="display: inline-block; padding: 12px 28px; border-radius: 999px; background: #1B362D; color: #F5F2EB; text-decoration: none; font-size: 13px; font-weight: 600; letter-spacing: 0.04em;">
                  Sign In to Admin Console &rarr;
                </a>
              </div>

              <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #92400E; line-height: 1.55;">
                <strong>Security Notice:</strong> Please sign in using your temporary password above. You will be prompted immediately to set a strong personal password before accessing the console.
              </div>
            </div>
          </div>
        `;

  if (isResendConfigured()) {
    try {
      await sendViaResendApi({
        from: env.smtpFrom,
        to: toEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'resend' };
    } catch (err) {
      console.error(
        '[Jungle Life Security] Resend welcome email failed; falling back to console log:',
        err
      );
    }
  } else if (isSmtpConfigured()) {
    try {
      const transporter = getSmtpTransporter();
      await transporter.sendMail({
        from: env.smtpFrom,
        to: toEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'smtp' };
    } catch (err) {
      console.error(
        '[Jungle Life Security] SMTP welcome email failed; falling back to console log:',
        err
      );
    }
  }

  // Local development fallback — log clean formatted email payload to server console
  console.log('\n==============================================================');
  console.log('[Jungle Life Security] ADMIN WELCOME EMAIL (LOCAL DEV CONSOLE)');
  console.log(`  From               : ${env.smtpFrom}`);
  console.log(`  To                 : ${fullName} <${toEmail}>`);
  console.log(`  Subject            : Jungle Life — Admin Console Access`);
  console.log(`  Login URL          : ${loginUrl}`);
  console.log(`  Username           : ${username}`);
  console.log(`  Temporary Password : ${temporaryPassword}`);
  console.log(`  Assigned Role      : ${roleLabel}`);
  console.log('  Security Note      : User must change password on first sign-in.');
  console.log('  (Configure SMTP_HOST, SMTP_USER, SMTP_PASS to send via email)');
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};

export const sendGuestInquiryEmail = async (params: {
  toEmail?: string;
  guestName: string;
  guestEmail: string;
  topic: string;
  message: string;
}): Promise<EmailDeliveryResult> => {
  const { toEmail, guestName, guestEmail, topic, message } = params;
  const recipientEmail =
    toEmail?.trim() || env.inquiryReceiverEmail || 'support@junglelifesigiriya.com';
  const subject = `[Jungle Life Sigiriya Inquiry] ${topic} — ${guestName}`;
  const submittedAt = new Date().toUTCString();

  const plainText = [
    `Jungle Life — New Guest Concierge Inquiry`,
    `Nature's Embrace • Sigiriya, Sri Lanka`,
    ``,
    `Submitted : ${submittedAt}`,
    `Guest Name: ${guestName}`,
    `Guest Email: ${guestEmail}`,
    `Topic     : ${topic}`,
    ``,
    `Message:`,
    message,
    ``,
    `Reply directly to this email to respond to ${guestName} (${guestEmail}).`,
  ].join('\n');

  const formattedMessageHtml = escapeHtml(message).replace(/\r?\n/g, '<br />');
  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
            <div style="background: #1B362D; color: #F5F2EB; padding: 26px 30px;">
              <h1 style="margin: 0; font-family: Georgia, serif; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
              <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">Nature's Embrace &bull; Guest Inquiry</p>
            </div>
            <div style="padding: 28px 30px; color: #1B362D;">
              <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #525B56;">
                You have received a new guest inquiry from the <strong>Jungle Life</strong> website.
              </p>

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 18px 20px; margin-bottom: 20px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280; width: 32%; vertical-align: top;">Guest Name</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(guestName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280; vertical-align: top;">Guest Email</td>
                    <td style="padding: 6px 0;">
                      <a href="mailto:${escapeHtml(guestEmail)}" style="color: #8F5732; font-weight: 600; text-decoration: none;">${escapeHtml(guestEmail)}</a>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280; vertical-align: top;">Inquiry Topic</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(topic)}</td>
                  </tr>
                </table>
              </div>

              <div style="background: #FFFFFF; border-left: 3px solid #1B362D; border-radius: 0 12px 12px 0; padding: 16px 20px; margin-bottom: 20px;">
                <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #6B7280;">Message</p>
                <p style="margin: 0; font-size: 14px; line-height: 1.65; color: #1F2421;">${formattedMessageHtml}</p>
              </div>

              <p style="margin: 0; font-size: 12px; color: #6B7280; line-height: 1.5;">
                Simply reply to this email to respond directly to <strong>${escapeHtml(guestName)}</strong>.
              </p>
            </div>
          </div>
        `;

  if (isResendConfigured()) {
    try {
      await sendViaResendApi({
        from: env.smtpFrom,
        to: recipientEmail,
        replyTo: guestEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'resend' };
    } catch (err) {
      console.error(
        '[Jungle Life Concierge] Resend guest inquiry email failed; falling back to console log:',
        err
      );
    }
  } else if (isSmtpConfigured()) {
    try {
      const transporter = getSmtpTransporter();
      await transporter.sendMail({
        from: env.smtpFrom,
        to: recipientEmail,
        replyTo: guestEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'smtp' };
    } catch (err) {
      console.error(
        '[Jungle Life Concierge] SMTP guest inquiry email failed; falling back to console log:',
        err
      );
    }
  }

  // Local development fallback — log formatted inquiry cleanly in server console
  console.log('\n==============================================================');
  console.log('[Jungle Life Concierge] GUEST INQUIRY EMAIL (LOCAL DEV CONSOLE)');
  console.log(`  From        : ${env.smtpFrom}`);
  console.log(`  To          : ${recipientEmail}`);
  console.log(`  Reply-To    : ${guestEmail}`);
  console.log(`  Subject     : ${subject}`);
  console.log(`  Topic       : ${topic}`);
  console.log(`  Submitted   : ${submittedAt}`);
  console.log('  Message     :');
  message.split(/\r?\n/).forEach((line) => {
    console.log(`    ${line}`);
  });
  console.log('  (Configure SMTP_HOST, SMTP_USER, SMTP_PASS to send via email)');
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};

export const sendGuestInquiryAutoReplyEmail = async (params: {
  guestName: string;
  guestEmail: string;
  topic: string;
  message: string;
  replyToEmail?: string;
  whatsappDisplay?: string;
}): Promise<EmailDeliveryResult> => {
  const {
    guestName,
    guestEmail,
    topic,
    message,
    replyToEmail = env.inquiryReceiverEmail || 'support@junglelifesigiriya.com',
    whatsappDisplay = '+94 71 952 4213',
  } = params;

  const subject =
    'Thank you for contacting Jungle Life Sigiriya — Inquiry Received';
  const whatsappDigits = whatsappDisplay.replace(/\D/g, '') || '94719524213';
  const whatsappHref = `https://wa.me/${whatsappDigits}`;
  const trimmedQuote =
    message.length > 600 ? `${message.slice(0, 597).trimEnd()}...` : message;

  const plainText = [
    `Jungle Life Sigiriya — Nature's Embrace`,
    ``,
    `Ayubowan ${guestName},`,
    ``,
    `Thank you for reaching out to Jungle Life Sigiriya. We have received your inquiry regarding "${topic}".`,
    ``,
    `Our Sigiriya concierge team personally replies within 2 hours (daily 7 AM – 10 PM IST).`,
    `For urgent inquiries or immediate assistance, please message us on WhatsApp: ${whatsappDisplay} (${whatsappHref})`,
    ``,
    `Summary of your message:`,
    `  Topic   : ${topic}`,
    `  Message : ${trimmedQuote}`,
    ``,
    `Warm regards,`,
    `Jungle Life Sigiriya Concierge`,
    `${replyToEmail}`,
  ].join('\n');

  const formattedQuoteHtml = escapeHtml(trimmedQuote).replace(
    /\r?\n/g,
    '<br />'
  );
  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
            <div style="background: #1B362D; color: #F5F2EB; padding: 26px 30px;">
              <h1 style="margin: 0; font-family: Georgia, serif; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
              <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">Nature's Embrace &bull; Sigiriya, Sri Lanka</p>
            </div>
            <div style="padding: 28px 30px; color: #1B362D;">
              <p style="margin: 0 0 12px; font-size: 16px; font-family: Georgia, serif;">Ayubowan <strong>${escapeHtml(guestName)}</strong>,</p>
              <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.65; color: #525B56;">
                Thank you for contacting <strong>Jungle Life Sigiriya</strong>. We have received your inquiry regarding <strong style="color: #1B362D;">${escapeHtml(topic)}</strong> and our sanctuary host is reviewing your message.
              </p>

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;">
                <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #8F5732;">Concierge Response Window</p>
                <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #1F2421;">
                  Our concierge team replies within <strong>2 hours</strong> (daily <strong>7 AM – 10 PM IST</strong>).
                </p>
                <p style="margin: 8px 0 0; font-size: 13px; line-height: 1.6; color: #525B56;">
                  For urgent inquiries, reach us directly on WhatsApp at <a href="${escapeHtml(whatsappHref)}" style="color: #1B362D; font-weight: 700; text-decoration: none;">${escapeHtml(whatsappDisplay)}</a>.
                </p>
              </div>

              <div style="background: #FFFFFF; border-left: 3px solid #1B362D; border-radius: 0 12px 12px 0; padding: 16px 20px; margin-bottom: 22px;">
                <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #6B7280;">Your Submitted Message</p>
                <p style="margin: 0 0 8px; font-size: 12px; font-weight: 600; color: #8F5732;">Topic: ${escapeHtml(topic)}</p>
                <p style="margin: 0; font-size: 13.5px; line-height: 1.65; color: #525B56; font-style: italic;">&ldquo;${formattedQuoteHtml}&rdquo;</p>
              </div>

              <p style="margin: 0; font-size: 12px; color: #6B7280; line-height: 1.6;">
                Warm regards,<br />
                <strong style="color: #1B362D;">Jungle Life Sigiriya Concierge</strong><br />
                <a href="mailto:${escapeHtml(replyToEmail)}" style="color: #8F5732; text-decoration: none;">${escapeHtml(replyToEmail)}</a>
              </p>
            </div>
          </div>
        `;

  if (isResendConfigured()) {
    try {
      await sendViaResendApi({
        from: env.smtpFrom,
        to: guestEmail,
        replyTo: replyToEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'resend' };
    } catch (err) {
      console.error(
        '[Jungle Life Concierge] Resend guest auto-reply email failed; falling back to console log:',
        err
      );
    }
  } else if (isSmtpConfigured()) {
    try {
      const transporter = getSmtpTransporter();
      await transporter.sendMail({
        from: env.smtpFrom,
        to: guestEmail,
        replyTo: replyToEmail,
        subject,
        text: plainText,
        html,
      });

      return { deliveredVia: 'smtp' };
    } catch (err) {
      console.error(
        '[Jungle Life Concierge] SMTP guest auto-reply email failed; falling back to console log:',
        err
      );
    }
  }

  console.log('\n==============================================================');
  console.log('[Jungle Life Concierge] GUEST INQUIRY AUTO-REPLY (CONSOLE)');
  console.log(`  From     : ${env.smtpFrom}`);
  console.log(`  To       : ${guestName} <${guestEmail}>`);
  console.log(`  Reply-To : ${replyToEmail}`);
  console.log(`  Subject  : ${subject}`);
  console.log(`  Topic    : ${topic}`);
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};

const BANK_TRANSFER_DETAILS = {
  accountName: 'N P K C Warnakulasooriya',
  accountNumber: '232020053173',
  branch: 'Anuradhapura New Town',
  whatsappDisplay: '+94 71 952 4213',
  whatsappDigits: '94719524213',
  reservationsEmail: 'reservations@junglelifesigiriya.com',
} as const;

export interface BookingEmailParams {
  bookingId: string;
  bookingReference?: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  cabanaName: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  guests: number;
  totalUSD: number;
  totalLKR: number;
  currency: 'USD' | 'LKR';
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentSlipUrl?: string;
  paymentSlipFilename?: string;
  paymentSlipAttachment?: {
    filename: string;
    content: Buffer;
    contentType: string;
  };
  transactionId: string;
  cardBrand?: string;
  cardLast4?: string;
  addOns?: { name: string; priceUSD: number; priceLKR: number; quantity: number }[];
  notes?: string;
}

const formatBookingReference = (
  bookingId: string,
  bookingReference?: string
): string => {
  if (bookingReference && bookingReference.trim()) {
    return bookingReference.trim();
  }
  return `#JL-${bookingId.slice(-4).toUpperCase()}`;
};

const formatPaymentMethodLabel = (params: {
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  cardBrand?: string;
  cardLast4?: string;
}): string => {
  const { paymentMethod, paymentStatus, cardBrand, cardLast4 } = params;
  if (paymentMethod === 'BANK_TRANSFER') {
    return 'Bank Transfer (50% or Full Advance)';
  }
  if (
    paymentMethod === 'PAY_AT_PROPERTY' ||
    paymentMethod === 'pay_at_property'
  ) {
    return 'Pay at Property (Cash in LKR or USD upon arrival)';
  }
  if (paymentStatus === 'paid' || paymentMethod === 'card') {
    if (cardBrand && cardLast4) {
      return `${cardBrand} •••• ${cardLast4}`;
    }
    return cardBrand || 'Online Payment';
  }
  return 'Pay at Property';
};

const sendBookingSmtpEmail = async (mailOptions: {
  from: string;
  to: string | string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: EmailAttachment[];
}) => {
  const transporter = getSmtpTransporter();
  try {
    return await transporter.sendMail(mailOptions);
  } catch (primaryErr) {
    if (mailOptions.from !== env.smtpFrom && env.smtpFrom) {
      console.warn(
        `[Email] SMTP rejected sender "${mailOptions.from}"; retrying with configured SMTP_FROM "${env.smtpFrom}" (Reply-To preserved).`
      );
      return await transporter.sendMail({
        ...mailOptions,
        from: env.smtpFrom,
      });
    }
    throw primaryErr;
  }
};

export const sendBookingConfirmationEmail = async (
  params: BookingEmailParams
): Promise<EmailDeliveryResult> => {
  const {
    guestEmail: toEmail,
    guestName,
    bookingId,
    bookingReference,
    cabanaName,
    checkIn,
    checkOut,
    checkInTime,
    checkOutTime,
    guests,
    totalUSD,
    totalLKR,
    currency,
    paymentMethod,
    paymentStatus,
    paymentSlipFilename,
    transactionId,
    cardBrand,
    cardLast4,
    addOns = [],
  } = params;

  const bookingRef = formatBookingReference(bookingId, bookingReference);
  const isPaid = paymentStatus === 'paid';
  const isSlipUploaded =
    paymentStatus === 'SLIP_UPLOADED_PENDING_VERIFICATION' ||
    paymentMethod === 'BANK_TRANSFER';
  const usdFormatted = `$${Number(totalUSD).toFixed(2)} USD`;
  const lkrFormatted = `LKR ${Math.round(totalLKR).toLocaleString('en-LK')}`;
  const amountDisplay =
    currency === 'LKR'
      ? `${lkrFormatted} (${usdFormatted})`
      : `${usdFormatted} (approx. ${lkrFormatted})`;
  const paymentSummary = formatPaymentMethodLabel({
    paymentMethod,
    paymentStatus,
    cardBrand,
    cardLast4,
  });
  const reservationsEmail = BANK_TRANSFER_DETAILS.reservationsEmail;
  const fromAddress = env.reservationsFromEmail || env.smtpFrom;

  const subject = isPaid
    ? `Jungle Life Sigiriya — Official Payment Receipt (${bookingRef})`
    : isSlipUploaded
      ? `Jungle Life Sigiriya — Payment Slip Received (${bookingRef})`
      : `Jungle Life Sigiriya — Reservation Request Received (${bookingRef})`;

  const statusLabelText = isPaid
    ? 'Verified / Paid'
    : isSlipUploaded
      ? 'Payment Slip Received — Pending Verification'
      : 'Reservation Request Received — Awaiting Confirmation';

  const paymentInstructionsText = isPaid
    ? [
        `Your payment has been verified and your stay at Jungle Life Sigiriya is confirmed.`,
      ]
    : isSlipUploaded
      ? [
          `Payment Slip Status: Pending Verification`,
          ...(paymentSlipFilename
            ? [`  Uploaded File : ${paymentSlipFilename}`]
            : []),
          `  Our team is verifying your bank transfer against our bank statement and will email your Official Payment Receipt once confirmed.`,
        ]
      : [
          `Pay at Property — Awaiting Confirmation:`,
          `  Our team will call you shortly to confirm your reservation. You may also call or WhatsApp us at ${BANK_TRANSFER_DETAILS.whatsappDisplay} to check your reservation status.`,
        ];

  const addOnsTextLines =
    addOns.length > 0
      ? [
          `  Add-ons           : ${addOns.map((a) => `${a.name} ($${Number(a.priceUSD).toFixed(2)})`).join(', ')}`,
        ]
      : [];

  const plainText = [
    `Jungle Life — Sigiriya ${isPaid ? 'Official Payment Receipt' : 'Reservation Request'}`,
    `Nature's Embrace • Sigiriya, Sri Lanka`,
    ``,
    `Ayubowan ${guestName},`,
    ``,
    isPaid
      ? `Thank you for your payment! Your stay at Jungle Life Sigiriya is now confirmed.`
      : isSlipUploaded
        ? `Thank you for uploading your bank transfer payment slip! Your booking request is currently pending verification.`
        : `Thank you for reserving with Jungle Life Sigiriya! We have received your reservation request.`,
    ``,
    `  Booking Reference : ${bookingRef}`,
    ...(isPaid
      ? [`  Transaction ID    : ${transactionId || 'Verified'}`]
      : [`  Status            : ${statusLabelText}`]),
    `  Payment Method    : ${paymentSummary}`,
    `  Cabana            : ${cabanaName}`,
    `  Check-in          : ${checkIn} (${checkInTime})`,
    `  Check-out         : ${checkOut} (${checkOutTime})`,
    `  Guests            : ${guests} ${guests === 1 ? 'Guest' : 'Guests'}`,
    ...addOnsTextLines,
    `  ${isPaid ? 'Total Paid' : 'Total Amount'}      : ${amountDisplay}`,
    ``,
    ...paymentInstructionsText,
    ``,
    `Cancellation Policy: Free cancellation up to 3 days before arrival.`,
    ``,
    `We look forward to welcoming you to the tranquil forests of Sigiriya.`,
    `For any pre-arrival requests, reply to this email (${reservationsEmail}) or call/WhatsApp us at ${BANK_TRANSFER_DETAILS.whatsappDisplay}.`,
  ].join('\n');

  const paymentInstructionsHtml = isPaid
    ? ''
    : isSlipUploaded
      ? `
              <div style="background: #FFFBF5; border: 1px solid #E6D2B5; border-radius: 12px; padding: 16px 20px; margin-bottom: 18px;">
                <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #8F5732;">Payment Slip Received &mdash; Pending Verification</p>
                ${
                  paymentSlipFilename
                    ? `<p style="margin: 0 0 6px; font-size: 12.5px; color: #1B362D;"><strong>Uploaded Slip:</strong> ${escapeHtml(paymentSlipFilename)}</p>`
                    : ''
                }
                <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #525B56;">
                  Our team is verifying your bank transfer against our bank statement. Once verified, we will send you your Official Payment Receipt. For immediate assistance, WhatsApp us at <a href="https://wa.me/${BANK_TRANSFER_DETAILS.whatsappDigits}" style="color: #1B362D; font-weight: 700; text-decoration: none;">${escapeHtml(BANK_TRANSFER_DETAILS.whatsappDisplay)}</a>.
                </p>
              </div>
      `
      : `
              <div style="background: #F4F7F5; border: 1px solid #D5E2DA; border-radius: 12px; padding: 14px 18px; margin-bottom: 18px;">
                <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #1B362D;">Reservation Request Received &mdash; Awaiting Confirmation</p>
                <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #525B56;">
                  Our team will call you shortly to confirm your reservation. You may also call or WhatsApp us at <a href="https://wa.me/${BANK_TRANSFER_DETAILS.whatsappDigits}" style="color: #1B362D; font-weight: 700; text-decoration: none;">${escapeHtml(BANK_TRANSFER_DETAILS.whatsappDisplay)}</a> to check your reservation status.
                </p>
              </div>
      `;

  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
            <div style="background: #1B362D; color: #F5F2EB; padding: 26px 30px;">
              <h1 style="margin: 0; font-family: Georgia, serif; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
              <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">Nature's Embrace &bull; Sigiriya, Sri Lanka</p>
            </div>
            <div style="padding: 28px 30px; color: #1B362D;">
              <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: ${
                isPaid ? '#ECFDF5' : '#FEF3C7'
              }; border: 1px solid ${
                isPaid ? '#A7F3D0' : '#FDE68A'
              }; color: ${
                isPaid ? '#065F46' : '#92400E'
              }; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 14px;">
                ${
                  isPaid
                    ? 'Verified &amp; Paid'
                    : isSlipUploaded
                      ? 'Payment Slip Received &bull; Pending Verification'
                      : 'Reservation Request Received &bull; Awaiting Confirmation'
                }
              </div>
              <p style="margin: 0 0 12px; font-size: 15px;">Ayubowan <strong>${escapeHtml(guestName)}</strong>,</p>
              <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #525B56;">
                ${
                  isPaid
                    ? 'Thank you for completing your payment. Your eco-luxury sanctuary dates at <strong>Jungle Life Sigiriya</strong> are now locked and confirmed.'
                    : isSlipUploaded
                      ? 'We have received your bank transfer payment slip for <strong>Jungle Life Sigiriya</strong>. Your reservation is pending verification by our team.'
                      : 'Thank you for booking with <strong>Jungle Life Sigiriya</strong>. We have received your reservation request and our team will contact you shortly.'
                }
              </p>

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 18px 20px; margin-bottom: 18px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280; width: 40%;">Booking Reference</td>
                    <td style="padding: 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; color: #1B362D;">${escapeHtml(bookingRef)}</td>
                  </tr>
                  ${
                    isPaid
                      ? `<tr>
                    <td style="padding: 6px 0; color: #6B7280;">Transaction ID</td>
                    <td style="padding: 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; color: #065F46;">${escapeHtml(transactionId || 'Verified')}</td>
                  </tr>`
                      : `<tr>
                    <td style="padding: 6px 0; color: #6B7280;">Payment Status</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #92400E;">${
                      isSlipUploaded
                        ? 'Pending Verification'
                        : 'Awaiting Confirmation'
                    }</td>
                  </tr>`
                  }
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Payment Method</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(paymentSummary)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Cabana</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(cabanaName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Check-in</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(checkIn)} <span style="font-weight: 400; color: #6B7280;">(${escapeHtml(checkInTime)})</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Check-out</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${escapeHtml(checkOut)} <span style="font-weight: 400; color: #6B7280;">(${escapeHtml(checkOutTime)})</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6B7280;">Guests</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #1B362D;">${guests} ${guests === 1 ? 'Guest' : 'Guests'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 0 4px; border-top: 1px solid #E5DFD5; color: #6B7280; font-weight: 600;">${
                      isPaid ? 'Total Paid' : 'Total Amount'
                    }</td>
                    <td style="padding: 10px 0 4px; border-top: 1px solid #E5DFD5; font-size: 15px; font-weight: 700; color: #1B362D;">${escapeHtml(amountDisplay)}</td>
                  </tr>
                </table>
              </div>

              ${paymentInstructionsHtml}

              <p style="margin: 0 0 12px; font-size: 12px; color: #1B362D; font-weight: 600;">
                Cancellation Policy: <span style="font-weight: 400; color: #525B56;">Free cancellation up to 3 days before arrival.</span>
              </p>

              <p style="margin: 0; font-size: 12px; color: #6B7280; line-height: 1.55;">
                If you have arrival notes, dietary preferences, or transfer requests, reply directly to this email or write to <a href="mailto:${escapeHtml(reservationsEmail)}" style="color: #8F5732; font-weight: 600; text-decoration: none;">${escapeHtml(reservationsEmail)}</a>.
              </p>
            </div>
          </div>
        `;

  console.log(
    `[Email] Sending guest booking confirmation (${bookingRef}) from ${fromAddress} to ${toEmail}...`
  );

  if (isResendConfigured()) {
    try {
      const resendRes = await sendViaResendApi({
        from: fromAddress,
        to: toEmail,
        replyTo: reservationsEmail,
        subject,
        text: plainText,
        html,
      });

      console.log(
        `[Email] Guest booking confirmation (${bookingRef}) sent via Resend to ${toEmail} (messageId: ${resendRes.id ?? 'n/a'})`
      );
      return { deliveredVia: 'resend', messageId: resendRes.id };
    } catch (err) {
      console.error(
        `[Email] Resend guest booking confirmation (${bookingRef}) failed for ${toEmail}:`,
        err
      );
      throw err;
    }
  } else if (isSmtpConfigured()) {
    try {
      const info = await sendBookingSmtpEmail({
        from: fromAddress,
        to: toEmail,
        replyTo: reservationsEmail,
        subject,
        text: plainText,
        html,
      });

      console.log(
        `[Email] Guest booking confirmation (${bookingRef}) sent via SMTP to ${toEmail} (messageId: ${info.messageId ?? 'n/a'})`
      );
      return { deliveredVia: 'smtp', messageId: info.messageId };
    } catch (err) {
      console.error(
        `[Email] SMTP guest booking confirmation (${bookingRef}) failed for ${toEmail}:`,
        err
      );
      throw err;
    }
  }

  console.log('\n==============================================================');
  console.log('[Jungle Life Bookings] BOOKING CONFIRMATION EMAIL (CONSOLE)');
  console.log(`  From           : ${fromAddress}`);
  console.log(`  To             : ${guestName} <${toEmail}>`);
  console.log(`  Booking Ref    : ${bookingRef}`);
  console.log(`  Payment Method : ${paymentSummary}`);
  console.log(`  Payment Status : ${paymentStatus || 'PENDING_CONFIRMATION'}`);
  if (transactionId) {
    console.log(`  Transaction ID : ${transactionId}`);
  }
  console.log(`  Cabana         : ${cabanaName}`);
  console.log(`  Dates          : ${checkIn} -> ${checkOut}`);
  console.log(`  Total          : ${amountDisplay}`);
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};

export const DEFAULT_ADMIN_BOOKING_ALERT_EMAILS: readonly string[] = [
  'support@junglelifesigiriya.com',
  'reservations@junglelifesigiriya.com',
];

export const resolveAdminAlertRecipients = (
  input?: string | string[]
): string[] => {
  if (Array.isArray(input)) {
    const cleaned = input.map((addr) => addr.trim()).filter(Boolean);
    if (cleaned.length > 0) {
      return cleaned;
    }
  } else if (typeof input === 'string' && input.trim()) {
    const cleaned = input
      .split(',')
      .map((addr) => addr.trim())
      .filter(Boolean);
    if (cleaned.length > 0) {
      return cleaned;
    }
  }

  return [...DEFAULT_ADMIN_BOOKING_ALERT_EMAILS];
};

export const sendAdminNewBookingAlertEmail = async (
  params: BookingEmailParams & { adminEmail?: string | string[] }
): Promise<EmailDeliveryResult> => {
  const {
    adminEmail: explicitAdminEmail,
    bookingId,
    bookingReference,
    guestName,
    guestEmail,
    guestPhone,
    cabanaName,
    checkIn,
    checkOut,
    checkInTime,
    checkOutTime,
    guests,
    totalUSD,
    totalLKR,
    currency,
    paymentMethod,
    paymentStatus,
    paymentSlipUrl,
    paymentSlipFilename,
    paymentSlipAttachment,
    transactionId,
    cardBrand,
    cardLast4,
    addOns = [],
    notes = '',
  } = params;

  const baseRecipients = resolveAdminAlertRecipients(
    explicitAdminEmail ?? process.env.ADMIN_EMAIL
  );
  const adminRecipients = Array.from(
    new Set([...baseRecipients, BANK_TRANSFER_DETAILS.reservationsEmail])
  );
  const recipientsDisplay = adminRecipients.join(', ');
  const fromAddress = env.reservationsFromEmail || env.smtpFrom;

  const bookingRef = formatBookingReference(bookingId, bookingReference);
  const isPaid = paymentStatus === 'paid';
  const isSlipUploaded =
    paymentStatus === 'SLIP_UPLOADED_PENDING_VERIFICATION' ||
    Boolean(paymentSlipUrl || paymentSlipAttachment);
  const usdFormatted = `$${Number(totalUSD).toFixed(2)} USD`;
  const lkrFormatted = `LKR ${Math.round(totalLKR).toLocaleString('en-LK')}`;
  const paymentSummary = formatPaymentMethodLabel({
    paymentMethod,
    paymentStatus,
    cardBrand,
    cardLast4,
  });
  const paymentShortLabel = isSlipUploaded
    ? 'Bank Transfer Slip Uploaded'
    : paymentMethod === 'BANK_TRANSFER'
      ? 'Bank Transfer'
      : paymentMethod === 'PAY_AT_PROPERTY' ||
          paymentMethod === 'pay_at_property'
        ? 'Pay at Property'
        : 'Online Payment';

  const subject = isPaid
    ? `[Jungle Life Admin] New Paid Booking Confirmed — ${bookingRef} (${guestName})`
    : isSlipUploaded
      ? `[Jungle Life Admin] Verify Bank Transfer Slip — ${bookingRef} (${guestName})`
      : `[Jungle Life Admin] New Booking Request (${paymentShortLabel}) — ${bookingRef} (${guestName})`;

  const addOnsText =
    addOns.length > 0
      ? addOns.map((a) => `    - ${a.name} ($${a.priceUSD})`).join('\n')
      : '    None';

  const slipTextLines = isSlipUploaded
    ? [
        ``,
        `  Payment Slip Verification Required:`,
        ...(paymentSlipFilename
          ? [`    File Name : ${paymentSlipFilename}`]
          : []),
        ...(paymentSlipUrl ? [`    Slip Link : ${paymentSlipUrl}`] : []),
        ...(paymentSlipAttachment
          ? [`    Attachment: Payment slip is attached directly to this email.`]
          : []),
      ]
    : [];

  const plainText = [
    isPaid
      ? `Jungle Life Sigiriya — New Paid Booking Alert`
      : isSlipUploaded
        ? `Jungle Life Sigiriya — Bank Transfer Slip Uploaded (Pending Verification)`
        : `Jungle Life Sigiriya — New Booking Request Alert`,
    ``,
    isPaid
      ? `A new online booking has been paid and confirmed:`
      : isSlipUploaded
        ? `A guest has submitted a Bank Transfer booking and uploaded a payment slip for verification against your bank statement:`
        : `A new reservation request has been submitted via the website:`,
    ``,
    `  Booking Reference : ${bookingRef}`,
    `  Status            : ${
      isPaid
        ? 'Confirmed (Paid)'
        : isSlipUploaded
          ? 'Pending Bank Transfer Verification'
          : 'Awaiting Confirmation'
    }`,
    ...(isPaid
      ? [`  Transaction ID    : ${transactionId || 'Verified'}`]
      : [`  Payment Status    : ${paymentStatus || 'PENDING_CONFIRMATION'}`]),
    `  Payment Method    : ${paymentSummary} (${currency})`,
    `  ${isPaid ? 'Total Paid' : 'Total Amount'}      : ${usdFormatted} / ${lkrFormatted}`,
    ...slipTextLines,
    ``,
    `  Guest Name        : ${guestName}`,
    `  Guest Email       : ${guestEmail}`,
    `  Guest Phone       : ${guestPhone}`,
    ``,
    `  Cabana            : ${cabanaName}`,
    `  Check-in          : ${checkIn} (${checkInTime})`,
    `  Check-out         : ${checkOut} (${checkOutTime})`,
    `  Guests            : ${guests} ${guests === 1 ? 'Guest' : 'Guests'}`,
    `  Add-ons           :`,
    addOnsText,
    ...(notes.trim() ? [`  Guest Notes       : ${notes.trim()}`] : []),
    ``,
    `Reply directly to this email to message ${guestName} (${guestEmail}).`,
  ].join('\n');

  const slipSectionHtml = isSlipUploaded
    ? `
              <div style="background: #FFFBF5; border: 1px solid #E6D2B5; border-radius: 12px; padding: 16px 20px; margin-bottom: 16px;">
                <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #8F5732;">Bank Transfer Slip — Action Required</p>
                <p style="margin: 0 0 8px; font-size: 13px; color: #525B56; line-height: 1.55;">
                  Please verify the uploaded payment slip against your bank statement before confirming this reservation.
                </p>
                ${
                  paymentSlipFilename
                    ? `<p style="margin: 0 0 6px; font-size: 12.5px; color: #1B362D;"><strong>Uploaded File:</strong> ${escapeHtml(paymentSlipFilename)}</p>`
                    : ''
                }
                ${
                  paymentSlipUrl && /^https?:\/\//i.test(paymentSlipUrl)
                    ? `<p style="margin: 8px 0 0;"><a href="${escapeHtml(paymentSlipUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 8px 16px; border-radius: 999px; background: #1B362D; color: #F5F2EB; font-size: 12px; font-weight: 600; text-decoration: none;">View Uploaded Payment Slip &rarr;</a></p>`
                    : ''
                }
                ${
                  paymentSlipAttachment
                    ? `<p style="margin: 8px 0 0; font-size: 11.5px; color: #6B7280;">The uploaded payment slip is also attached directly to this email.</p>`
                    : ''
                }
              </div>
    `
    : '';

  const adminAttachments: EmailAttachment[] | undefined = paymentSlipAttachment
    ? [
        {
          filename: paymentSlipAttachment.filename,
          content: paymentSlipAttachment.content,
          contentType: paymentSlipAttachment.contentType,
        },
      ]
    : undefined;

  const addOnsHtml =
    addOns.length > 0
      ? addOns
          .map(
            (a) =>
              `<li style="margin: 2px 0;">${escapeHtml(a.name)} ($${Number(a.priceUSD).toFixed(2)})</li>`
          )
          .join('')
      : '<li style="margin: 2px 0; color: #6B7280;">None selected</li>';

  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #FAF8F5; border: 1px solid #E5DFD5; border-radius: 16px; overflow: hidden;">
            <div style="background: #1B362D; color: #F5F2EB; padding: 24px 30px;">
              <h1 style="margin: 0; font-family: Georgia, serif; font-size: 22px; letter-spacing: 0.12em; text-transform: uppercase;">JUNGLE LIFE</h1>
              <p style="margin: 4px 0 0; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #C88A55;">${
                isPaid ? 'New Paid Reservation Alert' : 'New Reservation Request'
              } &bull; Admin Notice</p>
            </div>
            <div style="padding: 26px 30px; color: #1B362D;">
              <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: ${
                isPaid ? '#ECFDF5' : '#FEF3C7'
              }; border: 1px solid ${
                isPaid ? '#A7F3D0' : '#FDE68A'
              }; color: ${
                isPaid ? '#065F46' : '#92400E'
              }; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 16px;">
                ${
                  isPaid ? 'Paid &amp; Confirmed' : escapeHtml(paymentShortLabel)
                } &bull; ${escapeHtml(bookingRef)}
              </div>

              ${slipSectionHtml}

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 18px 20px; margin-bottom: 16px;">
                <p style="margin: 0 0 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #8F5732;">Guest Details</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280; width: 38%;">Guest Name</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(guestName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Guest Email</td>
                    <td style="padding: 5px 0;"><a href="mailto:${escapeHtml(guestEmail)}" style="color: #8F5732; font-weight: 600; text-decoration: none;">${escapeHtml(guestEmail)}</a></td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Phone / WhatsApp</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(guestPhone)}</td>
                  </tr>
                </table>
              </div>

              <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 18px 20px; margin-bottom: 16px;">
                <p style="margin: 0 0 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #8F5732;">Reservation &amp; Payment</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280; width: 38%;">Cabana</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(cabanaName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Check-in</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(checkIn)} <span style="font-weight: 400; color: #6B7280;">(${escapeHtml(checkInTime)})</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Check-out</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(checkOut)} <span style="font-weight: 400; color: #6B7280;">(${escapeHtml(checkOutTime)})</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Guests</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${guests} ${guests === 1 ? 'Guest' : 'Guests'}</td>
                  </tr>
                  ${
                    isPaid
                      ? `<tr>
                    <td style="padding: 5px 0; color: #6B7280;">Transaction ID</td>
                    <td style="padding: 5px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; color: #065F46;">${escapeHtml(transactionId || 'Verified')}</td>
                  </tr>`
                      : `<tr>
                    <td style="padding: 5px 0; color: #6B7280;">Payment Status</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #92400E;">${escapeHtml(paymentStatus || 'PENDING_CONFIRMATION')}</td>
                  </tr>`
                  }
                  <tr>
                    <td style="padding: 5px 0; color: #6B7280;">Payment Method</td>
                    <td style="padding: 5px 0; font-weight: 600; color: #1B362D;">${escapeHtml(paymentSummary)} (${escapeHtml(currency)})</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 0 4px; border-top: 1px solid #E5DFD5; color: #6B7280; font-weight: 600;">${
                      isPaid ? 'Total Paid' : 'Total Amount'
                    }</td>
                    <td style="padding: 10px 0 4px; border-top: 1px solid #E5DFD5; font-size: 15px; font-weight: 700; color: #1B362D;">${escapeHtml(usdFormatted)} &middot; ${escapeHtml(lkrFormatted)}</td>
                  </tr>
                </table>
                <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #E5DFD5; font-size: 12.5px;">
                  <strong style="color: #6B7280;">Add-ons:</strong>
                  <ul style="margin: 4px 0 0; padding-left: 18px; color: #1B362D;">${addOnsHtml}</ul>
                </div>
                ${
                  notes.trim()
                    ? `<div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #E5DFD5; font-size: 12.5px;"><strong style="color: #6B7280;">Guest Notes:</strong><p style="margin: 4px 0 0; color: #1F2421;">${escapeHtml(notes.trim()).replace(/\r?\n/g, '<br />')}</p></div>`
                    : ''
                }
              </div>

              <p style="margin: 0; font-size: 12px; color: #6B7280; line-height: 1.5;">
                Reply directly to this email to contact <strong>${escapeHtml(guestName)}</strong>.
              </p>
            </div>
          </div>
        `;

  console.log(
    `[Email] Sending admin new booking alert (${bookingRef}) from ${fromAddress} to [${recipientsDisplay}]...`
  );

  if (isResendConfigured()) {
    try {
      const resendRes = await sendViaResendApi({
        from: fromAddress,
        to: adminRecipients,
        replyTo: guestEmail || undefined,
        subject,
        text: plainText,
        html,
        attachments: adminAttachments,
      });

      console.log(
        `[Email] Admin new booking alert (${bookingRef}) sent via Resend to [${recipientsDisplay}] (messageId: ${resendRes.id ?? 'n/a'})`
      );
      return { deliveredVia: 'resend', messageId: resendRes.id };
    } catch (err) {
      console.error(
        `[Email] Resend admin new booking alert (${bookingRef}) failed for [${recipientsDisplay}]:`,
        err
      );
      throw err;
    }
  } else if (isSmtpConfigured()) {
    try {
      const info = await sendBookingSmtpEmail({
        from: fromAddress,
        to: adminRecipients,
        replyTo: guestEmail || undefined,
        subject,
        text: plainText,
        html,
        attachments: adminAttachments,
      });

      console.log(
        `[Email] Admin new booking alert (${bookingRef}) sent via SMTP to [${recipientsDisplay}] (messageId: ${info.messageId ?? 'n/a'})`
      );
      return { deliveredVia: 'smtp', messageId: info.messageId };
    } catch (err) {
      console.error(
        `[Email] SMTP admin new booking alert (${bookingRef}) failed for [${recipientsDisplay}]:`,
        err
      );
      throw err;
    }
  }

  console.log('\n==============================================================');
  console.log('[Jungle Life Admin] NEW BOOKING ALERT (CONSOLE)');
  console.log(`  From           : ${fromAddress}`);
  console.log(`  To             : ${recipientsDisplay}`);
  console.log(`  Booking Ref    : ${bookingRef}`);
  console.log(`  Payment Method : ${paymentSummary}`);
  console.log(`  Payment Status : ${paymentStatus || 'PENDING_CONFIRMATION'}`);
  console.log(`  Guest          : ${guestName} <${guestEmail}> (${guestPhone})`);
  if (transactionId) {
    console.log(`  Transaction ID : ${transactionId}`);
  }
  console.log(`  Cabana         : ${cabanaName}`);
  console.log(`  Dates          : ${checkIn} -> ${checkOut}`);
  console.log(`  Total          : ${usdFormatted} / ${lkrFormatted}`);
  console.log('==============================================================\n');

  return { deliveredVia: 'console' };
};
