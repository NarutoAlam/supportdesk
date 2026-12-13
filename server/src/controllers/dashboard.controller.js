import { Comment } from '../models/Comment.js';
import { Ticket } from '../models/Ticket.js';
import { populateTicketQuery } from '../services/ticket.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getCustomerDashboard = asyncHandler(async (req, res) => {
  const customerFilter = { customer: req.user._id };

  const [total, open, inProgress, resolved, closed, recentTickets] =
    await Promise.all([
      Ticket.countDocuments(customerFilter),
      Ticket.countDocuments({ ...customerFilter, status: 'open' }),
      Ticket.countDocuments({ ...customerFilter, status: 'in_progress' }),
      Ticket.countDocuments({ ...customerFilter, status: 'resolved' }),
      Ticket.countDocuments({ ...customerFilter, status: 'closed' }),
      populateTicketQuery(
        Ticket.find(customerFilter).sort({ createdAt: -1 }).limit(5)
      ),
    ]);

  res.status(200).json({
    success: true,
    message: 'Customer dashboard loaded',
    data: {
      stats: { total, open, inProgress, resolved, closed },
      recentTickets,
    },
  });
});

export const getAdminDashboard = asyncHandler(async (req, res) => {
  const [
    total,
    open,
    inProgress,
    resolved,
    closed,
    highPriority,
    statusBreakdown,
    priorityBreakdown,
    recentTickets,
    latestActivity,
  ] = await Promise.all([
    Ticket.countDocuments(),
    Ticket.countDocuments({ status: 'open' }),
    Ticket.countDocuments({ status: 'in_progress' }),
    Ticket.countDocuments({ status: 'resolved' }),
    Ticket.countDocuments({ status: 'closed' }),
    Ticket.countDocuments({ priority: 'high' }),
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    populateTicketQuery(Ticket.find().sort({ createdAt: -1 }).limit(6)),
    Comment.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('author', 'name role')
      .populate('ticket', 'ticketNumber title status'),
  ]);

  const toMap = (items, keys) => {
    const map = {};
    for (const key of keys) map[key] = 0;
    for (const item of items) {
      if (item._id in map) map[item._id] = item.count;
    }
    return map;
  };

  res.status(200).json({
    success: true,
    message: 'Admin dashboard loaded',
    data: {
      stats: { total, open, inProgress, resolved, closed, highPriority },
      statusDistribution: toMap(statusBreakdown, [
        'open',
        'in_progress',
        'resolved',
        'closed',
      ]),
      priorityDistribution: toMap(priorityBreakdown, ['low', 'medium', 'high']),
      recentTickets,
      latestActivity,
    },
  });
});
