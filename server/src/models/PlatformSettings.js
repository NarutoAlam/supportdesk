import mongoose from 'mongoose';

const planQuotaSchema = new mongoose.Schema(
  {
    rateLimitPerMin: { type: Number, required: true, min: 1, max: 10000 },
    maxActiveKeys: { type: Number, required: true, min: 1, max: 200 },
  },
  { _id: false }
);

const platformSettingsSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: 'default',
    },
    allowOrgRegistration: {
      type: Boolean,
      default: true,
    },
    maintenanceBanner: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    plans: {
      free: {
        type: planQuotaSchema,
        default: () => ({ rateLimitPerMin: 60, maxActiveKeys: 3 }),
      },
      pro: {
        type: planQuotaSchema,
        default: () => ({ rateLimitPerMin: 300, maxActiveKeys: 15 }),
      },
    },
  },
  {
    timestamps: true,
  }
);

export const PlatformSettings = mongoose.model(
  'PlatformSettings',
  platformSettingsSchema
);
