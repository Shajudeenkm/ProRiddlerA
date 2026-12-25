// server/seeders/subjectSeeder.js

'use strict';

const Subject = require('../src/models/Subject');
const Quiz    = require('../src/models/Quiz');
const User    = require('../src/models/User');

// ════════════════════════════════════════════════════
//  SUBJECT SEEDER (Milestone 4A)
//
//  Creates Subject documents only — NO questions.
//  Questions are added on-demand via topic-specific
//  seeders (e.g. itAct2000Seeder.js, polityQ Seeder.js)
//  OR through Admin Question Manager + AI generator.
//
//  Safe to re-run: skips existing subjects by name.
//  Updates linkedQuiz on existing subjects if missing.
// ════════════════════════════════════════════════════

// ─── Programming subjects ────────────────────────────
// Link to existing Quiz docs by language enum.
// These quizzes ALREADY EXIST and have questions.
const PROGRAMMING_SUBJECTS = [
  {
    name:        'Python',
    quizLang:    'python',
    description: 'Data, AI & Scripting — master Python from basics to advanced.',
    iconUrl:     '/images/languages/python.png',
    difficulty:  'mixed',
    tags:        ['python', 'programming', 'data-science', 'scripting'],
    sortOrder:   1,
  },
  {
    name:        'JavaScript',
    quizLang:    'javascript',
    description: 'Frontend & Node.js — the language of the web.',
    iconUrl:     '/images/languages/javascript.png',
    difficulty:  'mixed',
    tags:        ['javascript', 'js', 'web', 'frontend', 'nodejs'],
    sortOrder:   2,
  },
  {
    name:        'Java',
    quizLang:    'java',
    description: 'OOP & Enterprise — strong typing, vast ecosystem.',
    iconUrl:     '/images/languages/java.png',
    difficulty:  'mixed',
    tags:        ['java', 'oop', 'enterprise', 'jvm'],
    sortOrder:   3,
  },
  {
    name:        'C',
    quizLang:    'c',
    description: 'Systems & Memory — the foundation of modern computing.',
    iconUrl:     '/images/languages/c.png',
    difficulty:  'intermediate',
    tags:        ['c', 'systems', 'low-level', 'memory'],
    sortOrder:   4,
  },
  {
    name:        'C++',
    quizLang:    'cpp',
    description: 'Performance & STL — powerful, fast, versatile.',
    iconUrl:     '/images/languages/cpp.png',
    difficulty:  'intermediate',
    tags:        ['cpp', 'c++', 'performance', 'stl', 'oop'],
    sortOrder:   5,
  },
  {
    name:        'HTML',
    quizLang:    'html',
    description: 'Web Structure & Markup — the skeleton of every webpage.',
    iconUrl:     '/images/languages/html.png',
    difficulty:  'beginner',
    tags:        ['html', 'web', 'markup', 'frontend'],
    sortOrder:   6,
  },
];

