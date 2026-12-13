import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

const seedAdmin = async () => {
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env before running seed:admin.'
    );
  }

  if (env.adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  await connectDB();

  const normalizedEmail = env.adminEmail.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(
        `User with email ${normalizedEmail} already exists as a "${existing.role}". Use a different ADMIN_EMAIL.`
      );
    }
    console.log(`Admin account already exists for ${normalizedEmail}. Skipping.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(env.adminPassword, 12);

  await User.create({
    name: env.adminName.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'admin',
    isActive: true,
  });

  console.log(`Admin account created successfully for ${normalizedEmail}.`);
};

seedAdmin()
  .catch((error) => {
    console.error('Failed to seed admin account:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
