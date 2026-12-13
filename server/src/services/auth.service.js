import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.middleware.js';

const SALT_ROUNDS = 12;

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

  // Public registration ALWAYS creates a customer account.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'customer',
    isActive: true,
  });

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

  const token = signAuthToken(user);
  return { user: user.toSafeObject(), token };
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
