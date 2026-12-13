import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import { ApiKey } from '../src/models/ApiKey.js';
import {
  createTestSuperAdmin,
  setupTestDb,
  teardownTestDb,
} from './helpers/testDb.js';

describe('Multi-Tenant Organizations, API Keys, /api/v1 & Super Admin', () => {
  let superCtx;
  let orgAAgent;
  let orgBAgent;
  let orgAId;
  let orgBId;
  let orgAKey;
  let orgAKeyId;
  let orgBKey;
  let orgATicketId;

  before(async () => {
    await setupTestDb();
    superCtx = await createTestSuperAdmin();
  });

  after(teardownTestDb);

  it('registers two separate organizations with isolated admin accounts', async () => {
    orgAAgent = request.agent(app);
    const resA = await orgAAgent
      .post('/api/auth/register-org')
      .send({
        organizationName: 'Acme Corp',
        name: 'Acme Admin',
        email: 'admin@acme.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);
    orgAId = resA.body.data.organization.id;
    assert.equal(resA.body.data.user.role, 'admin');

    orgBAgent = request.agent(app);
    const resB = await orgBAgent
      .post('/api/auth/register-org')
      .send({
        organizationName: 'Beta Labs',
        name: 'Beta Admin',
        email: 'admin@beta.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);
    orgBId = resB.body.data.organization.id;
    assert.notEqual(orgAId, orgBId);
  });

  it('blocks org admins from accessing /api/super-admin/* endpoints', async () => {
    await orgAAgent.get('/api/super-admin/dashboard').expect(403);
    await orgAAgent.get('/api/super-admin/organizations').expect(403);
    await orgAAgent.get('/api/super-admin/settings').expect(403);
  });

  it('creates hashed API keys and never stores or re-exposes plaintext', async () => {
    const resA = await orgAAgent
      .post('/api/admin/api-keys')
      .send({
        name: 'Acme Production Key',
        keyType: 'secret',
        scopes: ['tickets:read', 'tickets:write', 'comments:read', 'comments:write'],
      })
      .expect(201);

    orgAKey = resA.body.data.secretKey;
    orgAKeyId = resA.body.data.apiKey.id;
    assert.ok(orgAKey.startsWith('sd_live_'));

    const stored = await ApiKey.findById(orgAKeyId).select('+keyHash');
    assert.notEqual(stored.keyHash, orgAKey);

    const listRes = await orgAAgent.get('/api/admin/api-keys').expect(200);
    assert.equal(listRes.body.data.keys[0].keyHash, undefined);
    assert.equal(listRes.body.data.keys[0].secretKey, undefined);

    const resB = await orgBAgent
      .post('/api/admin/api-keys')
      .send({
        name: 'Beta ReadOnly Key',
        keyType: 'secret',
        scopes: ['tickets:read'],
      })
      .expect(201);
    orgBKey = resB.body.data.secretKey;
  });

  it('supports /api/v1 ticket creation with idempotency and strict tenant isolation', async () => {
    // Missing key -> 401
    await request(app).get('/api/v1/tickets').expect(401);

    // Org B read-only key cannot write -> 403
    await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgBKey}`)
      .send({
        title: 'Blocked write attempt',
        description: 'Should fail because key only has tickets:read.',
        category: 'Billing',
      })
      .expect(403);

    // Org A creates ticket with Idempotency-Key
    const first = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgAKey}`)
      .set('Idempotency-Key', 'idem-acme-001')
      .send({
        title: 'API created checkout bug',
        description: 'Checkout modal freezes on mobile Safari.',
        category: 'Technical Support',
        priority: 'high',
        requesterName: 'Jane External',
        requesterEmail: 'jane@external.test',
        externalUserId: 'ext_42',
      })
      .expect(201);
    orgATicketId = first.body.data.ticket._id;
    assert.equal(first.body.data.ticket.source, 'api');
    assert.ok(first.headers['x-ratelimit-limit']);

    // Replay returns same ticket without creating duplicate
    const replay = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgAKey}`)
      .set('Idempotency-Key', 'idem-acme-001')
      .send({
        title: 'API created checkout bug',
        description: 'Checkout modal freezes on mobile Safari.',
        category: 'Technical Support',
        priority: 'high',
      })
      .expect(201);
    assert.equal(replay.headers['x-idempotent-replay'], 'true');
    assert.equal(replay.body.data.ticket._id, orgATicketId);

    // Org B cannot read Org A ticket -> 404
    await request(app)
      .get(`/api/v1/tickets/${orgATicketId}`)
      .set('Authorization', `Bearer ${orgBKey}`)
      .expect(404);

    // Org A adds a comment via API
    await request(app)
      .post(`/api/v1/tickets/${orgATicketId}/comments`)
      .set('Authorization', `Bearer ${orgAKey}`)
      .send({ message: 'Customer attached screenshot via mobile app.' })
      .expect(201);

    // Org A admin dashboard ticket list sees only Org A tickets
    const adminListB = await orgBAgent.get('/api/admin/tickets').expect(200);
    assert.equal(adminListB.body.data.tickets.length, 0);
  });

  it('allows super admin to suspend an org, blocking logins and API keys, and logs audit events', async () => {
    await superCtx.agent
      .patch(`/api/super-admin/organizations/${orgAId}/status`)
      .send({ isActive: false })
      .expect(200);

    // Org A API key immediately rejected
    await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgAKey}`)
      .expect(403);

    // Org A dashboard login & existing session rejected
    await orgAAgent.get('/api/auth/me').expect(403);
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@acme.test', password: 'Password123' })
      .expect(403);

    // Reactivate restores access
    await superCtx.agent
      .patch(`/api/super-admin/organizations/${orgAId}/status`)
      .send({ isActive: true })
      .expect(200);

    await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgAKey}`)
      .expect(200);

    // Super admin emergency revoke
    await superCtx.agent
      .delete(`/api/super-admin/api-keys/${orgAKeyId}`)
      .expect(200);

    await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgAKey}`)
      .expect(401);

    // Audit log recorded all sensitive actions
    const auditRes = await superCtx.agent
      .get('/api/super-admin/audit-logs')
      .expect(200);
    assert.ok(auditRes.body.data.logs.length >= 3);
  });

  it('respects global platform setting to disable public org registration', async () => {
    await superCtx.agent
      .patch('/api/super-admin/settings')
      .send({
        allowOrgRegistration: false,
        maintenanceBanner: 'Maintenance soon',
        plans: {
          free: { rateLimitPerMin: 60, maxActiveKeys: 3 },
          pro: { rateLimitPerMin: 300, maxActiveKeys: 15 },
        },
      })
      .expect(200);

    await request(app)
      .post('/api/auth/register-org')
      .send({
        organizationName: 'Blocked Org',
        name: 'Blocked User',
        email: 'blocked@org.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(403);
  });
});
