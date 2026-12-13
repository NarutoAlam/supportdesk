import { Router } from 'express';
import {
  getAdminDashboard,
  getCustomerDashboard,
} from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/customer', authorize('customer'), getCustomerDashboard);
router.get('/admin', authorize('admin'), getAdminDashboard);

export default router;
