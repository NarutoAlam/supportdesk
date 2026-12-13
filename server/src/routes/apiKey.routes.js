import { Router } from 'express';
import {
  createApiKey,
  listApiKeys,
  listApiLogs,
  revokeApiKey,
  rotateApiKey,
} from '../controllers/apiKey.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import { createApiKeySchema } from '../validators/platform.validator.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/api-keys', listApiKeys);
router.post('/api-keys', verifyCsrf, validate(createApiKeySchema), createApiKey);
router.post(
  '/api-keys/:id/rotate',
  verifyCsrf,
  validateObjectId('id'),
  rotateApiKey
);
router.delete(
  '/api-keys/:id',
  verifyCsrf,
  validateObjectId('id'),
  revokeApiKey
);
router.get('/api-logs', listApiLogs);

export default router;
