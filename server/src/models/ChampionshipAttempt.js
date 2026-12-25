// server/src/models/ChampionshipAttempt.js
const mongoose = require('mongoose');

const ChampionshipAttemptSchema = new mongoose.Schema(
  {
    championship: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Championship',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    maxScore: {
      type: Number,
      required: true,
    },
    weightedScore: {
      type: Number,
      required: true,
      default: 0,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timeSpentSeconds: {
      type: Number,
      default: 0,
    },
    answers: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

// One attempt per user per championship
ChampionshipAttemptSchema.index({ championship: 1, user: 1 }, { unique: true });
ChampionshipAttemptSchema.index({ championship: 1, weightedScore: -1, timeSpentSeconds: 1 });

module.exports = mongoose.model('ChampionshipAttempt', ChampionshipAttemptSchema);