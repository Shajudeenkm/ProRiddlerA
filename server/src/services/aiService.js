// aiService.js — Groq API wrapper for question generation.
// Pillar #2: API key only here, never sent to client.
// Pillar #3: AI response parsed + validated before being returned.
//
// Two flows:
//   1. generateQuestionDetails  — fill feedback/hint/explanation for existing Q
//   2. generateFullQuestions    — build 1-3 full Qs from a topic prompt (parallel)

'use strict';

const Groq = require('groq-sdk');
const env = require('../config/env');
const logger = require('../utils/logger');
const ApiError = require('../utils/apiError');

let groqClient = null;

function getClient() {
  if (!env.groq?.apiKey) {
    throw new ApiError(503, 'AI service not configured. Set GROQ_API_KEY in server .env');
  }
  if (!groqClient) {
    groqClient = new Groq({ apiKey: env.groq.apiKey });
  }
  return groqClient;
}

// ─── Prompt 1: Fill missing details for an existing question ────────────────
function buildDetailsPrompt({ questionText, options, correctAnswer, language }) {
  const optionsText = Object.entries(options)
    .map(([k, v]) => `${k.toUpperCase()}: ${v}`).join('\n');

  return `You are a programming teacher helping build a quiz for ${language || 'general programming'}.

Given the question below, generate the supporting fields needed to publish it.

QUESTION: ${questionText}

OPTIONS:
${optionsText}

CORRECT ANSWER: ${correctAnswer.toUpperCase()} → "${options[correctAnswer]}"

Return ONLY valid JSON in this exact shape (no markdown fences, no commentary):
{
  "correctFeedback": "Encouraging 1-2 sentence message confirming WHY ${correctAnswer.toUpperCase()} is correct. Reference the actual answer text. Max 200 chars.",
  "wrongFeedback":   "Brief nudge toward the correct concept WITHOUT revealing letter ${correctAnswer.toUpperCase()} or the answer text directly. Max 200 chars.",
  "hint":            "A subtle nudge that helps thinking — never gives the answer away. Max 200 chars.",
  "explanation":     "Detailed teaching explanation of WHY the answer is correct. 2-4 sentences. Max 500 chars.",
  "tags":            ["lowercase", "topic", "tags"],
  "difficulty":      "easy"
}

Rules:
- difficulty must be exactly: easy, medium, or hard
- tags: 2-5 short lowercase tags, hyphens for multi-word
- No markdown formatting inside any string
- Return raw JSON only`;
}

// ─── Prompt 2: Generate a full question from a topic prompt ─────────────────
// `variationIndex` & `variationSeed` produce distinct questions on parallel calls
function buildFullQuestionPrompt({ topic, language, difficulty, variationIndex = 0 }) {
  const lang = language || 'general programming';
  const diff = difficulty || 'easy';

  const angleHints = [
    'Focus on the most direct interpretation of the topic.',
    'Approach this from a different angle — perhaps testing a related concept or common misconception.',
    'Try a more nuanced or edge-case interpretation. Test deeper understanding.',
  ];
  const angle = angleHints[variationIndex] || angleHints[0];

  return `You are a programming teacher creating ONE multiple-choice question for a ${lang} quiz.

TOPIC: ${topic}
DIFFICULTY: ${diff}
VARIATION HINT: ${angle}

═══════════════════════════════════════════════════════════════
CRITICAL RULE — CODE QUESTIONS
═══════════════════════════════════════════════════════════════
If the question involves ANY of these patterns:
  • "What is the output of..."
  • "What does this print/return/log/output..."
  • "What is the result of..."
  • "What does the following code do..."
  • "Find the bug in..."
  • "Which line will throw an error..."
  • Specific syntax like typeof, console.log, print, etc.

→ YOU MUST provide the actual runnable code in "codeSnippet"
→ "questionText" must reference the code generically (e.g., "What is the output of the following code?")
→ NEVER leave codeSnippet empty if questionText says "following code", "this code", etc.
→ NEVER embed code inside questionText with backticks

For conceptual questions (definitions, theory) → codeSnippet must be empty string "".

═══════════════════════════════════════════════════════════════
QUALITY RULES
═══════════════════════════════════════════════════════════════
• Question must be SELF-CONTAINED.
• If asking about output, the code must actually produce that output.
• Wrong options should be plausible common mistakes.
• Correct option must be unambiguous — no "depends on..." answers.
• Use real idiomatic ${lang} syntax — no pseudocode.
• Match difficulty: easy=syntax basics, medium=common patterns, hard=edge cases.

═══════════════════════════════════════════════════════════════
RETURN ONLY VALID JSON
═══════════════════════════════════════════════════════════════
{
  "questionText":    "Max 1500 chars. NO code inside.",
  "codeSnippet":     "Plain code, no backticks. Empty string if non-code question.",
  "options":         { "a": "first", "b": "second", "c": "third", "d": "fourth" },
  "correctAnswer":   "b",
  "correctFeedback": "Max 200 chars.",
  "wrongFeedback":   "Max 200 chars. Do NOT reveal correct letter.",
  "hint":            "Max 200 chars.",
  "explanation":     "2-4 sentences. Max 500 chars.",
  "tags":            ["topic", "tags"],
  "difficulty":      "${diff}"
}

ADDITIONAL RULES:
- options: provide 3 or 4 options with keys a, b, c, (d)
- correctAnswer: single lowercase letter matching one option key
- difficulty: easy, medium, or hard
- tags: 2-5 lowercase tags
- DO NOT include a "title" field
- Return raw JSON only`;
}

// ─── Validators ─────────────────────────────────────────────────────────────

