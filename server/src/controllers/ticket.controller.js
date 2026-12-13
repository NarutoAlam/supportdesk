import {
  createTicket,
  deleteTicketForUser,
  getTicketActivityForUser,
  getTicketByIdForUser,
  listTickets,
  updateTicketForUser,
} from '../services/ticket.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const ticket = await createTicket(req.body, req.user._id);

  res.status(201).json({
    success: true,
    message: 'Ticket created successfully',
    data: { ticket },
  });
});

export const list = asyncHandler(async (req, res) => {
  const scope = req.user.role === 'admin' ? {} : { customer: req.user._id };
  const result = await listTickets(req.query, scope);

  res.status(200).json({
    success: true,
    message: 'Tickets retrieved successfully',
    data: result,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const ticket = await getTicketByIdForUser(req.params.id, req.user);

  res.status(200).json({
    success: true,
    message: 'Ticket retrieved successfully',
    data: { ticket },
  });
});

export const update = asyncHandler(async (req, res) => {
  const ticket = await updateTicketForUser(req.params.id, req.body, req.user);

  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully',
    data: { ticket },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteTicketForUser(req.params.id, req.user);

  res.status(200).json({
    success: true,
    message: 'Ticket deleted successfully',
    data: {},
  });
});

export const getActivity = asyncHandler(async (req, res) => {
  const activity = await getTicketActivityForUser(req.params.id, req.user);

  res.status(200).json({
    success: true,
    message: 'Ticket activity retrieved successfully',
    data: { activity },
  });
});
