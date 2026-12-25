// server/seeders/helpers/questionImporter.js

'use strict';

const Subject  = require('../../src/models/Subject');
const Quiz     = require('../../src/models/Quiz');
const Question = require('../../src/models/Question');
const User     = require('../../src/models/User');

// ════════════════════════════════════════════════════
//  REUSABLE QUESTION IMPORTER
//
//  Used by all topic-specific seeders. Handles:
//   1. Finding the Subject (must exist already)
//   2. Finding/creating the Quiz (auto-linked to Subject)
//   3. Inserting English master questions
//   4. Inserting Malayalam translations linked to masters
//   5. Updating denormalized counters
//   6. Idempotency — skips questions that already exist
//
//  Topic file format — see topics/*.js
// ════════════════════════════════════════════════════

async function importTopic(topicDef, options = {}) {
  const {
    skipMalayalam = false,
    dryRun        = false,
  } = options;

  const stats = {
    subjectFound:        false,
    quizFound:           false,
    quizCreated:         false,
    questionsCreated:    0,
    translationsCreated: 0,
    skipped:             0,
    errors:              [],
  };

  // ─── 1. Validate topic definition ──────────────────
  if (!topicDef.subject?.name) {
    throw new Error('Topic must specify subject.name');
  }
  if (!topicDef.quiz?.displayName) {
    throw new Error('Topic must specify quiz.displayName');
  }
  if (!Array.isArray(topicDef.questions) || topicDef.questions.length === 0) {
    throw new Error('Topic must have at least one question');
  }

  // ─── 2. Find admin user ────────────────────────────
  const admin = await User.findOne({ role: 'admin' }).select('_id');
  if (!admin) throw new Error('No admin user found — run userSeeder first');

  // ─── 3. Find Subject ───────────────────────────────
  const subject = await Subject.findOne({ name: topicDef.subject.name });
  if (!subject) {
    throw new Error(
      `Subject "${topicDef.subject.name}" not found. ` +
      `Run main seeder first or create the subject in /admin/subjects.`
    );
  }
  stats.subjectFound = true;
  console.log(`  📚 Subject: ${subject.name} (${subject._id})`);

  // ─── 4. Find or create Quiz ────────────────────────
  let quiz;
  if (subject.linkedQuiz) {
    quiz = await Quiz.findById(subject.linkedQuiz);
    if (quiz) {
      stats.quizFound = true;
      console.log(`  🎯 Quiz exists: ${quiz.displayName} (${quiz._id})`);
    }
  }

  if (!quiz) {
    if (dryRun) {
      console.log(`  🎯 [DRY RUN] Would create quiz: ${topicDef.quiz.displayName}`);
      return stats;
    }
    quiz = await Quiz.create({
      ...topicDef.quiz,
      subject:     subject._id,
      language:    undefined,
      createdBy:   admin._id,
      isPublished: true,
    });
    subject.linkedQuiz = quiz._id;
    await subject.save();
    stats.quizCreated = true;
    console.log(`  🎯 Created quiz: ${quiz.displayName} (${quiz._id})`);
  }

  // ─── 5. Process questions ──────────────────────────
  console.log(`\n  📝 Processing ${topicDef.questions.length} questions...\n`);

  for (let i = 0; i < topicDef.questions.length; i++) {
    const qData = topicDef.questions[i];
    const idx   = i + 1;

    try {
      // Validate required fields
      if (!qData.questionText) {
        stats.errors.push(`Q${idx}: missing questionText`);
        continue;
      }
      if (!qData.options || Object.keys(qData.options).length < 2) {
        stats.errors.push(`Q${idx}: must have at least 2 options`);
        continue;
      }
      if (!qData.correctAnswer || !/^[a-f]$/.test(qData.correctAnswer)) {
        stats.errors.push(`Q${idx}: invalid correctAnswer "${qData.correctAnswer}"`);
        continue;
      }
      if (!qData.options[qData.correctAnswer]) {
        stats.errors.push(`Q${idx}: correctAnswer "${qData.correctAnswer}" not in options`);
        continue;
      }

      const level = qData.level ?? topicDef.defaultLevel ?? 1;
      const tags  = [
        ...(qData.tags || []),
        ...(topicDef.topic ? [topicDef.topic.toLowerCase().replace(/\s+/g, '-')] : []),
      ];

      // Check if master already exists (fingerprint: quiz + level + questionText)
      const existingMaster = await Question.findOne({
        quiz:          quiz._id,
        level,
        questionText:  qData.questionText,
        isTranslation: false,
      });

      if (existingMaster) {
        console.log(`     ⏭  Q${idx}: Already exists — skipping`);
        stats.skipped++;

        // Even if master exists, check if Malayalam translation is missing
        if (!skipMalayalam && qData.questionText_ml) {
          const existingTranslation = await Question.findOne({
            parentQuestion: existingMaster._id,
            uiLanguage:     'ml',
          });
          if (!existingTranslation) {
            const translationDoc = await Question.create({
              quiz:          quiz._id,
              level:         existingMaster.level,
              order:         existingMaster.order,
              title:         existingMaster.title + ' (ML)',
              questionText:  qData.questionText_ml,
              instruction:   qData.instruction_ml || existingMaster.instruction,
              codeSnippet:   existingMaster.codeSnippet,
              options:       qData.options_ml || qData.options,
              correctAnswer: existingMaster.correctAnswer,
              correctFeedback: qData.correctFeedback_ml || existingMaster.correctFeedback,
              wrongFeedback:   qData.wrongFeedback_ml   || existingMaster.wrongFeedback,
              hint:            qData.hint_ml            || existingMaster.hint,
              explanation:     qData.explanation_ml     || existingMaster.explanation,
              difficulty:      existingMaster.difficulty,
              points:          existingMaster.points,
              timeLimit:       existingMaster.timeLimit,
              hintCost:        existingMaster.hintCost,
              tags:            existingMaster.tags,
              isPublic:        true,
              isActive:        true,
              uiLanguage:      'ml',
              parentQuestion:  existingMaster._id,
              isTranslation:   true,
              createdBy:       admin._id,
            });
            existingMaster.linkedTranslations.push(translationDoc._id);
            await existingMaster.save();
            stats.translationsCreated++;
            console.log(`     🔤 Q${idx}: Added Malayalam translation`);
          }
        }
        continue;
      }

      if (dryRun) {
        console.log(`     ✓ [DRY RUN] Q${idx}: ${qData.questionText.slice(0, 60)}...`);
        continue;
      }

      // ─── Create English master ──────────────────
      const masterDoc = await Question.create({
        quiz:            quiz._id,
        level,
        order:           qData.order ?? idx,
        title:           qData.title || `Question ${idx}`,
        questionText:    qData.questionText,
        instruction:     qData.instruction || 'Select your answer then Confirm.',
        codeSnippet:     qData.codeSnippet || null,
        options:         qData.options,
        correctAnswer:   qData.correctAnswer,
        correctFeedback: qData.correctFeedback || 'Correct!',
        wrongFeedback:   qData.wrongFeedback   || 'Incorrect — review the explanation.',
        hint:            qData.hint        || null,
        explanation:     qData.explanation || null,
        difficulty:      qData.difficulty  || 'medium',
        points:          qData.points      ?? 10,
        timeLimit:       qData.timeLimit   ?? 45,
        hintCost:        qData.hintCost    ?? 2,
        tags,
        isPublic:        true,
        isActive:        true,
        uiLanguage:      'en',
        parentQuestion:  null,
        isTranslation:   false,
        createdBy:       admin._id,
      });

      stats.questionsCreated++;
      console.log(`     ✅ Q${idx}: ${qData.questionText.slice(0, 60)}...`);

      // ─── Create Malayalam translation (if provided) ──
      if (!skipMalayalam && qData.questionText_ml) {
        const translationDoc = await Question.create({
          quiz:            quiz._id,
          level,
          order:           qData.order ?? idx,
          title:           (qData.title || `Question ${idx}`) + ' (ML)',
          questionText:    qData.questionText_ml,
          instruction:     qData.instruction_ml || 'നിങ്ങളുടെ ഉത്തരം തിരഞ്ഞെടുത്ത് Confirm ചെയ്യുക.',
          codeSnippet:     qData.codeSnippet || null,
          options:         qData.options_ml || qData.options,
          correctAnswer:   qData.correctAnswer,
          correctFeedback: qData.correctFeedback_ml || qData.correctFeedback || 'ശരി!',
          wrongFeedback:   qData.wrongFeedback_ml   || qData.wrongFeedback   || 'തെറ്റ് — വിശദീകരണം നോക്കുക.',
          hint:            qData.hint_ml        || qData.hint,
          explanation:     qData.explanation_ml || qData.explanation,
          difficulty:      qData.difficulty || 'medium',
          points:          qData.points    ?? 10,
          timeLimit:       qData.timeLimit ?? 45,
          hintCost:        qData.hintCost  ?? 2,
          tags,
          isPublic:        true,
          isActive:        true,
          uiLanguage:      'ml',
          parentQuestion:  masterDoc._id,
          isTranslation:   true,
          createdBy:       admin._id,
        });

        // Link translation to master
        masterDoc.linkedTranslations.push(translationDoc._id);
        await masterDoc.save();

        stats.translationsCreated++;
        console.log(`     🔤 Q${idx}: Added Malayalam translation`);
      }

    } catch (err) {
      stats.errors.push(`Q${idx}: ${err.message}`);
      console.error(`     ❌ Q${idx} error: ${err.message}`);
    }
  }

  // ─── 6. Update quiz totalQuestions counter ──────────
  if (!dryRun && (stats.questionsCreated > 0 || stats.translationsCreated > 0)) {
    const total = await Question.countDocuments({
      quiz:     quiz._id,
      isActive: true,
    });
    quiz.totalQuestions = total;
    await quiz.save();
  }

  return stats;
}

module.exports = { importTopic };