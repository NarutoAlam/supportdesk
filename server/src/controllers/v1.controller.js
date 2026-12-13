import { Comment } from '../models/Comment.js';
import { IdempotencyKey } from '../models/IdempotencyKey.js';
import { Ticket } from '../models/Ticket.js';
import { logActivity } from '../services/ticket.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateTicketNumber } from '../utils/generateTicketNumber.js';

export const createV1Ticket = asyncHandler(async (req, res) => {
  const idemKey = (req.get('idempotency-key') || '').trim().slice(0, 128);

  if (idemKey) {
    const existing = await IdempotencyKey.findOne({
      organization: req.organization._id,
      key: idemKey,
    });
    if (existing) {
      res.setHeader('X-Idempotent-Replay', 'true');
      return res.status(existing.responseStatus).json(existing.responseBody);
    }
  }

  const ticketNumber = await generateTicketNumber();
  const ticket = await Ticket.create({
    organization: req.organization._id,
    source: 'api',
    ticketNumber,
    title: req.body.title,
    description: req.body.description,
    category: req.body.category,
    priority: req.body.priority || 'medium',
    status: 'open',
    customer: null,
    requesterName: req.body.requesterName || '',
    requesterEmail: req.body.requesterEmail || '',
    externalUserId: req.body.externalUserId || '',
  });

  const payload = {
    success: true,
    message: 'Ticket created successfully via API',
    data: { ticket },
  };

  if (idemKey) {
    await IdempotencyKey.create({
      organization: req.organization._id,
      key: idemKey,
      responseStatus: 201,
      responseBody: payload,
    }).catch(() => {});
  }

  res.status(201).json(payload);
});

export const listV1Tickets = asyncHandler(async (req, res) => {
  const filter = { organization: req.organization._id };
  if (req.query.status && req.query.status !== 'all') {
    filter.status = String(req.query.status);
  }
  if (req.query.priority && req.query.priority !== 'all') {
    filter.priority = String(req.query.priority);
  }
  if (req.query.externalUserId) {
    filter.externalUserId = String(req.query.externalUserId).trim();
  }
  if (req.query.email) {
    filter.requesterEmail = String(req.query.email).trim().toLowerCase();
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Ticket.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: 'Tickets retrieved successfully',
    data: {
      tickets,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

export const getV1Ticket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    organization: req.organization._id,
  });
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  res.status(200).json({
    success: true,
    message: 'Ticket retrieved successfully',
    data: { ticket },
  });
});

export const updateV1Ticket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    organization: req.organization._id,
  });
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const fields = ['title', 'description', 'category', 'priority', 'status'];
  for (const field of fields) {
    if (req.body[field] !== undefined) ticket[field] = req.body[field];
  }
  await ticket.save();

  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully',
    data: { ticket },
  });
});

export const listV1Comments = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    organization: req.organization._id,
  });
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const comments = await Comment.find({ ticket: ticket._id })
    .sort({ createdAt: 1 })
    .populate('author', 'name role');

  res.status(200).json({
    success: true,
    message: 'Comments retrieved successfully',
    data: { comments },
  });
});

export const addV1Comment = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    organization: req.organization._id,
  });
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.apiKey.createdBy,
    message: req.body.message,
  });

  await Promise.all([
    Ticket.findByIdAndUpdate(ticket._id, { updatedAt: new Date() }),
    logActivity(ticket._id, req.apiKey.createdBy, 'comment_added', 'Reply added via API'),
  ]);

  res.status(201).json({
    success: true,
    message: 'Comment added successfully',
    data: { comment },
  });
});
