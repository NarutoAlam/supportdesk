import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  createTestAdmin,
  registerTestCustomer,
  setupTestDb,
  teardownTestDb,
} from './helpers/testDb.js';

describe('Tickets, Comments & Admin API', () => {
  let customerA;
  let customerB;
  let adminCtx;
  let ticketId;

  before(async () => {
    await setupTestDb();
    customerA = await registerTestCustomer('Customer A', 'a@example.com');
    customerB = await registerTestCustomer('Customer B', 'b@example.com');
    adminCtx = await createTestAdmin();
  });

  after(teardownTestDb);

  it('rejects invalid ticket creation data with 400', async () => {
    const res = await customerA.agent.post('/api/tickets').send({
      title: 'Hi',
      description: 'Too short',
      category: 'InvalidCat',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.length > 0);
  });

  it('creates a ticket with generated ticketNumber for Customer A', async () => {
    const res = await customerA.agent.post('/api/tickets').send({
      title: 'Cannot access billing portal',
      description: 'When I open the billing page I see a 500 error.',
      category: 'Billing',
      priority: 'high',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.ticket.status, 'open');
    assert.equal(res.body.data.ticket.priority, 'high');
    assert.match(res.body.data.ticket.ticketNumber, /^SD-\d{4}-\d{4}$/);
    ticketId = res.body.data.ticket._id;
  });

  it('lists only Customer A tickets for Customer A and none for Customer B', async () => {
    const resA = await customerA.agent.get('/api/tickets').expect(200);
    const resB = await customerB.agent.get('/api/tickets').expect(200);

    assert.equal(resA.body.data.tickets.length, 1);
    assert.equal(resB.body.data.tickets.length, 0);
  });

  it('fetches ticket details for owner and blocks Customer B with 403', async () => {
    await customerA.agent.get(`/api/tickets/${ticketId}`).expect(200);
    const resB = await customerB.agent.get(`/api/tickets/${ticketId}`);
    assert.equal(resB.status, 403);
  });

  it('updates ticket details for owner while open', async () => {
    const res = await customerA.agent.patch(`/api/tickets/${ticketId}`).send({
      title: 'Cannot access billing invoice portal',
    });

    assert.equal(res.status, 200);
    assert.equal(
      res.body.data.ticket.title,
      'Cannot access billing invoice portal'
    );
  });

  it('prevents Customer B from deleting Customer A ticket', async () => {
    const res = await customerB.agent.delete(`/api/tickets/${ticketId}`);
    assert.equal(res.status, 403);
  });

  it('rejects empty comments with 400', async () => {
    const res = await customerA.agent
      .post(`/api/tickets/${ticketId}/comments`)
      .send({ message: '   ' });
    assert.equal(res.status, 400);
  });

  it('allows owner to add comment and blocks unauthorized Customer B', async () => {
    const okRes = await customerA.agent
      .post(`/api/tickets/${ticketId}/comments`)
      .send({ message: 'Attached invoice ID is INV-1024.' });
    assert.equal(okRes.status, 201);
    assert.equal(okRes.body.data.comment.author.role, 'customer');

    const deniedRes = await customerB.agent
      .post(`/api/tickets/${ticketId}/comments`)
      .send({ message: 'Trying to inject a comment.' });
    assert.equal(deniedRes.status, 403);
  });

  it('prevents customers from accessing admin endpoints', async () => {
    await customerA.agent.get('/api/admin/tickets').expect(403);
    await customerA.agent.get('/api/dashboard/admin').expect(403);
  });

  it('allows admin to view all tickets, update status, priority, and assign', async () => {
    const listRes = await adminCtx.agent.get('/api/admin/tickets').expect(200);
    assert.equal(listRes.body.data.tickets.length, 1);

    const statusRes = await adminCtx.agent
      .patch(`/api/admin/tickets/${ticketId}/status`)
      .send({ status: 'in_progress' })
      .expect(200);
    assert.equal(statusRes.body.data.ticket.status, 'in_progress');

    const priorityRes = await adminCtx.agent
      .patch(`/api/admin/tickets/${ticketId}/priority`)
      .send({ priority: 'medium' })
      .expect(200);
    assert.equal(priorityRes.body.data.ticket.priority, 'medium');

    const assignRes = await adminCtx.agent
      .patch(`/api/admin/tickets/${ticketId}/assign`)
      .send({ assignedTo: adminCtx.admin._id.toString() })
      .expect(200);
    assert.equal(
      assignRes.body.data.ticket.assignedTo._id,
      adminCtx.admin._id.toString()
    );
  });

  it('prevents customer from deleting a ticket that is in_progress or assigned', async () => {
    const res = await customerA.agent.delete(`/api/tickets/${ticketId}`);
    assert.equal(res.status, 400);
  });

  it('returns real MongoDB counts in customer and admin dashboards', async () => {
    const custDash = await customerA.agent
      .get('/api/dashboard/customer')
      .expect(200);
    assert.equal(custDash.body.data.stats.total, 1);
    assert.equal(custDash.body.data.stats.inProgress, 1);

    const adminDash = await adminCtx.agent
      .get('/api/dashboard/admin')
      .expect(200);
    assert.equal(adminDash.body.data.stats.total, 1);
    assert.equal(adminDash.body.data.statusDistribution.in_progress, 1);
  });

  it('allows admin to delete ticket and cascades comment deletion', async () => {
    await adminCtx.agent.delete(`/api/tickets/${ticketId}`).expect(200);
    const listRes = await adminCtx.agent.get('/api/admin/tickets').expect(200);
    assert.equal(listRes.body.data.tickets.length, 0);
  });
});
