// seeders/index.js — Master seeder. Runs all seeders in order.
// Usage: npm run seed  (from server/ directory)
// Order matters: users → quizzes → questions → subjects

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../src/models/User');
const Quiz     = require('../src/models/Quiz');
const Question = require('../src/models/Question');
const seedSubjects = require('./subjectSeeder');   // ← NEW

// ─── Inline data (same as individual seeders) ─────────────────────────────────

const QUIZZES = [
  { language: 'python',     displayName: 'Python',     description: 'Test your Python programming knowledge.',     iconUrl: '/images/languages/python.png'     },
  { language: 'html',       displayName: 'HTML',       description: 'Test your HTML markup knowledge.',            iconUrl: '/images/languages/html.png'       },
  { language: 'javascript', displayName: 'JavaScript', description: 'Test your JavaScript programming knowledge.', iconUrl: '/images/languages/javascript.png' },
  { language: 'java',       displayName: 'Java',       description: 'Test your Java programming knowledge.',       iconUrl: '/images/languages/java.png'       },
  { language: 'c',          displayName: 'C Programming',          description: 'Test your C programming knowledge.',          iconUrl: '/images/languages/c.png'          },
  { language: 'cpp',        displayName: 'C++',        description: 'Test your C++ programming knowledge.',        iconUrl: '/images/languages/cpp.png'        },
].map((q) => ({
  ...q,
  totalLevels: 5, questionsPerLevel: 5, totalDurationSec: 300,
  passingScorePct: 50, maxHintsPerSession: 3, isPublished: true,
}));

const PYTHON_QUESTIONS = [
  {
    level: 1, order: 1, title: 'Question 1',
    questionText:    'Select the reserved keyword in Python.',
    backgroundImage: 'bg-1.jpg',
    options:         { a: 'else', b: 'import', c: 'Both a and b' },
    correctAnswer:   'c',
    correctFeedback: 'Correct! All the given options are reserved keywords in Python.',
    wrongFeedback:   'All of the above options are reserved keywords in Python.',
    hint:            'Think about words you have seen at the start of a Python line — what tells Python to branch or to bring in a library?',
    explanation:     'In Python, both "else" and "import" are reserved keywords that cannot be used as variable names.',
    tags:            ['keywords', 'basics', 'syntax'],
  },
  {
    level: 1, order: 2, title: 'Question 2',
    questionText:    'Which of the following symbols is used for comments in Python?',
    backgroundImage: 'bg-2.jpg',
    options:         { a: '//', b: '/**/', c: '#' },
    correctAnswer:   'c',
    correctFeedback: 'Correct! The # symbol is used to write comments in Python.',
    wrongFeedback:   'The # symbol is used to write comments in Python. // is used in JavaScript and Java.',
    hint:            'Python borrows this symbol from shell scripts and many configuration files.',
    explanation:     'In Python, # marks everything after it on the same line as a comment.',
    tags:            ['comments', 'syntax', 'basics'],
  },
  {
    level: 1, order: 3, title: 'Question 3',
    questionText:    'Are nested if-else statements allowed in Python?',
    backgroundImage: 'bg-3.jpg',
    options:         { a: 'Yes', b: 'No' },
    correctAnswer:   'a',
    correctFeedback: 'Correct! Nested if-else statements are fully supported in Python.',
    wrongFeedback:   'Nested if-else statements are allowed in Python.',
    hint:            'Python supports both single and multi-level conditionals — consider whether you can put one decision inside another.',
    explanation:     'Python fully supports nested if-else statements for checking multiple conditions.',
    tags:            ['conditionals', 'control-flow', 'basics'],
  },
  {
    level: 1, order: 4, title: 'Question 4',
    questionText:    'Which keyword is used to define a function (method) in Python?',
    backgroundImage: 'bg-4.jpg',
    options:         { a: 'function', b: 'def', c: 'method' },
    correctAnswer:   'b',
    correctFeedback: 'Correct! The "def" keyword is used to define functions in Python.',
    wrongFeedback:   'The "def" keyword is used to define functions in Python. "function" is used in JavaScript.',
    hint:            'It is three letters long — short for "define".',
    explanation:     'In Python, you define a function using the "def" keyword followed by the function name.',
    tags:            ['functions', 'keywords', 'syntax'],
  },
  {
    level: 1, order: 5, title: 'Question 5',
    questionText:    'Which of the following is the correct way to declare a string variable in Python?',
    backgroundImage: 'bg-5.jpg',
    options:         { a: 'fruit = banana', b: "fruit = 'banana'", c: 'Both a and b are correct' },
    correctAnswer:   'b',
    correctFeedback: "Correct! fruit = 'banana' is the correct way. Double quotes also work.",
    wrongFeedback:   "fruit = 'banana' is correct. Without quotes, Python treats 'banana' as a variable name.",
    hint:            'Strings need delimiters to tell Python they are text. Without them, bare words become variable names.',
    explanation:     "Strings must be enclosed in single or double quotes. fruit = banana causes a NameError.",
    tags:            ['strings', 'variables', 'basics'],
  },
];

