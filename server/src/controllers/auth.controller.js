import { issueCsrfToken } from '../middleware/csrf.middleware.js';
import {
  changeUserPassword,
  clearAuthCookie,
  loginUser,
  registerCustomer,
  registerOrganization,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  setAuthCookie,
  updateUserProfile,
  verifyEmailWithToken,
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

export const registerOrg = asyncHandler(async (req, res) => {
  const { user, organization, token } = await registerOrganization(req.body);
  setAuthCookie(res, token);
  const csrfToken = issueCsrfToken(req, res);

  res.status(201).json({
    success: true,
    message: 'Organization workspace created successfully',
    data: { user, organization, csrfToken },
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

export const forgotPassword = asyncHandler(async (req, res) => {
  await requestPasswordReset(req.body.email);
  res.status(200).json({
    success: true,
    message:
      'If an account exists with that email, a password reset link has been sent.',
    data: {},
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await resetPasswordWithToken(req.body.token, req.body.password);
  res.status(200).json({
    success: true,
    message: 'Password reset successfully. You can now sign in.',
    data: {},
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await verifyEmailWithToken(req.body.token);
  res.status(200).json({
    success: true,
    message: 'Email verified successfully.',
    data: { user },
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const result = await resendVerificationEmail(req.user._id);
  res.status(200).json({
    success: true,
    message: result.sent
      ? 'Verification email sent. Please check your inbox.'
      : `Verification token generated, but email could not be sent: ${result.reason}`,
    data: { emailSent: Boolean(result.sent) },
  });
});
