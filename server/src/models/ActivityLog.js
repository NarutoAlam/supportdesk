import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'updated',
        'status_changed',
        'priority_changed',
        'assigned',
        'unassigned',
        'comment_added',
      ],
    },
    details: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
  }
);

activityLogSchema.index({ ticket: 1, createdAt: 1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
