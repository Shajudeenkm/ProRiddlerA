// unlockUser.js
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

const email = process.argv[2];
if (!email) {
  console.error('Usage: node unlockUser.js <email>');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    const user = await User.findOne({ email }).select('+loginAttempts +lockUntil');
    if (!user) {
      console.error('User not found');
      process.exit(1);
    }
    user.loginAttempts = 0;
    user.lockUntil = null;
    await user.save();
    console.log(`✅ Account ${email} unlocked successfully.`);
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });