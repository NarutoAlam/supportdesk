import { z } from 'zod';

export const updateEmailSettingsSchema = z.object({
  enabled: z.boolean(),
  smtpHost: z.string().trim().max(200).default(''),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  smtpSecure: z.boolean().default(false),
  smtpUser: z.string().trim().max(200).default(''),
  // Leave blank/undefined to keep existing stored encrypted password
  smtpPassword: z.string().max(500).optional(),
  clearPassword: z.boolean().optional(),
  fromName: z.string().trim().max(100).default('SupportDesk'),
  fromEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(150)
    .refine(
      (val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Please provide a valid From email address'
    )
    .default(''),
  appBaseUrl: z
    .string()
    .trim()
    .max(250)
    .refine(
      (val) => val === '' || /^https?:\/\/.+/i.test(val),
      'App Base URL must start with http:// or https://'
    )
    .default('http://localhost:5173'),
  notifications: z
    .object({
      emailVerification: z.boolean().default(true),
      ticketCreated: z.boolean().default(true),
      ticketReply: z.boolean().default(true),
      ticketStatusChanged: z.boolean().default(true),
    })
    .optional(),
});

export const testEmailSchema = z.object({
  toEmail: z
    .string({ error: 'Recipient email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid recipient email address'),
});
