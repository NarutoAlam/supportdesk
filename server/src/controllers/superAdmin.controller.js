import { ApiKey } from '../models/ApiKey.js';
import { ApiRequestLog } from '../models/ApiRequestLog.js';
import { Organization } from '../models/Organization.js';
import { PlatformAuditLog } from '../models/PlatformAuditLog.js';
import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import {
  getOrCreatePlatformSettings,
  logPlatformAudit,
} from '../services/platform.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getDashboard = asyncHandler(async (req, res) => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalOrgs,
    activeOrgs,
    suspendedOrgs,
    totalUsers,
    totalTickets,
    apiTickets,
    activeApiKeys,
    requests24h,
    requests7d,
    recentOrgs,
    recentAudits,
  ] = await Promise.all([
    Organization.countDocuments(),
    Organization.countDocuments({ isActive: true }),
    Organization.countDocuments({ isActive: false }),
    User.countDocuments({ role: { $ne: 'super_admin' } }),
    Ticket.countDocuments(),
    Ticket.countDocuments({ source: 'api' }),
    ApiKey.countDocuments({ status: 'active' }),
    ApiRequestLog.countDocuments({ createdAt: { $gte: oneDayAgo } }),
    ApiRequestLog.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    Organization.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('owner', 'name email'),
    PlatformAuditLog.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('actor', 'name email'),
  ]);

  res.status(200).json({
    success: true,
    message: 'Platform dashboard loaded',
    data: {
      stats: {
        totalOrgs,
        activeOrgs,
        suspendedOrgs,
        totalUsers,
        totalTickets,
        apiTickets,
        portalTickets: totalTickets - apiTickets,
        activeApiKeys,
        requests24h,
        requests7d,
      },
      recentOrgs,
      recentAudits,
    },
  });
});

export const listOrganizations = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status === 'active') filter.isActive = true;
  else if (req.query.status === 'suspended') filter.isActive = false;

  if (req.query.plan === 'free' || req.query.plan === 'pro') {
    filter.plan = req.query.plan;
  }

  if (req.query.search) {
    const safe = escapeRegex(String(req.query.search).trim());
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { slug: { $regex: safe, $options: 'i' } },
    ];
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;

  const [orgs, total] = await Promise.all([
    Organization.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('owner', 'name email'),
    Organization.countDocuments(filter),
  ]);

  const orgIds = orgs.map((o) => o._id);
  const [userCounts, ticketCounts, keyCounts] = await Promise.all([
    User.aggregate([
      { $match: { organization: { $in: orgIds } } },
      { $group: { _id: '$organization', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: { organization: { $in: orgIds } } },
      { $group: { _id: '$organization', count: { $sum: 1 } } },
    ]),
    ApiKey.aggregate([
      { $match: { organization: { $in: orgIds }, status: 'active' } },
      { $group: { _id: '$organization', count: { $sum: 1 } } },
    ]),
  ]);

  const toMap = (arr) => new Map(arr.map((i) => [i._id.toString(), i.count]));
  const uMap = toMap(userCounts);
  const tMap = toMap(ticketCounts);
  const kMap = toMap(keyCounts);

  const enriched = orgs.map((o) => {
    const id = o._id.toString();
    return {
      id: o._id,
      name: o.name,
      slug: o.slug,
      plan: o.plan,
      isActive: o.isActive,
      owner: o.owner,
      customRateLimitPerMin: o.customRateLimitPerMin,
      customMaxApiKeys: o.customMaxApiKeys,
      userCount: uMap.get(id) || 0,
      ticketCount: tMap.get(id) || 0,
      activeKeyCount: kMap.get(id) || 0,
      createdAt: o.createdAt,
    };
  });

  res.status(200).json({
    success: true,
    message: 'Organizations retrieved',
    data: {
      organizations: enriched,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const updateOrganizationStatus = asyncHandler(async (req, res) => {
  const org = await Organization.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true }
  );
  if (!org) throw new ApiError(404, 'Organization not found.');

  await logPlatformAudit({
    actorId: req.user._id,
    action: org.isActive ? 'org_reactivated' : 'org_suspended',
    targetType: 'organization',
    targetId: org._id,
    targetLabel: org.name,
    details: org.isActive
      ? `Reactivated organization "${org.name}"`
      : `Suspended organization "${org.name}" (blocks dashboard logins & API keys)`,
  });

  res.status(200).json({
    success: true,
    message: org.isActive
      ? 'Organization reactivated.'
      : 'Organization suspended.',
    data: { organization: org },
  });
});

export const updateOrganizationPlan = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.params.id);
  if (!org) throw new ApiError(404, 'Organization not found.');

  const prevPlan = org.plan;
  org.plan = req.body.plan;
  if (req.body.customRateLimitPerMin !== undefined) {
    org.customRateLimitPerMin = req.body.customRateLimitPerMin;
  }
  if (req.body.customMaxApiKeys !== undefined) {
    org.customMaxApiKeys = req.body.customMaxApiKeys;
  }
  await org.save();

  await logPlatformAudit({
    actorId: req.user._id,
    action: prevPlan !== org.plan ? 'org_plan_updated' : 'org_quotas_updated',
    targetType: 'organization',
    targetId: org._id,
    targetLabel: org.name,
    details: `Updated "${org.name}" plan to ${org.plan} (rate override: ${org.customRateLimitPerMin ?? 'default'}, max keys override: ${org.customMaxApiKeys ?? 'default'})`,
  });

  res.status(200).json({
    success: true,
    message: 'Organization plan and quotas updated.',
    data: { organization: org },
  });
});

