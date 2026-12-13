import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import {
  createTestAdmin,
  registerTestCustomer,
  setupTestDb,
  teardownTestDb,
} from './helpers/testDb.js';

describe('Extended Features, Filters, CSRF & Security', () => {
  let customerA;
  let customerB;
  let adminCtx;
  let openTicketId;
  let secondTicketId;

  before(async () => {
    await setupTestDb();
    customerA = await registerTestCustomer('Alice One', 'alice1@example.com');
    customerB = await registerTestCustomer('Bob Two', 'bob2@example.com');
    adminCtx = await createTestAdmin();

    const t1 = await customerA.agent
      .post('/api/tickets')
      .send({
        title: 'Billing export broken',
        description: 'CSV export returns a blank file in the billing tab.',
        category: 'Billing',
        priority: 'high',
      })
      .expect(201);
    openTicketId = t1.body.data.ticket._id;

    const t2 = await customerB.agent
      .post('/api/tickets')
      .send({
        title: 'Account login issue',
        description: 'Password reset page shows a warning message.',
        category: 'Account Issues',
        priority: 'low',
      })
      .expect(201);
    secondTicketId = t2.body.data.ticket._id;
  });

  after(teardownTestDb);

  it('rejects invalid MongoDB ObjectIds with 400', async () => {
    const res = await customerA.agent.get('/api/tickets/not-a-valid-id');
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('enforces CSRF protection when active', async () => {
    process.env.ENFORCE_CSRF_IN_TEST = 'true';
    try {
      const missingRes = await customerA.agent
        .post(`/api/tickets/${openTicketId}/comments`)
        .send({ message: 'Should be blocked without CSRF header' });
      assert.equal(missingRes.status, 403);

      const tokenRes = await customerA.agent
        .get('/api/auth/csrf-token')
        .expect(200);
      const token = tokenRes.body.data.csrfToken;

      const mismatchRes = await customerA.agent
        .post(`/api/tickets/${openTicketId}/comments`)
        .set('X-CSRF-Token', 'wrong-token-value')
        .send({ message: 'Should be blocked on mismatch' });
      assert.equal(mismatchRes.status, 403);

      const okRes = await customerA.agent
        .post(`/api/tickets/${openTicketId}/comments`)
        .set('X-CSRF-Token', token)
        .send({ message: 'Valid CSRF token reply' });
      assert.equal(okRes.status, 201);
    } finally {
      delete process.env.ENFORCE_CSRF_IN_TEST;
    }
  });

  it('blocks assigning a ticket to a non-admin customer account', async () => {
    const res = await adminCtx.agent
      .patch(`/api/admin/tickets/${openTicketId}/assign`)
      .send({ assignedTo: customerB.user.id });
    assert.equal(res.status, 404);
  });

  it('blocks customer from deleting an open ticket with an admin comment', async () => {
    await adminCtx.agent
      .post(`/api/tickets/${openTicketId}/comments`)
      .send({ message: 'We are looking into this now.' })
      .expect(201);

    const delRes = await customerA.agent.delete(`/api/tickets/${openTicketId}`);
    assert.equal(delRes.status, 400);
    assert.match(delRes.body.message, /administrator responses/i);
  });

  it('records ticket activity log and restricts unauthorized access', async () => {
    await adminCtx.agent
      .patch(`/api/admin/tickets/${secondTicketId}/assign`)
      .send({ assignedTo: adminCtx.admin._id.toString() })
      .expect(200);

    const actRes = await adminCtx.agent
      .get(`/api/tickets/${secondTicketId}/activity`)
      .expect(200);
    assert.ok(actRes.body.data.activity.length >= 2);
    assert.ok(
      actRes.body.data.activity.some((entry) => entry.action === 'assigned')
    );

    const deniedRes = await customerA.agent.get(
      `/api/tickets/${secondTicketId}/activity`
    );
    assert.equal(deniedRes.status, 403);
  });

  it('supports admin filtering by category, search, assignedTo, date range, and pagination', async () => {
    const catRes = await adminCtx.agent
      .get('/api/admin/tickets?category=Billing')
      .expect(200);
    assert.equal(catRes.body.data.tickets.length, 1);

    const searchRes = await adminCtx.agent
      .get('/api/admin/tickets?search=login')
      .expect(200);
    assert.equal(searchRes.body.data.tickets.length, 1);

    const assignedMeRes = await adminCtx.agent
      .get('/api/admin/tickets?assignedTo=me')
      .expect(200);
    assert.equal(assignedMeRes.body.data.tickets.length, 1);
    assert.equal(assignedMeRes.body.data.tickets[0]._id, secondTicketId);

    const unassignedRes = await adminCtx.agent
      .get('/api/admin/tickets?assignedTo=unassigned')
      .expect(200);
    assert.equal(unassignedRes.body.data.tickets.length, 1);
    assert.equal(unassignedRes.body.data.tickets[0]._id, openTicketId);

    const pageRes = await adminCtx.agent
      .get('/api/admin/tickets?page=1&limit=1')
      .expect(200);
    assert.equal(pageRes.body.data.tickets.length, 1);
    assert.equal(pageRes.body.data.pagination.total, 2);
    assert.equal(pageRes.body.data.pagination.totalPages, 2);
  });

  it('exports filtered tickets as CSV for admins and blocks customers', async () => {
    await customerA.agent.get('/api/admin/tickets/export').expect(403);

    const res = await adminCtx.agent
      .get('/api/admin/tickets/export?category=Billing')
      .expect(200);
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.ok(res.text.includes('Ticket Number'));
    assert.ok(res.text.includes('Billing export broken'));
  });

  it('updates profile name and changes password with validation', async () => {
    const profileRes = await customerA.agent
      .patch('/api/auth/profile')
      .send({ name: 'Alice Updated' })
      .expect(200);
    assert.equal(profileRes.body.data.user.name, 'Alice Updated');

    const badPw = await customerA.agent
      .patch('/api/auth/password')
      .send({
        currentPassword: 'WrongPassword1!',
        newPassword: 'NewPassword2!',
        confirmNewPassword: 'NewPassword2!',
      });
    assert.equal(badPw.status, 400);

    await customerA.agent
      .patch('/api/auth/password')
      .send({
        currentPassword: 'CustomerPassword1!',
        newPassword: 'NewPassword2!',
        confirmNewPassword: 'NewPassword2!',
      })
      .expect(200);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice1@example.com', password: 'NewPassword2!' })
      .expect(200);
  });

  it('lists users, prevents admin self-deactivation, and blocks inactive users', async () => {
    const usersRes = await adminCtx.agent.get('/api/admin/users').expect(200);
    assert.equal(usersRes.body.data.users.length, 3);

    const selfDeactivate = await adminCtx.agent
      .patch(`/api/admin/users/${adminCtx.admin._id}/status`)
      .send({ isActive: false });
    assert.equal(selfDeactivate.status, 400);

    await adminCtx.agent
      .patch(`/api/admin/users/${customerB.user.id}/status`)
      .send({ isActive: false })
      .expect(200);

    // Existing session is immediately rejected
    await customerB.agent.get('/api/auth/me').expect(401);

    // Login is also rejected
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob2@example.com', password: 'CustomerPassword1!' })
      .expect(401);
  });
});
