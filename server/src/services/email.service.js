import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { EmailSettings } from '../models/EmailSettings.js';
import { decryptSecret } from '../utils/crypto.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

const wrapTemplate = (heading, bodyHtml, ctaLabel, ctaUrl) => `
  <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
    <div style="margin-bottom:20px;">
      <span style="display:inline-block;background:#4f46e5;color:#fff;font-weight:700;font-size:13px;padding:6px 12px;border-radius:8px;">SupportDesk</span>
    </div>
    <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">${escapeHtml(heading)}</h2>
    <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
    ${
      ctaLabel && ctaUrl
        ? `<div style="margin-top:24px;">
             <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px;">${escapeHtml(ctaLabel)}</a>
           </div>`
        : ''
    }
    <p style="margin:28px 0 0;font-size:12px;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:16px;">
      This email was sent automatically by SupportDesk. If you did not expect this message, you can safely ignore it.
    </p>
  </div>
`;

export const getOrCreateEmailSettings = async ({ includeSecret = false } = {}) => {
  let query = EmailSettings.findById('default');
  if (includeSecret) {
    query = query.select('+smtpPasswordEncrypted');
  }
  let settings = await query;
  if (!settings) {
    settings = await EmailSettings.create({
      _id: 'default',
      appBaseUrl: env.clientUrl,
    });
    if (includeSecret) {
      settings = await EmailSettings.findById('default').select(
        '+smtpPasswordEncrypted'
      );
    }
  }
  return settings;
};

const createTransporterFromSettings = (settings) => {
  const password = decryptSecret(settings.smtpPasswordEncrypted);
  const auth =
    settings.smtpUser && password
      ? { user: settings.smtpUser, pass: password }
      : undefined;

  return nodemailer.createTransport({
    host: settings.smtpHost,
    port: Number(settings.smtpPort) || 587,
    secure: Boolean(settings.smtpSecure),
    auth,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
};

export const sendEmail = async ({
  to,
  subject,
  html,
  text,
  notificationKey = null,
  requireEnabled = true,
}) => {
  const settings = await getOrCreateEmailSettings({ includeSecret: true });

  if (requireEnabled && !settings.enabled) {
    return { sent: false, reason: 'Email notifications are disabled.' };
  }

  if (notificationKey && settings.notifications?.[notificationKey] === false) {
    return { sent: false, reason: `Notification "${notificationKey}" is disabled.` };
  }

  if (!settings.smtpHost || !settings.fromEmail) {
    return { sent: false, reason: 'SMTP host and From email are not configured.' };
  }

  if (env.isTest && process.env.ENABLE_EMAIL_IN_TEST !== 'true') {
    return { sent: false, reason: 'Skipped in test mode.' };
  }

  const transporter = createTransporterFromSettings(settings);
  const from = settings.fromName
    ? `"${settings.fromName.replace(/"/g, '')}" <${settings.fromEmail}>`
    : settings.fromEmail;

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    html,
    text,
  });

  return { sent: true, messageId: info.messageId };
};

const sendSafely = async (payload) => {
  try {
    return await sendEmail(payload);
  } catch (err) {
    console.error('[Email Error]', err.message);
    return { sent: false, reason: err.message };
  }
};

const getBaseUrl = async () => {
  const settings = await getOrCreateEmailSettings();
  return (settings.appBaseUrl || env.clientUrl).replace(/\/+$/, '');
};

export const sendVerificationEmail = async (user, rawToken) => {
  const baseUrl = await getBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  return sendSafely({
    to: user.email,
    subject: 'Verify your SupportDesk email address',
    notificationKey: 'emailVerification',
    text: `Hi ${user.name}, please verify your email by opening: ${verifyUrl} (expires in 24 hours).`,
    html: wrapTemplate(
      'Verify your email address',
      `<p>Hi ${escapeHtml(user.name)},</p><p>Thanks for joining SupportDesk. Please confirm your email address using the button below. This link expires in 24 hours.</p>`,
      'Verify Email',
      verifyUrl
    ),
  });
};

