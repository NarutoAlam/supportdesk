import { z } from 'zod';
import { API_KEY_SCOPES } from '../models/ApiKey.js';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/Ticket.js';

export const registerOrgSchema = z
  .object({
    organizationName: z
      .string({ error: 'Organization name is required' })
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters'),
    name: z
      .string({ error: 'Admin name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    password: z
      .string({ error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters')
      .regex(
        /^(?=.*[A-Za-z])(?=.*\d).+$/,
        'Password must include at least one letter and one number'
      ),
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      path: ['confirmPassword'],
      message: 'Passwords do not match',
    }
  );

export const createApiKeySchema = z.object({
  name: z
    .string({ error: 'Key name is required' })
    .trim()
    .min(2, 'Key name must be at least 2 characters')
    .max(80, 'Key name cannot exceed 80 characters'),
  keyType: z.enum(['secret', 'publishable']).default('secret'),
  scopes: z
    .array(z.enum(API_KEY_SCOPES))
    .min(1, 'Select at least one scope')
    .default(API_KEY_SCOPES),
  expiresInDays: z.coerce.number().int().min(1).max(365).nullable().optional(),
});

export const updateOrgStatusSchema = z.object({
  isActive: z.boolean({ error: 'isActive boolean is required' }),
});

export const updateOrgPlanSchema = z.object({
  plan: z.enum(['free', 'pro']),
  customRateLimitPerMin: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .nullable()
    .optional(),
  customMaxApiKeys: z.coerce
    .number()
    .int()
    .min(1)
    .max(200)
    .nullable()
    .optional(),
});

export const updatePlatformSettingsSchema = z.object({
  allowOrgRegistration: z.boolean(),
  maintenanceBanner: z.string().trim().max(300).default(''),
  plans: z.object({
    free: z.object({
      rateLimitPerMin: z.coerce.number().int().min(1).max(10000),
      maxActiveKeys: z.coerce.number().int().min(1).max(200),
    }),
    pro: z.object({
      rateLimitPerMin: z.coerce.number().int().min(1).max(10000),
      maxActiveKeys: z.coerce.number().int().min(1).max(200),
    }),
  }),
});

export const v1CreateTicketSchema = z.object({
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(5, 'Title must be at least 5 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string({ error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000, 'Description cannot exceed 3000 characters'),
  category: z.enum(TICKET_CATEGORIES, {
    error: 'Please provide a valid category',
  }),
  priority: z.enum(TICKET_PRIORITIES).default('medium'),
  requesterName: z.string().trim().max(120).optional().default(''),
  requesterEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Invalid requesterEmail address'
    )
    .optional()
    .default(''),
  externalUserId: z.string().trim().max(150).optional().default(''),
});

export const v1UpdateTicketSchema = z
  .object({
    title: z.string().trim().min(5).max(150).optional(),
    description: z.string().trim().min(10).max(3000).optional(),
    category: z.enum(TICKET_CATEGORIES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    status: z.enum(TICKET_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });
