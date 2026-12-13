process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-automated-tests-only-123456';

import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../../src/app.js';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { Comment } from '../../src/models/Comment.js';
import { Counter } from '../../src/models/Counter.js';
import { EmailSettings } from '../../src/models/EmailSettings.js';
import { Ticket } from '../../src/models/Ticket.js';
import { User } from '../../src/models/User.js';

export const setupTestDb = async () => {
  if (!env.mongodbTestUri.includes('test')) {
    throw new Error('Refusing to run tests against a non-test database URI.');
  }
  await connectDB(env.mongodbTestUri);
  await clearTestDb();
};

export const clearTestDb = async () => {
  await Promise.all([
    ActivityLog.deleteMany({}),
    Comment.deleteMany({}),
    Ticket.deleteMany({}),
    Counter.deleteMany({}),
    EmailSettings.deleteMany({}),
    User.deleteMany({}),
  ]);
};

export const teardownTestDb = async () => {
  await clearTestDb();
  await disconnectDB();
};

export const createTestAdmin = async (
  email = 'admin.test@supportdesk.local',
  password = 'AdminPassword1!'
) => {
  const hashedPassword = await bcrypt.hash(password, 4);
  const admin = await User.create({
    name: 'Test Admin',
    email,
    password: hashedPassword,
    role: 'admin',
    isActive: true,
  });

  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return { admin, agent };
};

export const registerTestCustomer = async (
  name,
  email,
  password = 'CustomerPassword1!'
) => {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name, email, password, confirmPassword: password })
    .expect(201);
  return { user: res.body.data.user, agent };
};
