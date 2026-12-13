import { Organization } from '../models/Organization.js';
import { PlatformAuditLog } from '../models/PlatformAuditLog.js';
import { PlatformSettings } from '../models/PlatformSettings.js';

export const slugifyOrgName = (name = '') =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'organization';

export const getOrCreatePlatformSettings = async () => {
  let settings = await PlatformSettings.findById('default');
  if (!settings) {
    settings = await PlatformSettings.create({ _id: 'default' });
  }
  return settings;
};

export const getEffectiveOrgQuota = async (org) => {
  const settings = await getOrCreatePlatformSettings();
  const planDefaults = settings.plans?.[org?.plan] || settings.plans?.free || {
    rateLimitPerMin: 60,
    maxActiveKeys: 3,
  };

  return {
    rateLimitPerMin: org?.customRateLimitPerMin ?? planDefaults.rateLimitPerMin,
    maxActiveKeys: org?.customMaxApiKeys ?? planDefaults.maxActiveKeys,
  };
};

export const logPlatformAudit = async ({
  actorId,
  action,
  targetType,
  targetId = '',
  targetLabel = '',
  details,
}) => {
  try {
    await PlatformAuditLog.create({
      actor: actorId,
      action,
      targetType,
      targetId: String(targetId || ''),
      targetLabel,
      details,
    });
  } catch (err) {
    console.error('[PlatformAuditLog Error]', err.message);
  }
};

export const ensureDefaultOrganization = async () => {
  let org = await Organization.findOne({ slug: 'supportdesk-default' });
  if (!org) {
    org = await Organization.create({
      name: 'SupportDesk Default',
      slug: 'supportdesk-default',
      plan: 'pro',
      isActive: true,
    });
  }
  return org;
};
