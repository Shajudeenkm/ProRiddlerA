// server/src/models/Championship.js
const mongoose = require('mongoose');

const ChampionshipSchema = new mongoose.Schema(
  {
    weekIdentifier: {
      type: String,
      required: true,
      unique: true,
      index: true, // e.g. "2026-W50"
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      maxlength: 500,
    },
    questions: [
      {
        questionText: { type: String, required: true },
        codeSnippet:  { type: String, default: '' },
        options:      { type: [String], required: true },
        correctAnswer:{ type: Number, required: true },
        difficulty:   { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
        explanation:  { type: String, default: '' },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    startDate: { type: Date, required: true },
    endDate:   { type: Date, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Championship', ChampionshipSchema);