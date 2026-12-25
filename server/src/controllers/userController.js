// server/src/controllers/userController.js

const User          = require('../models/User');
const Notification  = require('../models/Notification');
const ApiError      = require('../utils/apiError');
const ApiResponse   = require('../utils/apiResponse');
const asyncHandler  = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const {
  uploadToCloudinary,
  deleteFromCloudinary,
  extractPublicId,
} = require('../config/cloudinary');

// ═════════════════════════════════════════════════════
//  PATCH /users/me — update own profile (name, bio + graduate fields)
// ═════════════════════════════════════════════════════
const updateMyProfile = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');

  const allowed = ['name', 'bio', 'seekingEmployment', 'targetField', 'experience'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  Object.assign(req.user, updates);
  await req.user.save();

  res.json(new ApiResponse(200, { user: req.user }, 'Profile updated'));
});

// ═════════════════════════════════════════════════════
//  PATCH /users/me/email — update own email (password required)
// ═════════════════════════════════════════════════════
const updateMyEmail = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');

  const { newEmail, currentPassword } = req.body;
  const normalizedEmail = newEmail.trim().toLowerCase();

  // 1. Get user with password field for verification
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) throw new ApiError(404, 'User not found');

  // 2. Verify current password
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(401, 'Incorrect password');
  }

  // 3. Check if email is the same as current
  if (normalizedEmail === user.email.toLowerCase()) {
    throw new ApiError(400, 'New email is the same as current email');
  }

  // 4. Check if email is already in use
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'This email is already in use by another account');
  }

  // 5. Update email + reset verification
  user.email           = normalizedEmail;
  user.isEmailVerified = false;
  await user.save();

  res.json(new ApiResponse(200, { user }, 'Email updated successfully'));
});

// ═════════════════════════════════════════════════════
//  POST /users/avatar — upload profile image
// ═════════════════════════════════════════════════════
const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'No image file provided');
  }

  const userId = req.user._id.toString();

  // Delete old avatar if exists
  if (req.user.avatarUrl) {
    const publicId = extractPublicId(req.user.avatarUrl);
    if (publicId) {
      await deleteFromCloudinary(publicId).catch(() => {});
    }
  }

  // Upload new avatar
  const result = await uploadToCloudinary(req.file.buffer, {
    folder: `pro-riddler/avatars/${userId}`,
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'face' },
      { quality: 'auto:good' },
    ],
  });

  req.user.avatarUrl = result.secure_url;
  await req.user.save();

  res.json(new ApiResponse(200, { user: req.user }, 'Avatar uploaded'));
});

// ═════════════════════════════════════════════════════
//  DELETE /users/avatar — remove profile image
// ═════════════════════════════════════════════════════
const deleteAvatar = asyncHandler(async (req, res) => {
  if (!req.user.avatarUrl) {
    throw new ApiError(400, 'No avatar to remove');
  }

  const publicId = extractPublicId(req.user.avatarUrl);
  if (publicId) {
    await deleteFromCloudinary(publicId).catch(() => {});
  }

  req.user.avatarUrl = '';
  await req.user.save();

  res.json(new ApiResponse(200, { user: req.user }, 'Avatar removed'));
});

// ═════════════════════════════════════════════════════
//  GET /users/me — get current user profile
// ═════════════════════════════════════════════════════
const getMe = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');
  res.json(new ApiResponse(200, { user: req.user }));
});

// ═════════════════════════════════════════════════════
//  GET /users/:id — get public user profile (admin only)
// ═════════════════════════════════════════════════════
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-passwordHash -refreshTokens -loginAttempts -lockUntil');
  if (!user) throw new ApiError(404, 'User not found');
  res.json(new ApiResponse(200, { user }));
});

// ═════════════════════════════════════════════════════
//  GET /users — list users (admin only)
// ═════════════════════════════════════════════════════
const listUsers = asyncHandler(async (req, res) => {
  const { role, search, page = 1, limit = 20 } = sanitizeQuery(req.query);
  const query = { isActive: true };
  if (role) query.role = role;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(query)
    .select('-passwordHash -refreshTokens -loginAttempts -lockUntil')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await User.countDocuments(query);

  res.json(new ApiResponse(200, {
    users,
    pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
  }));
});

// ═════════════════════════════════════════════════════
//  PATCH /users/:id — admin update user
// ═════════════════════════════════════════════════════
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');

  const allowed = ['name', 'role', 'isActive', 'isEmailVerified', 'college', 'teacher', 'independentTeacher', 'loginAttempts', 'lockUntil'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  Object.assign(user, updates);
  await user.save();

  res.json(new ApiResponse(200, { user }, 'User updated'));
});

// ═════════════════════════════════════════════════════
//  DELETE /users/:id — admin delete user (soft delete)
// ═════════════════════════════════════════════════════
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');

  user.isActive = false;
  await user.save();

  res.json(new ApiResponse(200, { user }, 'User deactivated'));
});

module.exports = {
  updateMyProfile,
  updateMyEmail,
  uploadAvatar,
  deleteAvatar,
  getMe,
  getUserById,
  listUsers,
  updateUser,
  adminUpdateUser: updateUser,  // alias for admin route
  deleteUser,
  adminDeleteUser: deleteUser,  // alias for admin route
  adminRequestEmailChange: asyncHandler(async (req, res) => {
    // Placeholder - admin email change request
    throw new ApiError(501, 'Not implemented');
  }),
};