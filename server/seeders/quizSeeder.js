// quizSeeder.js — Seeds all 6 language quizzes idempotently.
// Skips any quiz whose language already exists in the DB.
// Usage: node seeders/quizSeeder.js

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const Quiz = require('../src/models/Quiz');
const User = require('../src/models/User');

const QUIZZES = [
  {
    language:          'python',
    displayName:       'Python',
    description:       'Test your Python programming knowledge.',
    iconUrl:           '/images/languages/python.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
  {
    language:          'html',
    displayName:       'HTML',
    description:       'Test your HTML markup knowledge.',
    iconUrl:           '/images/languages/html.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
  {
    language:          'javascript',
    displayName:       'JavaScript',
    description:       'Test your JavaScript programming knowledge.',
    iconUrl:           '/images/languages/javascript.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
  {
    language:          'java',
    displayName:       'Java',
    description:       'Test your Java programming knowledge.',
    iconUrl:           '/images/languages/java.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
  {
    language:          'c',
    displayName:       'C',
    description:       'Test your C programming knowledge.',
    iconUrl:           '/images/languages/c.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
  {
    language:          'cpp',
    displayName:       'C++',
    description:       'Test your C++ programming knowledge.',
    iconUrl:           '/images/languages/cpp.png',
    totalLevels:       5,
    questionsPerLevel: 5,
    totalDurationSec:  300,
    passingScorePct:   50,
    maxHintsPerSession:3,
    isPublished:       true,
  },
];

async function seedQuizzes() {
  try {
    console.log('📦 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ Connected');

    const admin = await User.findOne({ role: 'admin', isActive: true });
    if (!admin) {
      console.error('❌ No active admin found. Run userSeeder.js first.');
      process.exit(1);
    }

    let created = 0;
    let skipped = 0;

    for (const quizData of QUIZZES) {
      const existing = await Quiz.findOne({ language: quizData.language });
      if (existing) {
        console.log(`⚠️  Skipping '${quizData.language}' — already exists`);
        skipped++;
        continue;
      }

      await Quiz.create({ ...quizData, createdBy: admin._id });
      console.log(`✅ Created quiz: ${quizData.displayName}`);
      created++;
    }

    console.log(`\n📊 Summary: ${created} created, ${skipped} skipped`);
    await mongoose.disconnect();

  } catch (err) {
    console.error('❌ quizSeeder failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedQuizzes();