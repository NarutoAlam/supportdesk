import mongoose from 'mongoose';

const ONE_DAY_SECONDS = 24 * 60 * 60;

const idempotencyKeySchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    key: {
      type: String,
      required: true,
      maxlength: 128,
    },
    responseStatus: {
      type: Number,
      required: true,
    },
    responseBody: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

idempotencyKeySchema.index({ organization: 1, key: 1 }, { unique: true });
idempotencyKeySchema.index({ createdAt: 1 }, { expireAfterSeconds: ONE_DAY_SECONDS });

export const IdempotencyKey = mongoose.model(
  'IdempotencyKey',
  idempotencyKeySchema
);
