import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const requiredVars = isTest ? ['JWT_SECRET'] : ['MONGODB_URI', 'JWT_SECRET'];

for (const key of requiredVars) {
  if (!process.env[key]) {
    if (isTest && key === 'JWT_SECRET') {
      continue;
    }
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

if (isProduction && (process.env.JWT_SECRET || '').length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const clientUrls = rawClientUrls
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

const cookieSameSite =
  process.env.COOKIE_SAME_SITE || (isProduction ? 'lax' : 'lax');

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  isProduction,
  isTest,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/supportdesk',
  mongodbTestUri:
    process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/supportdesk_test',
  jwtSecret: process.env.JWT_SECRET || 'test-only-secret-do-not-use-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrl: clientUrls[0] || 'http://localhost:5173',
  clientUrls,
  cookieSameSite,
  emailEncryptionKey: process.env.EMAIL_ENCRYPTION_KEY || '',
  adminName: process.env.ADMIN_NAME || 'SupportDesk Admin',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
};
