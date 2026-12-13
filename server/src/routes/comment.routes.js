import { Router } from 'express';
import { addComment, listComments } from '../controllers/comment.controller.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import {
  validate,
  validateObjectId,
} from '../middleware/validate.middleware.js';
import { createCommentSchema } from '../validators/comment.validator.js';

const router = Router({ mergeParams: true });

router.get('/', validateObjectId('id'), listComments);
router.post(
  '/',
  verifyCsrf,
  validateObjectId('id'),
  validate(createCommentSchema),
  addComment
);

export default router;
