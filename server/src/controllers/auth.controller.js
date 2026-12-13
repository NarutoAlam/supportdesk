import { issueCsrfToken } from '../middleware/csrf.middleware.js';
import {
  changeUserPassword,
  clearAuthCookie,
  loginUser,
  registerCustomer,
  setAuthCookie,
  updateUserProfile,
} from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getCsrfToken = asyncHandler(async (req, res) => {
  const csrfToken = issueCsrfToken(req, res);
  res.status(200).json({
    success: true,
    message: 'CSRF token issued',
    data: { csrfToken },
  });
});

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerCustomer(req.body);
  setAuthCookie(res, token);
  const csrfToken = issueCsrfToken(req, res);

  res.status(201).json({
    success: true,
    message: 'Account registered successfully',
    data: { user, csrfToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);
  setAuthCookie(res, token);
  const csrfToken = issueCsrfToken(req, res);

  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    data: { user, csrfToken },
  });
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: {},
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved',
    data: { user: req.user.toSafeObject() },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await changeUserPassword(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
    data: {},
  });
});