// ─── Placeholder subjects ────────────────────────────
// No Quiz linked yet — show as "Coming Soon" on landing
// Admin creates the Quiz later via AdminSubjects page
const PLACEHOLDER_SUBJECTS = [
  // ─── Interview Prep ─────────────────────────────────
  {
    name:        'DSA Interview Prep',
    description: 'Data Structures & Algorithms for technical interviews — arrays, trees, graphs, dynamic programming.',
    category:    'interview',
    uiLanguages: ['en'],
    difficulty:  'advanced',
    tags:        ['dsa', 'algorithms', 'interview', 'placement', 'coding'],
    targetRoles: ['student', 'graduate', 'all'],
    sortOrder:   10,
  },
  {
    name:        'System Design',
    description: 'High-level system design questions — scalability, load balancing, caching, databases.',
    category:    'interview',
    uiLanguages: ['en'],
    difficulty:  'advanced',
    tags:        ['system-design', 'interview', 'architecture', 'scalability'],
    targetRoles: ['graduate'],
    sortOrder:   11,
  },
  {
    name:        'HR & Behavioral',
    description: 'Common HR interview questions, behavioral scenarios, and situational judgement.',
    category:    'interview',
    uiLanguages: ['en'],
    difficulty:  'beginner',
    tags:        ['hr', 'behavioral', 'interview', 'soft-skills'],
    targetRoles: ['student', 'graduate', 'all'],
    sortOrder:   12,
  },
  {
    name:        'Aptitude & Reasoning',
    description: 'Quantitative aptitude, logical reasoning, and verbal ability for placement tests.',
    category:    'interview',
    uiLanguages: ['en'],
    difficulty:  'intermediate',
    tags:        ['aptitude', 'reasoning', 'logical', 'placement', 'quant'],
    targetRoles: ['student', 'graduate', 'all'],
    sortOrder:   13,
  },

  // ─── PSC ────────────────────────────────────────────
  {
    name:        'PSC Kerala',
    description: 'Kerala PSC exam preparation — IT Act, Polity, History, Geography. Available in English and Malayalam.',
    category:    'psc',
    uiLanguages: ['en', 'ml'],
    difficulty:  'mixed',
    tags:        ['psc', 'kerala', 'government-jobs', 'competitive', 'malayalam'],
    targetRoles: ['graduate', 'all'],
    sortOrder:   20,
  },

  // ─── General Knowledge ──────────────────────────────
  {
    name:        'General Knowledge',
    description: 'Current affairs, history, science, sports — bilingual content in English and Malayalam.',
    category:    'general_knowledge',
    uiLanguages: ['en', 'ml'],
    difficulty:  'mixed',
    tags:        ['gk', 'general-knowledge', 'current-affairs', 'malayalam'],
    targetRoles: ['all'],
    sortOrder:   30,
  },
];

// ════════════════════════════════════════════════════
//  MAIN SEEDER
// ════════════════════════════════════════════════════
const seedSubjects = async () => {
  console.log('\n📚 Seeding Subjects...');

  const admin = await User.findOne({ role: 'admin' }).select('_id');
  if (!admin) {
    console.error('  ❌ No admin user found. Run userSeeder first.');
    return { created: 0, skipped: 0, linked: 0 };
  }

  let created = 0;
  let skipped = 0;
  let linked  = 0;

  // ── 1. Programming subjects ───────────────────────────────
  for (const subj of PROGRAMMING_SUBJECTS) {
    const existing = await Subject.findOne({ name: subj.name });

    if (existing) {
      // Backfill linkedQuiz if missing
      if (!existing.linkedQuiz) {
        const quiz = await Quiz.findOne({ language: subj.quizLang });
        if (quiz) {
          existing.linkedQuiz = quiz._id;
          await existing.save();
          linked++;
          console.log(`  🔗 Linked "${subj.name}" → existing quiz`);
        }
      }
      skipped++;
      continue;
    }

    const quiz = await Quiz.findOne({ language: subj.quizLang });
    if (!quiz) {
      console.warn(`  ⚠️  Quiz for "${subj.quizLang}" not found — creating subject without link`);
    }

    await Subject.create({
      name:        subj.name,
      description: subj.description,
      iconUrl:     subj.iconUrl,
      category:    'programming',
      uiLanguages: ['en'],
      difficulty:  subj.difficulty,
      linkedQuiz:  quiz?._id || null,
      targetRoles: ['all'],
      tags:        subj.tags,
      sortOrder:   subj.sortOrder,
      isActive:    true,
      isApproved:  true,
      createdBy:   admin._id,
    });
    created++;
    console.log(`  ✅ Created subject: ${subj.name}${quiz ? ' (linked)' : ' (no quiz)'}`);
  }

  // ── 2. Placeholder subjects (no quiz) ─────────────────────
  for (const subj of PLACEHOLDER_SUBJECTS) {
    const existing = await Subject.findOne({ name: subj.name });
    if (existing) { skipped++; continue; }

    await Subject.create({
      ...subj,
      linkedQuiz: null,
      isActive:   true,
      isApproved: true,
      createdBy:  admin._id,
    });
    created++;
    console.log(`  ✅ Created subject: ${subj.name} (Coming Soon)`);
  }

  console.log(`\n  📊 Subjects: ${created} created, ${skipped} skipped, ${linked} linked\n`);
  return { created, skipped, linked };
};

module.exports = seedSubjects;