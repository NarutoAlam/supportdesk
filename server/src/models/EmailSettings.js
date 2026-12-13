import mongoose from 'mongoose';

const emailSettingsSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: 'default',
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    smtpHost: {
      type: String,
      trim: true,
      default: '',
    },
    smtpPort: {
      type: Number,
      default: 587,
    },
    smtpSecure: {
      type: Boolean,
      default: false,
    },
    smtpUser: {
      type: String,
      trim: true,
      default: '',
    },
    smtpPasswordEncrypted: {
      type: String,
      select: false,
      default: '',
    },
    fromName: {
      type: String,
      trim: true,
      default: 'SupportDesk',
    },
    fromEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    appBaseUrl: {
      type: String,
      trim: true,
      default: 'http://localhost:5173',
    },
    notifications: {
      emailVerification: { type: Boolean, default: true },
      ticketCreated: { type: Boolean, default: true },
      ticketReply: { type: Boolean, default: true },
      ticketStatusChanged: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

emailSettingsSchema.methods.toSafeObject = function toSafeObject() {
  return {
    enabled: this.enabled,
    smtpHost: this.smtpHost,
    smtpPort: this.smtpPort,
    smtpSecure: this.smtpSecure,
    smtpUser: this.smtpUser,
    hasPassword: Boolean(this.smtpPasswordEncrypted),
    fromName: this.fromName,
    fromEmail: this.fromEmail,
    appBaseUrl: this.appBaseUrl,
    notifications: {
      emailVerification: this.notifications?.emailVerification ?? true,
      ticketCreated: this.notifications?.ticketCreated ?? true,
      ticketReply: this.notifications?.ticketReply ?? true,
      ticketStatusChanged: this.notifications?.ticketStatusChanged ?? true,
    },
    updatedAt: this.updatedAt,
  };
};

export const EmailSettings = mongoose.model('EmailSettings', emailSettingsSchema);
