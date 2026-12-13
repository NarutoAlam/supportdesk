import { Comment } from '../models/Comment.js';
import { Ticket } from '../models/Ticket.js';
import { assertTicketAccess, logActivity } from '../services/ticket.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listComments = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  assertTicketAccess(ticket, req.user);

  const comments = await Comment.find({ ticket: ticket._id })
    .sort({ createdAt: 1 })
    .populate('author', 'name email role');

  res.status(200).json({
    success: true,
    message: 'Comments retrieved successfully',
    data: { comments },
  });
});

export const addComment = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  assertTicketAccess(ticket, req.user);

  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    message: req.body.message,
  });

  await Promise.all([
    Ticket.findByIdAndUpdate(ticket._id, { updatedAt: new Date() }),
    logActivity(ticket._id, req.user._id, 'comment_added', 'Added a reply'),
  ]);

  const populated = await Comment.findById(comment._id).populate(
    'author',
    'name email role'
  );

  res.status(201).json({
    success: true,
    message: 'Comment added successfully',
    data: { comment: populated },
  });
});
