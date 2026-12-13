import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.middleware.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateRawToken, hashToken } from '../utils/crypto.js';
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.service.js';
import {
  ensureDefaultOrganization,
  getOrCreatePlatformSettings,
  slugifyOrgName,
} from './platform.service.js';

const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export const signAuthToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.cookieSameSite,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.cookieSameSite,
    path: '/',
  });
};

export const registerCustomer = async ({ name, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.', [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const rawVerifyToken = generateRawToken();
  const defaultOrg = await ensureDefaultOrganization();

  // Public registration ALWAYS creates a customer account.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'customer',
    organization: defaultOrg._id,
    isActive: true,
    emailVerified: false,
    emailVerificationTokenHash: hashToken(rawVerifyToken),
    emailVerificationExpires: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
  });

  // Non-blocking verification email (no-op if SMTP is disabled)
  try {
    await sendVerificationEmail(user, rawVerifyToken);
  } catch (err) {
    console.error(`Failed to send verification email to ${user.email}:`, err.message);
  }

  const token = signAuthToken(user);
  return { user: user.toSafeObject(), token };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.role !== 'super_admin' && user.organization) {
    const org = await Organization.findById(user.organization).select('isActive');
    if (org && !org.isActive) {
      throw new ApiError(
        403,
        'Your organization workspace has been suspended. Please contact platform support.'
      );
    }
  }

  const token = signAuthToken(user);
  return { user: user.toSafeObject(), token };
};

export const registerOrganization = async ({
  organizationName,
  name,
  email,
  password,
}) => {
  const settings = await getOrCreatePlatformSettings();
  if (!settings.allowOrgRegistration) {
    throw new ApiError(
      403,
      'Public organization registration is currently disabled by the platform administrator.'
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.', [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  const baseSlug = slugifyOrgName(organizationName);
  let slug = baseSlug;
  let suffix = 1;
  while (await Organization.exists({ slug })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  const organization = await Organization.create({
    name: organizationName.trim(),
    slug,
    plan: 'free',
    isActive: true,
  });

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const rawVerifyToken = generateRawToken();

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'admin',
    organization: organization._id,
    isActive: true,
    emailVerified: false,
    emailVerificationTokenHash: hashToken(rawVerifyToken),
    emailVerificationExpires: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
  });

  organization.owner = user._id;
  await organization.save();

  sendVerificationEmail(user, rawVerifyToken).catch((err) => {
    console.error('[Email Error] Org admin verification:', err.message);
  });

  const token = signAuthToken(user);
  return {
    user: user.toSafeObject(),
    organization: {
      id: organization._id,
      name: organization.name,
      slug: organization.slug,
      plan: organization.plan,
    },
    token,
  };
};

export const updateUserProfile = async (userId, { name }) => {
  const user = await User.findByIdAndUpdate(
    userId,
    { name: name.trim() },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }

  return user.toSafeObject();
};

export const changeUserPassword = async (
  userId,
  { currentPassword, newPassword }
) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  const sameAsOld = await bcrypt.compare(newPassword, user.password);
  if (sameAsOld) {
    throw new ApiError(
      400,
      'New password must be different from your current password.',
      [{ field: 'newPassword', message: 'Choose a different password' }]
    );
  }

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await user.save();
};

export const requestPasswordReset = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail, isActive: true });

  // Always succeed silently to prevent account enumeration
  if (!user) {
    return;
  }

  const rawToken = generateRawToken();
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();

  await sendPasswordResetEmail(user, rawToken);
};

export const resetPasswordWithToken = async (rawToken, newPassword) => {
  const tokenHash = hashToken(rawToken);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
    isActive: true,
  }).select('+passwordResetTokenHash +passwordResetExpires +password');

  if (!user) {
    throw new ApiError(400, 'Password reset link is invalid or has expired.');
  }

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  await user.save();
};

export const verifyEmailWithToken = async (rawToken) => {
  const tokenHash = hashToken(rawToken);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpires');

  if (!user) {
    throw new ApiError(400, 'Verification link is invalid or has expired.');
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpires = null;
  await user.save();

  return user.toSafeObject();
};

export const resendVerificationEmail = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }

  if (user.emailVerified) {
    throw new ApiError(400, 'Your email address is already verified.');
  }

  const rawToken = generateRawToken();
  user.emailVerificationTokenHash = hashToken(rawToken);
  user.emailVerificationExpires = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);
  await user.save();

  return sendVerificationEmail(user, rawToken);
};
