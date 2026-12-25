// \server\src\config\multer.js

const multer = require('multer');
const ApiError = require('../utils/apiError');

// Memory storage — buffer goes directly to Cloudinary
// No temp files on disk
const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

  if (!allowed.includes(file.mimetype)) {
    return cb(
      new ApiError(400, 'Invalid file type. Only JPG, PNG, WebP, GIF allowed.'),
      false
    );
  }
  cb(null, true);
}

// Avatar upload: max 5MB
const avatarUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// College logo upload: max 2MB
const logoUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
});

module.exports = { avatarUpload, logoUpload };