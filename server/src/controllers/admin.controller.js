import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import {
  getOrCreateEmailSettings,
  sendTestEmail,
  sendTicketStatusEmail,
} from '../services/email.service.js';
import {
  assignTicket,
  buildTicketFilter,
  listTickets,
  logActivity,
  populateTicketQuery,
} from '../services/ticket.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { encryptSecret } from '../utils/crypto.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const csvCell = (value) => {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const listAllTickets = asyncHandler(async (req, res) => {
  const scope = req.user.organization ? { organization: req.user.organization } : {};
  const result = await listTickets(req.query, scope, req.user);

  res.status(200).json({
    success: true,
    message: 'All tickets retrieved successfully',
    data: result,
  });
});

export const exportTicketsCsv = asyncHandler(async (req, res) => {
  const filter = buildTicketFilter(req.query, {}, req.user);
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
  const sortBy = req.query.sortBy || 'createdAt';

  const tickets = await populateTicketQuery(
    Ticket.find(filter).sort({ [sortBy]: sortOrder }).limit(5000)
  );

  const headers = [
    'Ticket Number',
    'Title',
    'Category',
    'Priority',
    'Status',
    'Customer Name',
    'Customer Email',
    'Assigned To',
    'Created At',
    'Updated At',
  ];

  const rows = tickets.map((t) =>
    [
      t.ticketNumber,
      t.title,
      t.category,
      t.priority,
      t.status,
      t.customer?.name || '',
      t.customer?.email || '',
      t.assignedTo?.name || 'Unassigned',
      t.createdAt ? new Date(t.createdAt).toISOString() : '',
      t.updatedAt ? new Date(t.updatedAt).toISOString() : '',
    ]
      .map(csvCell)
      .join(',')
  );

  const csvContent = [headers.map(csvCell).join(','), ...rows].join('\r\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="supportdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.status(200).send(csvContent);
});

export const listAdmins = asyncHandler(async (req, res) => {
  const admins = await User.find({ role: 'admin', isActive: true })
    .select('name email role')
    .sort({ name: 1 });

  res.status(200).json({
    success: true,
    message: 'Administrators retrieved successfully',
    data: { admins },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role && req.query.role !== 'all') {
    filter.role = req.query.role;
  }
  if (req.query.status === 'active') {
    filter.isActive = true;
  } else if (req.query.status === 'inactive') {
    filter.isActive = false;
  }
  if (req.query.search) {
    const safePattern = escapeRegex(req.query.search.trim());
    filter.$or = [
      { name: { $regex: safePattern, $options: 'i' } },
      { email: { $regex: safePattern, $options: 'i' } },
    ];
  }

  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role isActive createdAt updatedAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const [customerCounts, assignedCounts] = await Promise.all([
    Ticket.aggregate([
      { $match: { customer: { $in: userIds } } },
      { $group: { _id: '$customer', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: { assignedTo: { $in: userIds } } },
      { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
    ]),
  ]);

  const custMap = new Map(customerCounts.map((c) => [c._id.toString(), c.count]));
  const assignMap = new Map(assignedCounts.map((c) => [c._id.toString(), c.count]));

  const enrichedUsers = users.map((u) => {
    const idStr = u._id.toString();
    return {
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      ticketCount:
        u.role === 'admin' ? assignMap.get(idStr) || 0 : custMap.get(idStr) || 0,
    };
  });

  res.status(200).json({
    success: true,
    message: 'Users retrieved successfully',
    data: {
      users: enrichedUsers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString() && !req.body.isActive) {
    throw new ApiError(400, 'You cannot deactivate your own administrator account.');
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  res.status(200).json({
    success: true,
    message: user.isActive
      ? 'User account activated successfully'
      : 'User account deactivated successfully',
    data: { user: user.toSafeObject() },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const existing = await Ticket.findById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const prevStatus = existing.status;
  existing.status = req.body.status;
  await existing.save();

  if (prevStatus !== req.body.status) {
    await logActivity(
      existing._id,
      req.user._id,
      'status_changed',
      `Changed status from ${prevStatus} to ${req.body.status}`
    );
  }

  const ticket = await populateTicketQuery(Ticket.findById(existing._id));

  if (prevStatus !== req.body.status) {
    try {
      await sendTicketStatusEmail(ticket, ticket.customer, prevStatus);
    } catch (err) {
      console.error(`Failed to send ticket status email for ticket ${ticket._id}:`, err.message);
    }
  }

  res.status(200).json({
    success: true,
    message: 'Ticket status updated successfully',
    data: { ticket },
  });
});

export const updatePriority = asyncHandler(async (req, res) => {
  const existing = await Ticket.findById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Ticket not found.');
  }

  const prevPriority = existing.priority;
  existing.priority = req.body.priority;
  await existing.save();

  if (prevPriority !== req.body.priority) {
    await logActivity(
      existing._id,
      req.user._id,
      'priority_changed',
      `Changed priority from ${prevPriority} to ${req.body.priority}`
    );
  }

  const ticket = await populateTicketQuery(Ticket.findById(existing._id));

  res.status(200).json({
    success: true,
    message: 'Ticket priority updated successfully',
    data: { ticket },
  });
});

export const assign = asyncHandler(async (req, res) => {
  const ticket = await assignTicket(
    req.params.id,
    req.body.assignedTo ?? null,
    req.user._id
  );

  res.status(200).json({
    success: true,
    message: ticket.assignedTo
      ? 'Ticket assigned successfully'
      : 'Ticket unassigned successfully',
    data: { ticket },
  });
});

export const getEmailSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateEmailSettings({ includeSecret: true });

  res.status(200).json({
    success: true,
    message: 'Email settings retrieved successfully',
    data: { settings: settings.toSafeObject() },
  });
});

export const updateEmailSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateEmailSettings({ includeSecret: true });

  settings.enabled = req.body.enabled;
  settings.smtpHost = req.body.smtpHost;
  settings.smtpPort = req.body.smtpPort;
  settings.smtpSecure = req.body.smtpSecure;
  settings.smtpUser = req.body.smtpUser;
  settings.fromName = req.body.fromName;
  settings.fromEmail = req.body.fromEmail;
  settings.appBaseUrl = req.body.appBaseUrl;

  if (req.body.clearPassword) {
    settings.smtpPasswordEncrypted = '';
  } else if (typeof req.body.smtpPassword === 'string' && req.body.smtpPassword.length > 0) {
    settings.smtpPasswordEncrypted = encryptSecret(req.body.smtpPassword);
  }

  if (req.body.notifications) {
    settings.notifications = {
      emailVerification: req.body.notifications.emailVerification,
      ticketCreated: req.body.notifications.ticketCreated,
      ticketReply: req.body.notifications.ticketReply,
      ticketStatusChanged: req.body.notifications.ticketStatusChanged,
    };
  }

  await settings.save();

  res.status(200).json({
    success: true,
    message: 'Email & SMTP settings saved successfully',
    data: { settings: settings.toSafeObject() },
  });
});

export const testEmailSettings = asyncHandler(async (req, res) => {
  const result = await sendTestEmail(req.body.toEmail);
  if (!result.sent) {
    throw new ApiError(400, result.reason || 'Failed to send test email.');
  }

  res.status(200).json({
    success: true,
    message: `Test email sent successfully to ${req.body.toEmail}.`,
    data: { messageId: result.messageId },
  });
});
