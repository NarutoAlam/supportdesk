import { Router } from 'express';
import {
  changePassword,
  getCsrfToken,
  getMe,
  login,
  logout,
  register,
  updateProfile,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/logout', verifyCsrf, logout);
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