// ─── Seeder steps ─────────────────────────────────────────────────────────────

async function seedAdmin() {
  const email    = process.env.DEFAULT_ADMIN_EMAIL;
  const password = process.env.DEFAULT_ADMIN_PASSWORD;
  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    console.log(`   ⚠️  Admin already exists: ${existing.email}`);
    return existing;
  }

  const admin = await User.create({
    name:            'Pro Riddler Admin',
    email:           email.toLowerCase(),
    passwordHash:    password,
    role:            'admin',
    isActive:        true,
    isEmailVerified: true,
  });
  console.log(`   ✅ Admin created: ${admin.email}`);
  return admin;
}

async function seedQuizzes(adminId) {
  let created = 0;
  let skipped = 0;

  for (const quizData of QUIZZES) {
    const existing = await Quiz.findOne({ language: quizData.language });
    if (existing) { skipped++; continue; }
    await Quiz.create({ ...quizData, createdBy: adminId });
    created++;
  }
  console.log(`   ✅ Quizzes: ${created} created, ${skipped} skipped`);
}

async function seedQuestions(adminId) {
  const pythonQuiz = await Quiz.findOne({ language: 'python' });
  if (!pythonQuiz) {
    console.log('   ⚠️  Python quiz not found — skipping questions');
    return;
  }

  const existingCount = await Question.countDocuments({ quiz: pythonQuiz._id, level: 1 });
  if (existingCount > 0) {
    console.log(`   ⚠️  Python Level 1 questions already exist (${existingCount}) — skipping`);
    return;
  }

  const toInsert = PYTHON_QUESTIONS.map((q) => ({
    ...q,
    quiz:        pythonQuiz._id,
    createdBy:   adminId,
    instruction: 'Select your answer then Confirm.',
    codeSnippet: null,
    difficulty:  'easy',
    points:      10,
    timeLimit:   30,
    hintCost:    1,
    isActive:    true,
  }));

  const inserted = await Question.insertMany(toInsert, { ordered: true });
  await Quiz.findByIdAndUpdate(pythonQuiz._id, { $inc: { totalQuestions: inserted.length } });
  console.log(`   ✅ Questions: ${inserted.length} Python Level 1 questions inserted`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  try {
    console.log('\n🌱 Pro Riddler — Master Seeder');
    console.log('════════════════════════════════');

    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('✅ MongoDB connected\n');

    console.log('Step 1 — Admin user');
    const admin = await seedAdmin();

    console.log('\nStep 2 — Quizzes');
    await seedQuizzes(admin._id);

    console.log('\nStep 3 — Questions');
    await seedQuestions(admin._id);

    console.log('\nStep 4 — Subjects (Milestone 4A)');
    await seedSubjects();

    console.log('\n════════════════════════════════');
    console.log('🎉 Seeding complete!\n');
    await mongoose.disconnect();
    process.exit(0);

  } catch (err) {
    console.error('\n❌ Master seeder failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

main();