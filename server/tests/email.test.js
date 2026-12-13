import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import { EmailSettings } from '../src/models/EmailSettings.js';
import { User } from '../src/models/User.js';
import {
  decryptSecret,
  encryptSecret,
  generateRawToken,
  hashToken,
} from '../src/utils/crypto.js';
import {
  createTestAdmin,
  registerTestCustomer,
  setupTestDb,
  teardownTestDb,
} from './helpers/testDb.js';

describe('Email Workflows & Admin SMTP Settings', () => {
  let customer;
  let adminCtx;

  before(async () => {
    await setupTestDb();
    customer = await registerTestCustomer('Email User', 'emailuser@example.com');
    adminCtx = await createTestAdmin();
  });

  after(teardownTestDb);

  it('encrypts and decrypts SMTP secrets with AES-256-GCM', () => {
    const raw = 'super-secret-smtp-api-key-123';
    const encrypted = encryptSecret(raw);
    assert.notEqual(encrypted, raw);
    assert.equal(encrypted.split(':').length, 3);
    assert.equal(decryptSecret(encrypted), raw);
  });

  it('blocks customers from reading or updating admin email settings', async () => {
    await customer.agent.get('/api/admin/settings/email').expect(403);
    await customer.agent
      .patch('/api/admin/settings/email')
      .send({ enabled: true })
      .expect(403);
    await customer.agent
      .post('/api/admin/settings/email/test')
      .send({ toEmail: 'x@example.com' })
      .expect(403);
  });

  it('saves SMTP settings with encrypted password and never exposes plaintext', async () => {
    const res = await adminCtx.agent
      .patch('/api/admin/settings/email')
      .send({
        enabled: true,
        smtpHost: 'smtp.resend.com',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: 'resend',
        smtpPassword: 're_test_secret_value',
        fromName: 'SupportDesk Team',
        fromEmail: 'support@example.com',
        appBaseUrl: 'http://localhost:5173',
        notifications: {
          emailVerification: true,
          ticketCreated: true,
          ticketReply: false,
          ticketStatusChanged: true,
        },
      })
      .expect(200);

    const safe = res.body.data.settings;
    assert.equal(safe.enabled, true);
    assert.equal(safe.smtpHost, 'smtp.resend.com');
    assert.equal(safe.hasPassword, true);
    assert.equal(safe.smtpPassword, undefined);
    assert.equal(safe.smtpPasswordEncrypted, undefined);
    assert.equal(safe.notifications.ticketReply, false);

    // Confirm encrypted at rest in MongoDB
    const stored = await EmailSettings.findById('default').select(
      '+smtpPasswordEncrypted'
    );
    assert.notEqual(stored.smtpPasswordEncrypted, 're_test_secret_value');
    assert.equal(
      decryptSecret(stored.smtpPasswordEncrypted),
      're_test_secret_value'
    );

    // Updating without smtpPassword preserves existing secret
    await adminCtx.agent
      .patch('/api/admin/settings/email')
      .send({
        enabled: false,
        smtpHost: 'smtp.resend.com',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: 'resend',
        fromName: 'SupportDesk',
        fromEmail: 'support@example.com',
        appBaseUrl: 'http://localhost:5173',
      })
      .expect(200);

    const afterKeep = await EmailSettings.findById('default').select(
      '+smtpPasswordEncrypted'
    );
    assert.equal(
      decryptSecret(afterKeep.smtpPasswordEncrypted),
      're_test_secret_value'
    );

    // clearPassword removes it
    const clearedRes = await adminCtx.agent
      .patch('/api/admin/settings/email')
      .send({
        enabled: false,
        smtpHost: '',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: '',
        clearPassword: true,
        fromName: 'SupportDesk',
        fromEmail: '',
        appBaseUrl: 'http://localhost:5173',
      })
      .expect(200);
    assert.equal(clearedRes.body.data.settings.hasPassword, false);
  });

  it('returns generic 200 on forgot-password for unknown email (no enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'doesnotexist@example.com' })
      .expect(200);
    assert.equal(res.body.success, true);
  });

  it('resets password with valid hashed token and rejects reuse or expired token', async () => {
    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'emailuser@example.com' })
      .expect(200);

    // Set a known raw token hash to verify reset end-to-end without SMTP server
    const rawToken = generateRawToken();
    await User.updateOne(
      { email: 'emailuser@example.com' },
      {
        passwordResetTokenHash: hashToken(rawToken),
        passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
      }
    );

    await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: rawToken,
        password: 'ResetPassword99',
        confirmPassword: 'ResetPassword99',
      })
      .expect(200);

    // New password works
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'emailuser@example.com', password: 'ResetPassword99' })
      .expect(200);

    // Reusing token fails
    await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: rawToken,
        password: 'AnotherPassword1',
        confirmPassword: 'AnotherPassword1',
      })
      .expect(400);

    // Expired token fails
    const expiredRaw = generateRawToken();
    await User.updateOne(
      { email: 'emailuser@example.com' },
      {
        passwordResetTokenHash: hashToken(expiredRaw),
        passwordResetExpires: new Date(Date.now() - 1000),
      }
    );
    await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: expiredRaw,
        password: 'ExpiredPassword1',
        confirmPassword: 'ExpiredPassword1',
      })
      .expect(400);
  });

  it('verifies email with valid hashed token and rejects invalid token', async () => {
    await request(app)
      .post('/api/auth/verify-email')
      .send({ token: 'invalid-token-123456' })
      .expect(400);

    const rawVerify = generateRawToken();
    await User.updateOne(
      { email: 'emailuser@example.com' },
      {
        emailVerified: false,
        emailVerificationTokenHash: hashToken(rawVerify),
        emailVerificationExpires: new Date(Date.now() + 60 * 60 * 1000),
      }
    );

    const okRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawVerify })
      .expect(200);
    assert.equal(okRes.body.data.user.emailVerified, true);
  });
});