export const sendPasswordResetEmail = async (user, rawToken) => {
  const baseUrl = await getBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  return sendSafely({
    to: user.email,
    subject: 'Reset your SupportDesk password',
    text: `Hi ${user.name}, reset your password using this link: ${resetUrl} (expires in 1 hour). If you did not request this, ignore this email.`,
    html: wrapTemplate(
      'Password reset request',
      `<p>Hi ${escapeHtml(user.name)},</p><p>We received a request to reset your SupportDesk password. Click the button below to choose a new password. This link expires in 1 hour.</p>`,
      'Reset Password',
      resetUrl
    ),
  });
};

export const sendTicketCreatedEmail = async (ticket, customer) => {
  if (!customer?.email) return { sent: false, reason: 'No customer email.' };
  const baseUrl = await getBaseUrl();
  const ticketUrl = `${baseUrl}/tickets/${ticket._id}`;
  return sendSafely({
    to: customer.email,
    subject: `[${ticket.ticketNumber}] Ticket received: ${ticket.title}`,
    notificationKey: 'ticketCreated',
    text: `Hi ${customer.name}, we received your support ticket ${ticket.ticketNumber}: "${ticket.title}". View it at ${ticketUrl}`,
    html: wrapTemplate(
      `Ticket ${ticket.ticketNumber} received`,
      `<p>Hi ${escapeHtml(customer.name)},</p><p>Your support request <strong>${escapeHtml(ticket.title)}</strong> has been created with <strong>${escapeHtml(ticket.priority)}</strong> priority. Our team will review it shortly.</p>`,
      'View Ticket',
      ticketUrl
    ),
  });
};

export const sendTicketReplyEmail = async ({ ticket, recipient, author, message, isAdminRecipient }) => {
  if (!recipient?.email) return { sent: false, reason: 'No recipient email.' };
  const baseUrl = await getBaseUrl();
  const ticketUrl = isAdminRecipient
    ? `${baseUrl}/admin/tickets/${ticket._id}`
    : `${baseUrl}/tickets/${ticket._id}`;
  const preview = escapeHtml(message.slice(0, 400));
  return sendSafely({
    to: recipient.email,
    subject: `[${ticket.ticketNumber}] New reply on "${ticket.title}"`,
    notificationKey: 'ticketReply',
    text: `${author.name} replied on ${ticket.ticketNumber}: "${message.slice(0, 400)}". View: ${ticketUrl}`,
    html: wrapTemplate(
      `New reply on ${ticket.ticketNumber}`,
      `<p><strong>${escapeHtml(author.name)}</strong> (${escapeHtml(author.role)}) replied on <strong>${escapeHtml(ticket.title)}</strong>:</p><blockquote style="margin:12px 0;padding:12px 14px;background:#f8fafc;border-left:3px solid #4f46e5;color:#1e293b;">${preview}</blockquote>`,
      'View Conversation',
      ticketUrl
    ),
  });
};

export const sendTicketStatusEmail = async (ticket, customer, prevStatus) => {
  if (!customer?.email) return { sent: false, reason: 'No customer email.' };
  const baseUrl = await getBaseUrl();
  const ticketUrl = `${baseUrl}/tickets/${ticket._id}`;
  const oldLabel = STATUS_LABELS[prevStatus] || prevStatus;
  const newLabel = STATUS_LABELS[ticket.status] || ticket.status;
  return sendSafely({
    to: customer.email,
    subject: `[${ticket.ticketNumber}] Status updated to ${newLabel}`,
    notificationKey: 'ticketStatusChanged',
    text: `Your ticket ${ticket.ticketNumber} ("${ticket.title}") changed status from ${oldLabel} to ${newLabel}. View: ${ticketUrl}`,
    html: wrapTemplate(
      `Status updated: ${newLabel}`,
      `<p>Hi ${escapeHtml(customer.name)},</p><p>The status of ticket <strong>${escapeHtml(ticket.ticketNumber)}</strong> (${escapeHtml(ticket.title)}) changed from <strong>${escapeHtml(oldLabel)}</strong> to <strong>${escapeHtml(newLabel)}</strong>.</p>`,
      'View Ticket',
      ticketUrl
    ),
  });
};

export const sendTestEmail = async (toEmail) => {
  return sendEmail({
    to: toEmail,
    subject: 'SupportDesk SMTP Test Email',
    requireEnabled: false,
    text: 'This is a test email from SupportDesk. Your SMTP configuration is working correctly.',
    html: wrapTemplate(
      'SMTP configuration verified',
      '<p>Your SupportDesk SMTP settings are working correctly. Notification emails can now be delivered.</p>'
    ),
  });
};
