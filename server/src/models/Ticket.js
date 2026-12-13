import mongoose from 'mongoose';

export const TICKET_CATEGORIES = [
  'Technical Support',
  'Billing',
  'Account Issues',
  'General Inquiry',
  'Other',
];

export const TICKET_PRIORITIES = ['low', 'medium', 'high'];

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Ticket title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Ticket description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: TICKET_CATEGORIES,
        message: 'Invalid ticket category',
      },
    },
    priority: {
      type: String,
      enum: {
        values: TICKET_PRIORITIES,
        message: 'Priority must be low, medium, or high',
      },
      default: 'medium',
    },
    status: {
      type: String,
      enum: {
        values: TICKET_STATUSES,
        message: 'Status must be open, in_progress, resolved, or closed',
      },
      default: 'open',
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    source: {
      type: String,
      enum: ['portal', 'api', 'widget'],
      default: 'portal',
    },
    externalUserId: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    requesterName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    requesterEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 150,
      default: '',
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.index({ organization: 1, createdAt: -1 });
ticketSchema.index({ organization: 1, status: 1 });
ticketSchema.index({ organization: 1, source: 1 });
ticketSchema.index({ customer: 1, createdAt: -1 });
ticketSchema.index({ status: 1 });
ticketSchema.index({ priority: 1 });
ticketSchema.index({ createdAt: -1 });
ticketSchema.index({ assignedTo: 1 });

export const Ticket = mongoose.model('Ticket', ticketSchema);
