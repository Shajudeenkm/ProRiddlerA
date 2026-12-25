// userSeeder.js — Creates default admin user if not exists.
// Safe to run multiple times — skips if admin already exists.
// Usage: node seeders/userSeeder.js

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

async function seedUsers() {
  try {
    console.log('📦 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ Connected');

    const email = process.env.DEFAULT_ADMIN_EMAIL;
    const password = process.env.DEFAULT_ADMIN_PASSWORD;

    if (!email || !password) {
      console.error('❌ DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD must be set in .env');
      process.exit(1);
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      console.log(`⚠️  Admin already exists: ${existing.email} (role: ${existing.role})`);
      console.log('   Skipping user seeder.');
      await mongoose.disconnect();
      return;
    }

    const admin = await User.create({
      name:         'Pro Riddler Admin',
      email:        email.toLowerCase(),
      passwordHash: password,   // pre-save hook bcrypt-hashes this
      role:         'admin',
      isActive:     true,
      isEmailVerified: true,
    });

    console.log(`✅ Admin created: ${admin.email}`);
    await mongoose.disconnect();

  } catch (err) {
    console.error('❌ userSeeder failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedUsers();