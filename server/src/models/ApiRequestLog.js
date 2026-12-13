import mongoose from 'mongoose';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const apiRequestLogSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    apiKey: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ApiKey',
      default: null,
    },
    keyPrefix: {
      type: String,
      default: '',
    },
    method: {
      type: String,
      required: true,
    },
    path: {
      type: String,
      required: true,
    },
    statusCode: {
      type: Number,
      required: true,
    },
    latencyMs: {
      type: Number,
      required: true,
    },
    ip: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

apiRequestLogSchema.index({ organization: 1, createdAt: -1 });
apiRequestLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });

export const ApiRequestLog = mongoose.model('ApiRequestLog', apiRequestLogSchema);
