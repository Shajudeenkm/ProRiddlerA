// server/scripts/fixShareTokenIndex.js
// Run once with: node scripts/fixShareTokenIndex.js
// Drops the non-sparse shareToken index so Mongoose recreates it
// with sparse: true on next server start.

require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    const indexes = await mongoose.connection.db
      .collection('assignments')
      .indexes();
    console.log('\nCurrent assignments indexes:');
    console.log(indexes.map(i => ({ name: i.name, key: i.key, sparse: i.sparse, unique: i.unique })));

    try {
      await mongoose.connection.db
        .collection('assignments')
        .dropIndex('shareToken_1');
      console.log('\n✅ Dropped old shareToken_1 index');
    } catch (err) {
      if (err.codeName === 'IndexNotFound') {
        console.log('\nℹ️  shareToken_1 index does not exist (already dropped)');
      } else {
        throw err;
      }
    }

    console.log('\n→ Restart your server. Mongoose will recreate the index with sparse: true');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();