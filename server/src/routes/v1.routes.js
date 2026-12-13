import { Router } from 'express';
import {
  addV1Comment,
  createV1Ticket,
  getV1Ticket,
  listV1Comments,
  listV1Tickets,
  updateV1Ticket,
} from '../controllers/v1.controller.js';
import { authenticateApiKey } from '../middleware/apiKey.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import { createCommentSchema } from '../validators/comment.validator.js';
import {
  v1CreateTicketSchema,
  v1UpdateTicketSchema,
} from '../validators/platform.validator.js';

const router = Router();

router.post(
  '/tickets',
  authenticateApiKey('tickets:write'),
  validate(v1CreateTicketSchema),
  createV1Ticket
);
router.get('/tickets', authenticateApiKey('tickets:read'), listV1Tickets);
router.get(
  '/tickets/:id',
  authenticateApiKey('tickets:read'),
  validateObjectId('id'),
  getV1Ticket
);
router.patch(
  '/tickets/:id',
  authenticateApiKey('tickets:write'),
  validateObjectId('id'),
  validate(v1UpdateTicketSchema),
  updateV1Ticket
);
router.get(
  '/tickets/:id/comments',
  authenticateApiKey('comments:read'),
  validateObjectId('id'),
  listV1Comments
);
router.post(
  '/tickets/:id/comments',
  authenticateApiKey('comments:write'),
  validateObjectId('id'),
  validate(createCommentSchema),
  addV1Comment
);

export default router;
