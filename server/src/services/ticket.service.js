import mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog.js';
import { Comment } from '../models/Comment.js';
import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateTicketNumber } from '../utils/generateTicketNumber.js';
import { sendTicketCreatedEmail } from './email.service.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const logActivity = async (ticketId, actorId, action, details) => {
  try {
    await ActivityLog.create({
      ticket: ticketId,
      actor: actorId,
      action,
      details,
    });
  } catch (err) {
    console.error('Failed to record activity log:', err.message);
  }
};

export const populateTicketQuery = (query) =>
  query
    .populate('customer', 'name email role')
    .populate('assignedTo', 'name email role');

export const buildTicketFilter = (queryParams, scope = {}, currentUser = null) => {
  const filter = { ...scope };

  if (queryParams.status && queryParams.status !== 'all') {
    filter.status = queryParams.status;
  }

  if (queryParams.priority && queryParams.priority !== 'all') {
    filter.priority = queryParams.priority;
  }

  if (queryParams.category && queryParams.category !== 'all') {
    filter.category = queryParams.category;
  }

  if (queryParams.source && queryParams.source !== 'all') {
    filter.source = queryParams.source;
  }

  if (queryParams.assignedTo && queryParams.assignedTo !== 'all') {
    if (queryParams.assignedTo === 'unassigned') {
      filter.assignedTo = null;
    } else if (queryParams.assignedTo === 'me' && currentUser?._id) {
      filter.assignedTo = currentUser._id;
    } else if (mongoose.Types.ObjectId.isValid(queryParams.assignedTo)) {
      filter.assignedTo = queryParams.assignedTo;
    }
  }

  if (queryParams.search) {
    const safePattern = escapeRegex(queryParams.search.trim());
    filter.$or = [
      { title: { $regex: safePattern, $options: 'i' } },
      { ticketNumber: { $regex: safePattern, $options: 'i' } },
    ];
  }

  if (queryParams.dateFrom || queryParams.dateTo) {
    const createdAt = {};
    if (queryParams.dateFrom) {
      const fromDate = new Date(queryParams.dateFrom);
      if (!Number.isNaN(fromDate.getTime())) {
        fromDate.setHours(0, 0, 0, 0);
        createdAt.$gte = fromDate;
      }
    }
    if (queryParams.dateTo) {
      const toDate = new Date(queryParams.dateTo);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setHours(23, 59, 59, 999);
        createdAt.$lte = toDate;
      }
    }
    if (Object.keys(createdAt).length > 0) {
      filter.createdAt = createdAt;
    }
  }

  return filter;
};

export const assertTicketAccess = (ticket, user) => {
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (user.role === 'super_admin') {
    return;
  }

  if (user.role === 'admin') {
    if (
      user.organization &&
      ticket.organization &&
      ticket.organization.toString() !== user.organization.toString()
    ) {
      throw new ApiError(403, 'You do not have permission to access this ticket.');
    }
    return;
  }

  const customerId = ticket.customer?._id
    ? ticket.customer._id.toString()
    : ticket.customer
      ? ticket.customer.toString()
      : '';

  if (customerId !== user._id.toString()) {
    throw new ApiError(403, 'You do not have permission to access this ticket.');
  }
};

