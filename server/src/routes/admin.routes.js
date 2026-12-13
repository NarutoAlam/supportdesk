import { Router } from 'express';
import {
  assign,
  exportTicketsCsv,
  listAdmins,
  listAllTickets,
  listUsers,
  updatePriority,
  updateStatus,
  updateUserStatus,
} from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import {
  assignTicketSchema,
  listTicketsQuerySchema,
  listUsersQuerySchema,
  updatePrioritySchema,
  updateStatusSchema,
  updateUserStatusSchema,
} from '../validators/ticket.validator.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/admins', listAdmins);
router.get('/users', validate(listUsersQuerySchema, 'query'), listUsers);
router.patch(
  '/users/:id/status',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateUserStatusSchema),
  updateUserStatus
);
router.get('/tickets/export', validate(listTicketsQuerySchema, 'query'), exportTicketsCsv);
router.get('/tickets', validate(listTicketsQuerySchema, 'query'), listAllTickets);
router.patch(
  '/tickets/:id/status',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateStatusSchema),
  updateStatus
);
router.patch(
  '/tickets/:id/priority',
  verifyCsrf,
  validateObjectId('id'),
  validate(updatePrioritySchema),
  updatePriority
);
router.patch(
  '/tickets/:id/assign',
  verifyCsrf,
  validateObjectId('id'),
  validate(assignTicketSchema),
  assign
);

export default router;
