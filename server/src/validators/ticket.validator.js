import { z } from 'zod';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/Ticket.js';

export const createTicketSchema = z.object({
  title: z
    .string({ required_error: 'Ticket title is required' })
    .trim()
    .min(5, 'Title must be at least 5 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string({ required_error: 'Ticket description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000, 'Description cannot exceed 3000 characters'),
  category: z.enum(TICKET_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a valid category' }),
  }),
  priority: z
    .enum(TICKET_PRIORITIES, {
      errorMap: () => ({ message: 'Priority must be low, medium, or high' }),
    })
    .default('medium'),
});

export const updateTicketSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Title must be at least 5 characters')
      .max(150, 'Title cannot exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(3000, 'Description cannot exceed 3000 characters')
      .optional(),
    category: z.enum(TICKET_CATEGORIES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const updateStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES, {
    errorMap: () => ({
      message: 'Status must be open, in_progress, resolved, or closed',
    }),
  }),
});

export const updatePrioritySchema = z.object({
  priority: z.enum(TICKET_PRIORITIES, {
    errorMap: () => ({ message: 'Priority must be low, medium, or high' }),
  }),
});

export const assignTicketSchema = z.object({
  assignedTo: z.string().nullable().optional(),
});

export const listTicketsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...TICKET_STATUSES, 'all', '']).optional(),
  priority: z.enum([...TICKET_PRIORITIES, 'all', '']).optional(),
  category: z.enum([...TICKET_CATEGORIES, 'all', '']).optional(),
  assignedTo: z.string().trim().max(100).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'priority', 'status']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(['customer', 'admin', 'all', '']).optional(),
  status: z.enum(['active', 'inactive', 'all', '']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});
