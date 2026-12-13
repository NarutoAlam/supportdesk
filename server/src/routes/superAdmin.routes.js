import { Router } from 'express';
import {
  emergencyRevokeApiKey,
  getDashboard,
  getPlatformSettings,
  listAllApiKeys,
  listAllUsers,
  listAuditLogs,
  listOrganizations,
  updateAnyUserStatus,
  updateOrganizationPlan,
  updateOrganizationStatus,
  updatePlatformSettings,
} from '../controllers/superAdmin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import {
  updateOrgPlanSchema,
  updateOrgStatusSchema,
  updatePlatformSettingsSchema,
} from '../validators/platform.validator.js';
import { updateUserStatusSchema } from '../validators/ticket.validator.js';

const router = Router();

router.use(authenticate, authorize('super_admin'));

router.get('/dashboard', getDashboard);
router.get('/organizations', listOrganizations);
router.patch(
  '/organizations/:id/status',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateOrgStatusSchema),
  updateOrganizationStatus
);
router.patch(
  '/organizations/:id/plan',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateOrgPlanSchema),
  updateOrganizationPlan
);
router.get('/users', listAllUsers);
router.patch(
  '/users/:id/status',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateUserStatusSchema),
  updateAnyUserStatus
);
router.get('/api-keys', listAllApiKeys);
router.delete(
  '/api-keys/:id',
  verifyCsrf,
  validateObjectId('id'),
  emergencyRevokeApiKey
);
router.get('/settings', getPlatformSettings);
router.patch(
  '/settings',
  verifyCsrf,
  validate(updatePlatformSettingsSchema),
  updatePlatformSettings
);
router.get('/audit-logs', listAuditLogs);

export default router;
