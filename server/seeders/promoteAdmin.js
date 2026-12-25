// server/seeders/promoteAdmin.js
// Run with: node seeders/promoteAdmin.js <email>
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const { ROLES } = require('../src/utils/roles');

const main = async () => {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node seeders/promoteAdmin.js <email>');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { role: ROLES.ADMIN },
    { new: true }
  );

  if (!user) {
    console.error(`❌ User '${email}' not found`);
    process.exit(1);
  }

  console.log(`🎉 Promoted ${user.email} → role: ${user.role}`);
  await mongoose.disconnect();
  process.exit(0);
};

main().catch((err) => {
  console.error('💥', err);
  process.exit(1);
});