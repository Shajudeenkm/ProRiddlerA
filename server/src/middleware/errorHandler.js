// server/src/middleware/errorHandler.js
const ApiError = require('../utils/apiError');
const logger = require('../utils/logger');
const env = require('../config/env');

const errorHandler = (err, req, res, next) => {
  let error = err;

  // Normalize non-ApiError instances
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message, error.errors || [], err.stack);
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = new ApiError(409, `${field} already exists`);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    error = new ApiError(400, 'Validation failed', messages);
  }

  // Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    error = new ApiError(400, `Invalid ${err.path}: ${err.value}`);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid token');
  }
  if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Token expired');
  }

  // Multer file upload errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      error = new ApiError(400, 'File too large (max 5MB)');
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      error = new ApiError(400, 'Unexpected file field');
    } else {
      error = new ApiError(400, err.message);
    }
  }

  // Log errors
  if (error.statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} → ${error.message}`, {
      stack: error.stack,
      body: req.body,
      user: req.user?._id
    });
  } else if (env.isDev) {
    logger.warn(`${req.method} ${req.originalUrl} → ${error.statusCode}: ${error.message}`);
  }

  const response = {
    success: false,
    message: error.message,
    errors: error.errors,
    ...(env.isDev && { stack: error.stack })
  };

  return res.status(error.statusCode).json(response);
};

module.exports = errorHandler;