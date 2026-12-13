import { Counter } from '../models/Counter.js';

export const generateTicketNumber = async () => {
  const year = new Date().getFullYear();
  const counterId = `ticket-${year}`;

  const counter = await Counter.findByIdAndUpdate(
    counterId,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const padded = String(counter.seq).padStart(4, '0');
  return `SD-${year}-${padded}`;
};
