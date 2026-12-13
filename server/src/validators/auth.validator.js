import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address')
      .max(150, 'Email cannot exceed 150 characters'),
    password: z
      .string({ error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters')
      .regex(
        /^(?=.*[A-Za-z])(?=.*\d).+$/,
        'Password must include at least one letter and one number'
      ),
    confirmPassword: z
      .string({ error: 'Please confirm your password' })
      .optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      path: ['confirmPassword'],
      message: 'Passwords do not match',
    }
  );

export const loginSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z
    .string({ error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ error: 'New password is required' })
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'New password cannot exceed 72 characters')
      .regex(
        /^(?=.*[A-Za-z])(?=.*\d).+$/,
        'New password must include at least one letter and one number'
      ),
    confirmNewPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirmNewPassword === undefined ||
      data.newPassword === data.confirmNewPassword,
    {
      path: ['confirmNewPassword'],
      message: 'New passwords do not match',
    }
  );

export const forgotPasswordSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ error: 'Reset token is required' })
      .trim()
      .min(10, 'Invalid reset token'),
    password: z
      .string({ error: 'New password is required' })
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

export const verifyEmailSchema = z.object({
  token: z
    .string({ error: 'Verification token is required' })
    .trim()
    .min(10, 'Invalid verification token'),
});
