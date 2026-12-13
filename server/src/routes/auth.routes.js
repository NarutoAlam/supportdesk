import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getCsrfToken,
  getMe,
  login,
  logout,
  register,
  registerOrg,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';
import { registerOrgSchema } from '../validators/platform.validator.js';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post(
  '/register-org',
  authRateLimiter,
  verifyCsrf,
  validate(registerOrgSchema),
  registerOrg
);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/logout', verifyCsrf, logout);
router.post(
  '/forgot-password',
  authRateLimiter,
  verifyCsrf,
  validate(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password',
  authRateLimiter,
  verifyCsrf,
  validate(resetPasswordSchema),
  resetPassword
);
router.post(
  '/verify-email',
  verifyCsrf,
  validate(verifyEmailSchema),
  verifyEmail
);
router.post(
  '/resend-verification',
  authenticate,
  authRateLimiter,
  verifyCsrf,
  resendVerification
);
router.get('/me', authenticate, getMe);
router.patch(
  '/profile',
  authenticate,
  verifyCsrf,
  validate(updateProfileSchema),
  updateProfile
);
router.patch(
  '/password',
  authenticate,
  verifyCsrf,
  validate(changePasswordSchema),
  changePassword
);

export default router;
