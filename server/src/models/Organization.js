import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      minlength: [2, 'Organization name must be at least 2 characters'],
      maxlength: [120, 'Organization name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Organization slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [80, 'Slug cannot exceed 80 characters'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    plan: {
      type: String,
      enum: ['free', 'pro'],
      default: 'free',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    allowedOrigins: {
      type: [String],
      default: [],
    },
    customRateLimitPerMin: {
      type: Number,
      default: null,
      min: 1,
      max: 10000,
    },
    customMaxApiKeys: {
      type: Number,
      default: null,
      min: 1,
      max: 200,
    },
  },
  {
    timestamps: true,
  }
);

organizationSchema.index({ isActive: 1, createdAt: -1 });
organizationSchema.index({ plan: 1 });

export const Organization = mongoose.model('Organization', organizationSchema);
