import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const issueCsrfToken = (req, res) => {
  let token = req.cookies?.[CSRF_COOKIE_NAME];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
  }

  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: env.cookieSameSite,
    path: '/',
  });

  return token;
};

export const verifyCsrf = (req, res, next) => {
  if (
    SAFE_METHODS.has(req.method) ||
    (process.env.NODE_ENV === 'test' && process.env.ENFORCE_CSRF_IN_TEST !== 'true')
  ) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken) {
    return next(
      new ApiError(403, 'Invalid or missing CSRF token. Please refresh the page.')
    );
  }

  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);

  if (
    cookieBuf.length !== headerBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, headerBuf)
  ) {
    return next(
      new ApiError(403, 'CSRF token mismatch. Please refresh the page and try again.')
    );
  }

  return next();
};
