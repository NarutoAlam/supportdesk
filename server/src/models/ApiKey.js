import mongoose from 'mongoose';

export const API_KEY_SCOPES = [
  'tickets:read',
  'tickets:write',
  'comments:read',
  'comments:write',
];

const apiKeySchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'API key name is required'],
      trim: true,
      minlength: [2, 'Key name must be at least 2 characters'],
      maxlength: [80, 'Key name cannot exceed 80 characters'],
    },
    keyType: {
      type: String,
      enum: ['secret', 'publishable'],
      default: 'secret',
    },
    keyPrefix: {
      type: String,
      required: true,
      trim: true,
    },
    keyHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    scopes: {
      type: [String],
      default: ['tickets:read', 'tickets:write', 'comments:read', 'comments:write'],
    },
    status: {
      type: String,
      enum: ['active', 'revoked'],
      default: 'active',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    lastUsedIp: {
      type: String,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

apiKeySchema.index({ organization: 1, status: 1 });
apiKeySchema.index({ keyPrefix: 1 });

apiKeySchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    organization: this.organization,
    name: this.name,
    keyType: this.keyType,
    keyPrefix: this.keyPrefix,
    scopes: this.scopes,
    status: this.status,
    expiresAt: this.expiresAt,
    lastUsedAt: this.lastUsedAt,
    lastUsedIp: this.lastUsedIp,
    revokedAt: this.revokedAt,
    createdAt: this.createdAt,
  };
};

export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
