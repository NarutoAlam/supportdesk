import mongoose from 'mongoose';

const platformAuditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'org_suspended',
        'org_reactivated',
        'org_plan_updated',
        'org_quotas_updated',
        'user_activated',
        'user_deactivated',
        'api_key_revoked',
        'platform_settings_updated',
      ],
    },
    targetType: {
      type: String,
      required: true,
      enum: ['organization', 'user', 'api_key', 'platform_settings'],
    },
    targetId: {
      type: String,
      default: '',
    },
    targetLabel: {
      type: String,
      default: '',
      maxlength: 200,
    },
    details: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
  },
  {
    timestamps: true,
  }
);

platformAuditLogSchema.index({ createdAt: -1 });
platformAuditLogSchema.index({ targetType: 1, createdAt: -1 });

export const PlatformAuditLog = mongoose.model(
  'PlatformAuditLog',
  platformAuditLogSchema
);