export const listTickets = async (queryParams, scope = {}, currentUser = null) => {
  const filter = buildTicketFilter(queryParams, scope, currentUser);
  const page = Number(queryParams.page) || 1;
  const limit = Number(queryParams.limit) || 10;
  const skip = (page - 1) * limit;

  const sortOrder = queryParams.sortOrder === 'asc' ? 1 : -1;
  const sortBy = queryParams.sortBy || 'createdAt';
  const sort = { [sortBy]: sortOrder };

  const [tickets, total] = await Promise.all([
    populateTicketQuery(Ticket.find(filter).sort(sort).skip(skip).limit(limit)),
    Ticket.countDocuments(filter),
  ]);

  return {
    tickets,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const createTicket = async (data, customerId) => {
  const ticketNumber = await generateTicketNumber();

  const ticket = await Ticket.create({
    ticketNumber,
    title: data.title,
    description: data.description,
    category: data.category,
    priority: data.priority || 'medium',
    status: 'open',
    customer: customerId,
    assignedTo: null,
  });

  await logActivity(
    ticket._id,
    customerId,
    'created',
    `Created ticket ${ticketNumber} (${ticket.priority} priority)`
  );

  const populated = await populateTicketQuery(Ticket.findById(ticket._id));
  try {
    await sendTicketCreatedEmail(populated, populated.customer);
  } catch (err) {
    console.error(`Failed to send ticket created email for ${populated.ticketNumber}:`, err.message);
  }
  return populated;
};

export const getTicketByIdForUser = async (ticketId, user) => {
  const ticket = await populateTicketQuery(Ticket.findById(ticketId));
  assertTicketAccess(ticket, user);
  return ticket;
};

export const getTicketActivityForUser = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId);
  assertTicketAccess(ticket, user);

  return ActivityLog.find({ ticket: ticket._id })
    .sort({ createdAt: -1 })
    .populate('actor', 'name role');
};

export const updateTicketForUser = async (ticketId, data, user) => {
  const ticket = await Ticket.findById(ticketId);
  assertTicketAccess(ticket, user);

  if (user.role !== 'admin' && ticket.status !== 'open') {
    throw new ApiError(
      400,
      'Only open tickets can be edited by customers. Please add a comment instead.'
    );
  }

  const changedFields = [];
  if (data.title !== undefined && data.title !== ticket.title) {
    ticket.title = data.title;
    changedFields.push('title');
  }
  if (data.description !== undefined && data.description !== ticket.description) {
    ticket.description = data.description;
    changedFields.push('description');
  }
  if (data.category !== undefined && data.category !== ticket.category) {
    ticket.category = data.category;
    changedFields.push('category');
  }
  if (data.priority !== undefined && data.priority !== ticket.priority) {
    ticket.priority = data.priority;
    changedFields.push('priority');
  }

  await ticket.save();

  if (changedFields.length > 0) {
    await logActivity(
      ticket._id,
      user._id,
      'updated',
      `Updated ${changedFields.join(', ')}`
    );
  }

  return populateTicketQuery(Ticket.findById(ticket._id));
};

export const deleteTicketForUser = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId);
  assertTicketAccess(ticket, user);

  if (user.role !== 'admin') {
    if (ticket.status !== 'open') {
      throw new ApiError(400, 'Only open tickets can be deleted.');
    }

    if (ticket.assignedTo) {
      throw new ApiError(
        400,
        'This ticket has already been assigned to support and cannot be deleted.'
      );
    }

    const existingComments = await Comment.find({ ticket: ticket._id }).populate(
      'author',
      'role'
    );
    const hasAdminActivity = existingComments.some(
      (comment) => comment.author?.role === 'admin'
    );

    if (hasAdminActivity) {
      throw new ApiError(
        400,
        'Tickets with administrator responses cannot be deleted.'
      );
    }
  }

  await Promise.all([
    Comment.deleteMany({ ticket: ticket._id }),
    ActivityLog.deleteMany({ ticket: ticket._id }),
    Ticket.deleteOne({ _id: ticket._id }),
  ]);

  return ticket;
};

export const assignTicket = async (ticketId, assignedToId, actorId) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  if (!assignedToId) {
    ticket.assignedTo = null;
    await ticket.save();
    await logActivity(ticket._id, actorId, 'unassigned', 'Unassigned ticket');
  } else {
    if (!mongoose.Types.ObjectId.isValid(assignedToId)) {
      throw new ApiError(400, 'Invalid administrator identifier.');
    }
    const adminUser = await User.findOne({
      _id: assignedToId,
      role: 'admin',
      isActive: true,
    });
    if (!adminUser) {
      throw new ApiError(404, 'Selected administrator account was not found.');
    }
    ticket.assignedTo = adminUser._id;
    await ticket.save();
    await logActivity(
      ticket._id,
      actorId,
      'assigned',
      `Assigned ticket to ${adminUser.name}`
    );
  }

  return populateTicketQuery(Ticket.findById(ticket._id));
};