export const listAllUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role && req.query.role !== 'all') filter.role = req.query.role;
  if (req.query.status === 'active') filter.isActive = true;
  else if (req.query.status === 'inactive') filter.isActive = false;

  if (req.query.search) {
    const safe = escapeRegex(String(req.query.search).trim());
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { email: { $regex: safe, $options: 'i' } },
    ];
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role isActive organization createdAt')
      .populate('organization', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: 'Platform users retrieved',
    data: {
      users: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        organization: u.organization,
        createdAt: u.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const updateAnyUserStatus = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot deactivate your own super admin account.');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (user.role === 'super_admin') {
    throw new ApiError(403, 'Cannot modify another super admin account.');
  }

  user.isActive = req.body.isActive;
  await user.save();

  await logPlatformAudit({
    actorId: req.user._id,
    action: user.isActive ? 'user_activated' : 'user_deactivated',
    targetType: 'user',
    targetId: user._id,
    targetLabel: user.email,
    details: `${user.isActive ? 'Activated' : 'Deactivated'} user account ${user.email}`,
  });

  res.status(200).json({
    success: true,
    message: user.isActive ? 'User activated.' : 'User deactivated.',
    data: { user: user.toSafeObject() },
  });
});

export const listAllApiKeys = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status === 'active' || req.query.status === 'revoked') {
    filter.status = req.query.status;
  }

  const keys = await ApiKey.find(filter)
    .populate('organization', 'name slug plan isActive')
    .sort({ createdAt: -1 })
    .limit(100);

  res.status(200).json({
    success: true,
    message: 'API key metadata retrieved',
    data: { keys: keys.map((k) => k.toSafeObject()) },
  });
});

export const emergencyRevokeApiKey = asyncHandler(async (req, res) => {
  const key = await ApiKey.findById(req.params.id).populate('organization', 'name');
  if (!key) throw new ApiError(404, 'API key not found.');
  if (key.status === 'revoked') {
    throw new ApiError(400, 'API key is already revoked.');
  }

  key.status = 'revoked';
  key.revokedAt = new Date();
  await key.save();

  await logPlatformAudit({
    actorId: req.user._id,
    action: 'api_key_revoked',
    targetType: 'api_key',
    targetId: key._id,
    targetLabel: key.keyPrefix,
    details: `Emergency revoked API key ${key.keyPrefix} (${key.organization?.name || 'unknown org'})`,
  });

  res.status(200).json({
    success: true,
    message: 'API key revoked immediately.',
    data: { apiKey: key.toSafeObject() },
  });
});

export const getPlatformSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreatePlatformSettings();
  res.status(200).json({
    success: true,
    message: 'Platform settings retrieved',
    data: { settings },
  });
});

export const updatePlatformSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreatePlatformSettings();
  settings.allowOrgRegistration = req.body.allowOrgRegistration;
  settings.maintenanceBanner = req.body.maintenanceBanner;
  settings.plans = req.body.plans;
  await settings.save();

  await logPlatformAudit({
    actorId: req.user._id,
    action: 'platform_settings_updated',
    targetType: 'platform_settings',
    targetId: 'default',
    targetLabel: 'Global Settings',
    details: `Updated platform settings (open org registration: ${settings.allowOrgRegistration})`,
  });

  res.status(200).json({
    success: true,
    message: 'Platform settings saved.',
    data: { settings },
  });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.targetType && req.query.targetType !== 'all') {
    filter.targetType = req.query.targetType;
  }

  const [logs, total] = await Promise.all([
    PlatformAuditLog.find(filter)
      .populate('actor', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    PlatformAuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: 'Platform audit logs retrieved',
    data: {
      logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});
