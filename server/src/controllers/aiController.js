// aiController.js — AI assistance endpoints for admin/teacher use.
// Pillar #4: route enforces role=admin|teacher.

'use strict';

const Joi = require('joi');
const ApiError    = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const aiService   = require('../services/aiService');

const detailsSchema = Joi.object({
  questionText:  Joi.string().trim().min(5).max(1500).required(),
  options: Joi.object()
    .pattern(/^[a-f]$/, Joi.string().trim().min(1).max(300).required())
    .min(2).max(6).required(),
  correctAnswer: Joi.string().lowercase().pattern(/^[a-f]$/).required(),
  language:      Joi.string().trim().max(40).default('programming'),
});

const fullSchema = Joi.object({
  topic:      Joi.string().trim().min(3).max(500).required(),
  language:   Joi.string().trim().max(40).default('programming'),
  difficulty: Joi.string().valid('easy', 'medium', 'hard').default('easy'),
  count:      Joi.number().integer().min(1).max(3).default(1),
});

// POST /api/v1/ai/generate-question-details
const generateQuestionDetails = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated.');

  const { value, error } = detailsSchema.validate(req.body, {
    abortEarly: false, stripUnknown: true,
  });
  if (error) {
    throw new ApiError(400, 'Validation failed', error.details.map((d) => ({
      field: d.path.join('.'), message: d.message.replace(/['"]/g, ''),
    })));
  }
  if (!value.options[value.correctAnswer]) {
    throw new ApiError(400, `correctAnswer '${value.correctAnswer}' must match an option.`);
  }

  const generated = await aiService.generateQuestionDetails(value);
  res.status(200).json(new ApiResponse(200, generated, 'AI question details generated'));
});

// POST /api/v1/ai/generate-full-question
// Returns array of N variations (1-3)
const generateFullQuestion = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated.');

  const { value, error } = fullSchema.validate(req.body, {
    abortEarly: false, stripUnknown: true,
  });
  if (error) {
    throw new ApiError(400, 'Validation failed', error.details.map((d) => ({
      field: d.path.join('.'), message: d.message.replace(/['"]/g, ''),
    })));
  }

  const variations = await aiService.generateFullQuestions(value);

  res.status(200).json(
    new ApiResponse(200, { variations, count: variations.length }, `Generated ${variations.length} variation(s)`)
  );
});

module.exports = {
  generateQuestionDetails,
  generateFullQuestion,
};