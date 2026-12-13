import { Router } from 'express';
import {
  create,
  getActivity,
  getById,
  list,
  remove,
  update,
} from '../controllers/ticket.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import {
  createTicketSchema,
  listTicketsQuerySchema,
  updateTicketSchema,
} from '../validators/ticket.validator.js';
import commentRoutes from './comment.routes.js';

const router = Router();

router.use(authenticate);

router.post('/', verifyCsrf, authorize('customer'), validate(createTicketSchema), create);
router.get('/', validate(listTicketsQuerySchema, 'query'), list);
router.get('/:id', validateObjectId('id'), getById);
router.get('/:id/activity', validateObjectId('id'), getActivity);
router.patch(
  '/:id',
  verifyCsrf,
  validateObjectId('id'),
  validate(updateTicketSchema),
  update
);
router.delete('/:id', verifyCsrf, validateObjectId('id'), remove);

router.use('/:id/comments', commentRoutes);

export default router;
