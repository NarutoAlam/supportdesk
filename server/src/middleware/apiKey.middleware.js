import { ApiKey } from '../models/ApiKey.js';
import { ApiRequestLog } from '../models/ApiRequestLog.js';
import { Organization } from '../models/Organization.js';
import { getEffectiveOrgQuota } from '../services/platform.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashToken } from '../utils/crypto.js';

// Single-instance sliding window counter per API key (Redis recommended for multi-instance prod)
const windowHits = new Map();
const WINDOW_MS = 60 * 1000;

const checkKeyRateLimit = (keyId, limitPerMin) => {
  const now = Date.now();
  const bucket = windowHits.get(keyId) || { count: 0, resetAt: now + WINDOW_MS };

  if (now >= bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + WINDOW_MS;
  }

  bucket.count += 1;
  windowHits.set(keyId, bucket);

  return {
    allowed: bucket.count <= limitPerMin,
    limit: limitPerMin,
    remaining: Math.max(0, limitPerMin - bucket.count),
    resetSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
};

const extractRawApiKey = (req) => {
  const headerKey = req.get('x-api-key');
  if (headerKey) return headerKey.trim();

  const authHeader = req.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
};

export const authenticateApiKey = (requiredScope = null) =>
  asyncHandler(async (req, res, next) => {
    const startedAt = Date.now();
    const rawKey = extractRawApiKey(req);

    if (!rawKey) {
      throw new ApiError(
        401,
        'API key required. Provide it via Authorization: Bearer <key> or X-API-Key header.'
      );
    }

    const keyHash = hashToken(rawKey);
    const apiKey = await ApiKey.findOne({ keyHash }).select('+keyHash');

    if (!apiKey || apiKey.status !== 'active') {
      throw new ApiError(401, 'Invalid or revoked API key.');
    }

    if (apiKey.expiresAt && apiKey.expiresAt <= new Date()) {
      throw new ApiError(401, 'This API key has expired.');
    }

    const organization = await Organization.findById(apiKey.organization);
    if (!organization || !organization.isActive) {
      throw new ApiError(
        403,
        'Organization workspace is suspended or unavailable.'
      );
    }

    if (apiKey.keyType === 'publishable') {
      throw new ApiError(
        403,
        'Publishable keys cannot access the server-to-server REST API.'
      );
    }

    if (requiredScope && !apiKey.scopes.includes(requiredScope)) {
      throw new ApiError(
        403,
        `API key is missing required scope: "${requiredScope}".`
      );
    }

    const quota = await getEffectiveOrgQuota(organization);
    const rate = checkKeyRateLimit(apiKey._id.toString(), quota.rateLimitPerMin);

    res.setHeader('X-RateLimit-Limit', String(rate.limit));
    res.setHeader('X-RateLimit-Remaining', String(rate.remaining));
    res.setHeader('X-RateLimit-Reset', String(rate.resetSeconds));

    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.resetSeconds));
      throw new ApiError(
        429,
        `API rate limit exceeded (${rate.limit} requests/minute).`
      );
    }

    req.apiKey = apiKey;
    req.organization = organization;

    // Non-blocking audit logging & last-used tracking
    res.on('finish', () => {
      const latencyMs = Date.now() - startedAt;
      const ip = req.ip || req.socket?.remoteAddress || '';

      ApiRequestLog.create({
        organization: organization._id,
        apiKey: apiKey._id,
        keyPrefix: apiKey.keyPrefix,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        statusCode: res.statusCode,
        latencyMs,
        ip,
      }).catch((err) => console.error('[ApiRequestLog Error]', err.message));

      ApiKey.updateOne(
        { _id: apiKey._id },
        { lastUsedAt: new Date(), lastUsedIp: ip }
      ).catch((err) => console.error('[ApiKey lastUsed Error]', err.message));
    });

    next();
  });
