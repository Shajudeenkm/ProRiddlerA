/**
 * questionSeeder.js
 * Seeds the 5 unique Python Level 1 questions into MongoDB.
 *
 * Usage:
 *   node seeders/questionSeeder.js
 *
 * Idempotent:
 *   Checks if questions already exist for Python Level 1 before inserting.
 *   Safe to run multiple times — will NOT create duplicates.
 *
 * Requires:
 *   • .env with valid MONGO_URI
 *   • Python quiz to already exist in quizzes collection
 *   • At least one admin user to exist (used as createdBy)
 */

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const Quiz     = require('../src/models/Quiz');
const Question = require('../src/models/Question');
const User     = require('../src/models/User');

// ─────────────────────────────────────────────────────────────────────────────
// SEED DATA — 5 unique Python Level 1 questions
// Source: original pq1.js / questions.js from the static site.
// Hints: AI-generated (did not exist in original).
// correctFeedback/wrongFeedback: preserved from original with minor cleanup.
// ─────────────────────────────────────────────────────────────────────────────
const PYTHON_LEVEL_1_QUESTIONS = [
  {
    level:           1,
    order:           1,
    title:           'Question 1',
    questionText:    'Select the reserved keyword in Python.',
    instruction:     'Select your answer then Confirm.',
    backgroundImage: 'bg-1.jpg',
    codeSnippet:     null,
    options: {
      a: 'else',
      b: 'import',
      c: 'Both a and b',
    },
    correctAnswer:   'c',
    correctFeedback: 'Correct! All the given options are reserved keywords in Python.',
    wrongFeedback:   'All of the above options are reserved keywords in Python.',
    hint:            'Think about words you have seen at the start of a Python line — what tells Python to branch or to bring in a library?',
    hintCost:        1,
    explanation:     'In Python, both "else" and "import" are reserved keywords. Reserved keywords are words that have special meaning in the language and cannot be used as variable names.',
    difficulty:      'easy',
    points:          10,
    timeLimit:       30,
    tags:            ['keywords', 'basics', 'syntax'],
  },
  {
    level:           1,
    order:           2,
    title:           'Question 2',
    questionText:    'Which of the following symbols is used for comments in Python?',
    instruction:     'Select your answer then Confirm.',
    backgroundImage: 'bg-2.jpg',
    codeSnippet:     null,
    options: {
      a: '//',
      b: '/**/',
      c: '#',
    },
    correctAnswer:   'c',
    correctFeedback: 'Correct! The # symbol is used to write comments in Python.',
    wrongFeedback:   'The # symbol is used to write comments in Python. // is used in JavaScript and Java.',
    hint:            'Python borrows this symbol from shell scripts and many configuration files.',
    hintCost:        1,
    explanation:     'In Python, the hash symbol (#) marks everything after it on the same line as a comment. // is used in JavaScript, Java, and C++. /**/ is used for multi-line comments in C-style languages.',
    difficulty:      'easy',
    points:          10,
    timeLimit:       30,
    tags:            ['comments', 'syntax', 'basics'],
  },
  {
    level:           1,
    order:           3,
    title:           'Question 3',
    questionText:    'Are nested if-else statements allowed in Python?',
    instruction:     'Select your answer then Confirm.',
    backgroundImage: 'bg-3.jpg',
    codeSnippet:     null,
    options: {
      a: 'Yes',
      b: 'No',
    },
    correctAnswer:   'a',
    correctFeedback: 'Correct! Nested if-else statements are fully supported in Python.',
    wrongFeedback:   'Nested if-else statements are allowed in Python. You can place an if-else block inside another if or else block.',
    hint:            'Python supports both single and multi-level conditionals — consider whether you can put one decision inside another.',
    hintCost:        1,
    explanation:     'Python fully supports nested if-else statements. A nested if is an if statement that is the target of another if statement. Nesting allows checking multiple conditions in a structured way.',
    difficulty:      'easy',
    points:          10,
    timeLimit:       30,
    tags:            ['conditionals', 'control-flow', 'basics'],
  },
  {
    level:           1,
    order:           4,
    title:           'Question 4',
    questionText:    'Which keyword is used to define a function (method) in Python?',
    instruction:     'Select your answer then Confirm.',
    backgroundImage: 'bg-4.jpg',
    codeSnippet:     null,
    options: {
      a: 'function',
      b: 'def',
      c: 'method',
    },
    correctAnswer:   'b',
    correctFeedback: 'Correct! The "def" keyword is used to define functions in Python.',
    wrongFeedback:   'The "def" keyword is used to define functions in Python. "function" is used in JavaScript.',
    hint:            'It is three letters long — short for "define".',
    hintCost:        1,
    explanation:     'In Python, you define a function using the "def" keyword followed by the function name and parentheses. "function" is used in JavaScript and some other languages. Python does not use the word "method" as a keyword.',
    difficulty:      'easy',
    points:          10,
    timeLimit:       30,
    tags:            ['functions', 'keywords', 'syntax'],
  },
  {
    level:           1,
    order:           5,
    title:           'Question 5',
    questionText:    'Which of the following is the correct way to declare a string variable in Python?',
    instruction:     'Select your answer then Confirm.',
    backgroundImage: 'bg-5.jpg',
    codeSnippet:     null,
    options: {
      a: "fruit = banana",
      b: "fruit = 'banana'",
      c: 'Both a and b are correct',
    },
    correctAnswer:   'b',
    correctFeedback: "Correct! fruit = 'banana' is the correct way. Double quotes also work: fruit = \"banana\".",
    wrongFeedback:   "fruit = 'banana' is correct. Without quotes, Python treats 'banana' as a variable name, not a string value.",
    hint:            'Strings need delimiters to tell Python they are text. Without them, bare words become variable names.',
    hintCost:        1,
    explanation:     "In Python, strings must be enclosed in single quotes ('') or double quotes (\"\"). Writing fruit = banana without quotes would cause a NameError because Python would look for a variable called banana.",
    difficulty:      'easy',
    points:          10,
    timeLimit:       30,
    tags:            ['strings', 'variables', 'basics'],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MAIN SEEDER FUNCTION
// ─────────────────────────────────────────────────────────────────────────────
async function seedQuestions() {
  try {
    console.log('📦 Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('✅ Connected');

    // 1. Find the Python quiz
    const pythonQuiz = await Quiz.findOne({ language: 'python' });
    if (!pythonQuiz) {
      console.error('❌ Python quiz not found. Run the quiz seeder or create it via POST /api/quizzes first.');
      process.exit(1);
    }
    console.log(`✅ Found Python quiz: ${pythonQuiz._id}`);

    // 2. Find an admin user to use as createdBy
    const adminUser = await User.findOne({ role: 'admin', isActive: true });
    if (!adminUser) {
      console.error('❌ No active admin user found. Run promoteAdmin.js first.');
      process.exit(1);
    }
    console.log(`✅ Using admin: ${adminUser.email}`);

    // 3. Idempotency check — skip if questions already exist for this level
    const existingCount = await Question.countDocuments({
      quiz:  pythonQuiz._id,
      level: 1,
    });

    if (existingCount > 0) {
      console.log(`⚠️  ${existingCount} question(s) already exist for Python Level 1.`);
      console.log('   Skipping insert to prevent duplicates.');
      console.log('   To re-seed, manually delete existing questions first.');
      await mongoose.disconnect();
      process.exit(0);
    }

    // 4. Attach quiz ID and createdBy to each question object
    const questionsToInsert = PYTHON_LEVEL_1_QUESTIONS.map((q) => ({
      ...q,
      quiz:      pythonQuiz._id,
      createdBy: adminUser._id,
      isActive:  true,
    }));

    // 5. Insert all 5 questions
    console.log('📝 Inserting 5 Python Level 1 questions...');
    const inserted = await Question.insertMany(questionsToInsert, { ordered: true });
    console.log(`✅ Inserted ${inserted.length} questions`);

    // 6. Update the quiz's denormalised totalQuestions count
    await Quiz.findByIdAndUpdate(pythonQuiz._id, {
      $inc: { totalQuestions: inserted.length },
    });
    console.log(`✅ Updated Python quiz totalQuestions → ${inserted.length}`);

    // 7. Print inserted IDs for reference (useful for Thunder Client testing)
    console.log('\n📋 Inserted Question IDs:');
    inserted.forEach((q, i) => {
      console.log(`   Q${i + 1}: ${q._id}  — "${q.title}"`);
    });

    console.log('\n🎉 Question seeder complete!\n');
    await mongoose.disconnect();
    process.exit(0);

  } catch (err) {
    console.error('❌ Seeder failed:', err.message);
    if (err.code === 11000) {
      console.error('   Duplicate key detected. Questions may already exist.');
    }
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedQuestions();