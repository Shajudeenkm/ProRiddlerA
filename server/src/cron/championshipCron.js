// server/src/cron/championshipCron.js
const cron = require('node-cron');
const Championship = require('../models/Championship');
const Question = require('../models/Question');
const logger = require('../utils/logger');

// Helper to get ISO week string e.g. "2026-W50"
function getISOWeekString(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFolder ? d.getUTCFolder() : d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function createWeeklyChampionship() {
  try {
    const weekId = getISOWeekString();
    const existing = await Championship.findOne({ weekIdentifier: weekId });
    if (existing) {
      logger.info(`[Championship] Championship for ${weekId} already exists.`);
      return;
    }

    // Deactivate previous active championships
    await Championship.updateMany({ isActive: true }, { isActive: false });

    // Pick 10 random questions from pool
    const count = await Question.countDocuments({ isApproved: true });
    const randomSamples = await Question.aggregate([
      { $match: { isApproved: true } },
      { $sample: { size: Math.min(10, count || 10) } },
    ]);

    const formattedQuestions = randomSamples.map(q => ({
      questionText: q.questionText,
      codeSnippet: q.codeSnippet || '',
      options: q.options,
      correctAnswer: q.correctAnswer,
      difficulty: q.difficulty || 'medium',
      explanation: q.explanation || '',
    }));

    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const championship = await Championship.create({
      weekIdentifier: weekId,
      title: `Weekly Championship — Week ${weekId.split('-W')[1]}`,
      description: 'Compete with top coders across the platform on this week\'s curated challenge set.',
      questions: formattedQuestions,
      isActive: true,
      startDate: now,
      endDate: nextWeek,
    });

    logger.info(`[Championship] Successfully created championship for ${weekId} with ${formattedQuestions.length} questions.`);
  } catch (err) {
    logger.error('[Championship] Failed to create weekly championship:', err);
  }
}

// Schedule cron: Every Monday at 00:00 IST (UTC+5:30 -> 18:30 UTC on Sunday)
// For simplicity in development, also runs on boot if no active championship exists
function initChampionshipCron() {
  // Run on startup to ensure active championship exists
  createWeeklyChampionship();

  // Cron schedule: At 00:00 on Monday (IST) -> 18:30 UTC on Sunday
  cron.schedule('30 18 * * 0', () => {
    logger.info('[Championship] Running scheduled Monday weekly reset...');
    createWeeklyChampionship();
  });
}

module.exports = { initChampionshipCron, createWeeklyChampionship };