import crypto from 'node:crypto';
import { ApiKey } from '../models/ApiKey.js';
import { ApiRequestLog } from '../models/ApiRequestLog.js';
import { Organization } from '../models/Organization.js';
import {
  ensureDefaultOrganization,
  getEffectiveOrgQuota,
} from '../services/platform.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashToken } from '../utils/crypto.js';

const resolveUserOrg = async (user) => {
  if (user.organization) {
    const org = await Organization.findById(user.organization);
    if (org) return org;
  }
  return ensureDefaultOrganization();
};

const generateApiKeyMaterial = (keyType = 'secret') => {
  const prefixTag = keyType === 'publishable' ? 'sd_pk' : 'sd_live';
  const shortId = crypto.randomBytes(4).toString('hex');
  const secret = crypto.randomBytes(24).toString('base64url');
  const rawKey = `${prefixTag}_${shortId}_${secret}`;
  const keyPrefix = `${prefixTag}_${shortId}...`;
  return { rawKey, keyPrefix, keyHash: hashToken(rawKey) };
};

export const listApiKeys = asyncHandler(async (req, res) => {
  const org = await resolveUserOrg(req.user);
  const [keys, quota] = await Promise.all([
    ApiKey.find({ organization: org._id }).sort({ createdAt: -1 }),
    getEffectiveOrgQuota(org),
  ]);

  res.status(200).json({
    success: true,
    message: 'API keys retrieved successfully',
    data: {
      keys: keys.map((k) => k.toSafeObject()),
      quota,
      organization: {
        id: org._id,
        name: org.name,
        slug: org.slug,
        plan: org.plan,
      },
    },
  });
});

export const createApiKey = asyncHandler(async (req, res) => {
  const org = await resolveUserOrg(req.user);
  const quota = await getEffectiveOrgQuota(org);

  const activeCount = await ApiKey.countDocuments({
    organization: org._id,
    status: 'active',
  });

  if (activeCount >= quota.maxActiveKeys) {
    throw new ApiError(
      403,
      `Your ${org.plan} plan allows at most ${quota.maxActiveKeys} active API keys. Revoke an unused key or request a quota increase.`
    );
  }

  const { rawKey, keyPrefix, keyHash } = generateApiKeyMaterial(req.body.keyType);
  const expiresAt = req.body.expiresInDays
    ? new Date(Date.now() + req.body.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const created = await ApiKey.create({
    organization: org._id,
    name: req.body.name,
    keyType: req.body.keyType,
    keyPrefix,
    keyHash,
    scopes: req.body.keyType === 'publishable' ? ['tickets:write'] : req.body.scopes,
    status: 'active',
    expiresAt,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'API key created. Copy this secret now — it will not be shown again.',
    data: {
      apiKey: created.toSafeObject(),
      secretKey: rawKey,
    },
  });
});

export const revokeApiKey = asyncHandler(async (req, res) => {
  const org = await resolveUserOrg(req.user);
  const key = await ApiKey.findOne({
    _id: req.params.id,
    organization: org._id,
  });

  if (!key) {
    throw new ApiError(404, 'API key not found.');
  }

  if (key.status === 'revoked') {
    throw new ApiError(400, 'This API key is already revoked.');
  }

  key.status = 'revoked';
  key.revokedAt = new Date();
  await key.save();

  res.status(200).json({
    success: true,
    message: 'API key revoked successfully.',
    data: { apiKey: key.toSafeObject() },
  });
});

export const rotateApiKey = asyncHandler(async (req, res) => {
  const org = await resolveUserOrg(req.user);
  const oldKey = await ApiKey.findOne({
    _id: req.params.id,
    organization: org._id,
    status: 'active',
  });

  if (!oldKey) {
    throw new ApiError(404, 'Active API key not found.');
  }

  oldKey.status = 'revoked';
  oldKey.revokedAt = new Date();
  await oldKey.save();

  const { rawKey, keyPrefix, keyHash } = generateApiKeyMaterial(oldKey.keyType);
  const newKey = await ApiKey.create({
    organization: org._id,
    name: oldKey.name,
    keyType: oldKey.keyType,
    keyPrefix,
    keyHash,
    scopes: oldKey.scopes,
    status: 'active',
    expiresAt: oldKey.expiresAt,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'API key rotated. Copy the new secret now — it will not be shown again.',
    data: {
      apiKey: newKey.toSafeObject(),
      secretKey: rawKey,
    },
  });
});

export const listApiLogs = asyncHandler(async (req, res) => {
  const org = await resolveUserOrg(req.user);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { organization: org._id };
  if (req.query.method && req.query.method !== 'all') {
    filter.method = String(req.query.method).toUpperCase();
  }
  if (req.query.statusGroup === '2xx') {
    filter.statusCode = { $gte: 200, $lt: 300 };
  } else if (req.query.statusGroup === '4xx') {
    filter.statusCode = { $gte: 400, $lt: 500 };
  } else if (req.query.statusGroup === '5xx') {
    filter.statusCode = { $gte: 500 };
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [logs, total, todayCount, aggStats, activeKeys] = await Promise.all([
    ApiRequestLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ApiRequestLog.countDocuments(filter),
    ApiRequestLog.countDocuments({
      organization: org._id,
      createdAt: { $gte: startOfToday },
    }),
    ApiRequestLog.aggregate([
      { $match: { organization: org._id } },
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          avgLatencyMs: { $avg: '$latencyMs' },
          successCount: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$statusCode', 200] }, { $lt: ['$statusCode', 400] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    ApiKey.countDocuments({ organization: org._id, status: 'active' }),
  ]);

  const s = aggStats[0] || { totalRequests: 0, avgLatencyMs: 0, successCount: 0 };
  const successRate =
    s.totalRequests > 0 ? Math.round((s.successCount / s.totalRequests) * 100) : 100;

  res.status(200).json({
    success: true,
    message: 'API logs retrieved successfully',
    data: {
      stats: {
        requestsToday: todayCount,
        totalRequests: s.totalRequests,
        avgLatencyMs: Math.round(s.avgLatencyMs || 0),
        successRate,
        activeKeys,
      },
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});
