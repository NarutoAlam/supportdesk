import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const seedSuperAdmin = async () => {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  const name = (process.env.SUPER_ADMIN_NAME || 'Platform Super Admin').trim();

  if (!email || !password) {
    throw new Error(
      'SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in server/.env before running seed:super-admin.'
    );
  }

  if (password.length < 8) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters long.');
  }

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'super_admin') {
      throw new Error(
        `User ${email} already exists with role "${existing.role}". Use a different SUPER_ADMIN_EMAIL.`
      );
    }
    console.log(`Super admin already exists for ${email}. Skipping.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  await User.create({
    name,
    email,
    password: hashedPassword,
    role: 'super_admin',
    organization: null,
    isActive: true,
    emailVerified: true,
  });

  console.log(`Super admin account created successfully for ${email}.`);
};

seedSuperAdmin()
  .catch((error) => {
    console.error('Failed to seed super admin:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
