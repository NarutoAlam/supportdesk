import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import {
  clearTestDb,
  setupTestDb,
  teardownTestDb,
} from './helpers/testDb.js';

describe('Authentication API', () => {
  before(setupTestDb);
  after(teardownTestDb);

  it('registers a new customer account and sets HTTP-only auth cookie', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'admin', // Must be ignored!
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'alice@example.com');
    assert.equal(res.body.data.user.role, 'customer');
    assert.equal(res.body.data.user.password, undefined);

    const cookies = res.headers['set-cookie'] || [];
    assert.ok(cookies.some((c) => c.includes('supportdesk_token=') && c.includes('HttpOnly')));
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('logs in successfully with valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.email, 'alice@example.com');
  });

  it('rejects invalid password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword1',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('rejects unauthorized access to /api/auth/me with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('clears cookie on logout and blocks subsequent /api/auth/me', async () => {
    await clearTestDb();
    const agent = request.agent(app);
    await agent
      .post('/api/auth/register')
      .send({
        name: 'Bob User',
        email: 'bob@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);

    await agent.get('/api/auth/me').expect(200);
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/auth/me').expect(401);
  });
});
