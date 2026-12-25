// server/seeders/runTopic.js
// CLI runner for topic-specific question seeders.
//
// Usage:
//   npm run seed:topic pscItAct2000
//   npm run seed:topic pscItAct2000 -- --dry-run
//   npm run seed:topic pscItAct2000 -- --skip-malayalam

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const path     = require('path');
const fs       = require('fs');
const { importTopic } = require('./helpers/questionImporter');

async function main() {
  const args = process.argv.slice(2);
  const topicName = args[0];

  if (!topicName) {
    console.error('\n❌ Usage: npm run seed:topic <topicFileName>');
    console.error('   Example: npm run seed:topic pscItAct2000\n');
    console.error('   Available topics:');
    const topicsDir = path.join(__dirname, 'topics');
    if (fs.existsSync(topicsDir)) {
      const files = fs.readdirSync(topicsDir)
        .filter((f) => f.endsWith('.js'))
        .map((f) => '     - ' + f.replace('.js', ''));
      console.error(files.join('\n') || '     (none found)');
    }
    console.error('');
    process.exit(1);
  }

  const dryRun        = args.includes('--dry-run');
  const skipMalayalam = args.includes('--skip-malayalam');

  // Load topic definition
  const topicPath = path.join(__dirname, 'topics', `${topicName}.js`);
  if (!fs.existsSync(topicPath)) {
    console.error(`\n❌ Topic file not found: ${topicPath}\n`);
    process.exit(1);
  }

  let topicDef;
  try {
    topicDef = require(topicPath);
  } catch (err) {
    console.error(`\n❌ Failed to load topic: ${err.message}\n`);
    process.exit(1);
  }

  console.log(`\n🌱 Pro Riddler — Topic Seeder`);
  console.log('════════════════════════════════');
  console.log(`📂 Topic:    ${topicName}`);
  console.log(`📋 Title:    ${topicDef.topic || '(no title)'}`);
  console.log(`📚 Subject:  ${topicDef.subject?.name}`);
  console.log(`❓ Questions: ${topicDef.questions?.length || 0}`);
  if (dryRun)        console.log('🧪 DRY RUN — no changes will be saved');
  if (skipMalayalam) console.log('🌐 SKIPPING Malayalam translations');
  console.log('════════════════════════════════\n');

  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ MongoDB connected\n');

    const stats = await importTopic(topicDef, { dryRun, skipMalayalam });

    console.log('\n════════════════════════════════');
    console.log('📊 RESULTS:');
    console.log(`   Subject found:        ${stats.subjectFound ? '✅' : '❌'}`);
    console.log(`   Quiz:                 ${stats.quizCreated ? '✨ Created' : stats.quizFound ? '✅ Exists' : '❌'}`);
    console.log(`   Questions created:    ${stats.questionsCreated}`);
    console.log(`   Translations created: ${stats.translationsCreated}`);
    console.log(`   Skipped (duplicates): ${stats.skipped}`);
    console.log(`   Errors:               ${stats.errors.length}`);

    if (stats.errors.length > 0) {
      console.log('\n   ⚠️  Errors:');
      stats.errors.forEach((e) => console.log(`     • ${e}`));
    }

    console.log('\n🎉 Done!\n');
    await mongoose.disconnect();
    process.exit(0);

  } catch (err) {
    console.error('\n❌ Seeder failed:', err.message);
    console.error(err.stack);
    await mongoose.disconnect();
    process.exit(1);
  }
}

main();