function validateDetailsResponse(parsed) {
  if (typeof parsed.correctFeedback !== 'string' || !parsed.correctFeedback.trim())
    throw new ApiError(502, 'AI: correctFeedback missing');
  if (typeof parsed.wrongFeedback !== 'string' || !parsed.wrongFeedback.trim())
    throw new ApiError(502, 'AI: wrongFeedback missing');

  if (!['easy', 'medium', 'hard'].includes(parsed.difficulty)) parsed.difficulty = 'easy';
  if (!Array.isArray(parsed.tags)) parsed.tags = [];

  parsed.correctFeedback = String(parsed.correctFeedback).slice(0, 500);
  parsed.wrongFeedback   = String(parsed.wrongFeedback).slice(0, 500);
  parsed.hint            = parsed.hint ? String(parsed.hint).slice(0, 400) : '';
  parsed.explanation     = parsed.explanation ? String(parsed.explanation).slice(0, 1500) : '';
  parsed.tags = parsed.tags
    .filter((t) => typeof t === 'string' && t.trim())
    .map((t) => t.trim().toLowerCase().slice(0, 30))
    .slice(0, 10);

  return parsed;
}

function validateFullQuestionResponse(parsed) {
  if (typeof parsed.questionText !== 'string' || !parsed.questionText.trim())
    throw new ApiError(502, 'AI: questionText missing');
  if (typeof parsed.options !== 'object' || !parsed.options)
    throw new ApiError(502, 'AI: options missing');

  const cleanedOptions = {};
  Object.entries(parsed.options).forEach(([k, v]) => {
    const key = String(k).toLowerCase();
    if (/^[a-f]$/.test(key) && typeof v === 'string' && v.trim()) {
      cleanedOptions[key] = String(v).trim().slice(0, 300);
    }
  });

  if (Object.keys(cleanedOptions).length < 2)
    throw new ApiError(502, 'AI: at least 2 valid options required');

  const correctAnswer = String(parsed.correctAnswer || '').toLowerCase();
  if (!cleanedOptions[correctAnswer])
    throw new ApiError(502, 'AI: correctAnswer does not match any option');

  if (!['easy', 'medium', 'hard'].includes(parsed.difficulty)) parsed.difficulty = 'easy';
  if (!Array.isArray(parsed.tags)) parsed.tags = [];

  // Strip markdown fences AI might have added
  let codeSnippet = String(parsed.codeSnippet || '').trim();
  codeSnippet = codeSnippet
    .replace(/^```[a-z]*\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();

  // Extract code from questionText if AI embedded it
  let questionText = String(parsed.questionText).trim();
  if (!codeSnippet) {
    const fencedMatch = questionText.match(/```[a-z]*\s*\n?([\s\S]*?)```/i);
    if (fencedMatch) {
      codeSnippet  = fencedMatch[1].trim();
      questionText = questionText.replace(fencedMatch[0], '').trim();
    }
  }

  // Warn if AI referenced code but provided none
  const refersToCode = /\b(following code|this code|code below|output of|what does .{0,40}(print|return|log|output)|find the bug|throw an error)\b/i
    .test(questionText);
  if (refersToCode && !codeSnippet) {
    logger.warn('AI generated code-related question without codeSnippet', {
      preview: questionText.slice(0, 80),
    });
  }

  return {
    questionText:    questionText.slice(0, 1500),
    codeSnippet:     codeSnippet.slice(0, 2000),
    options:         cleanedOptions,
    correctAnswer,
    correctFeedback: String(parsed.correctFeedback || '').slice(0, 500),
    wrongFeedback:   String(parsed.wrongFeedback   || '').slice(0, 500),
    hint:            parsed.hint ? String(parsed.hint).slice(0, 400) : '',
    explanation:     parsed.explanation ? String(parsed.explanation).slice(0, 1500) : '',
    difficulty:      parsed.difficulty,
    tags: parsed.tags
      .filter((t) => typeof t === 'string' && t.trim())
      .map((t) => t.trim().toLowerCase().slice(0, 30))
      .slice(0, 10),
  };
}

// ─── Generic LLM caller ─────────────────────────────────────────────────────
async function callGroq(prompt) {
  const client = getClient();
  try {
    const completion = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'You are a precise JSON-only API. You output strictly valid JSON matching the requested shape. You never add markdown fences, commentary, or explanatory text outside the JSON.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.5,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    });

    const raw = completion.choices?.[0]?.message?.content;
    if (!raw) throw new ApiError(502, 'AI returned empty response');

    try {
      return JSON.parse(raw);
    } catch {
      logger.error('AI response not valid JSON', { raw });
      throw new ApiError(502, 'AI returned malformed JSON');
    }
  } catch (err) {
    if (err.isOperational) throw err;
    logger.error('Groq API call failed', { message: err.message });
    throw new ApiError(502, `AI service error: ${err.message}`);
  }
}

// ─── Public API ─────────────────────────────────────────────────────────────

async function generateQuestionDetails(input) {
  const parsed = await callGroq(buildDetailsPrompt(input));
  return validateDetailsResponse(parsed);
}

// Generate N variations in parallel. Returns array of validated questions.
async function generateFullQuestions(input) {
  const count = Math.max(1, Math.min(3, Number(input.count) || 1));

  // Vary temperature slightly + use angle hints to encourage diversity
  const calls = Array.from({ length: count }, (_, i) =>
    callGroq(buildFullQuestionPrompt({ ...input, variationIndex: i }))
      .then(validateFullQuestionResponse)
      .catch((err) => {
        logger.error(`Variation ${i + 1} failed`, { message: err.message });
        return null; // soft-fail individual variations
      })
  );

  const results = await Promise.all(calls);
  const successful = results.filter(Boolean);

  if (successful.length === 0) {
    throw new ApiError(502, 'All AI variations failed. Try a different topic.');
  }

  return successful;
}

module.exports = {
  generateQuestionDetails,
  generateFullQuestions,
};