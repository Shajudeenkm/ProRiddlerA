// \server\src\config\cloudinary.js

const cloudinary = require('cloudinary').v2;
const env        = require('./env');

// ─── Only configure if credentials present ────────────
if (env.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key:    env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

// ─── Upload helper (from buffer) ─────────────────────
function uploadToCloudinary(buffer, options = {}) {
  if (!env.cloudinary.enabled) {
    return Promise.reject(
      new Error('Cloudinary is not configured. Add CLOUDINARY_* vars to .env')
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder:        options.folder         || 'proriddler/avatars',
        public_id:     options.public_id      || undefined,
        overwrite:     options.overwrite      ?? true,
        resource_type: 'image',
        transformation: options.transformation || [
          { width: 300, height: 300, crop: 'fill', gravity: 'face' },
          { quality: 'auto', fetch_format: 'webp' },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

// ─── Delete helper ────────────────────────────────────
function deleteFromCloudinary(publicId) {
  if (!env.cloudinary.enabled) return Promise.resolve();
  return cloudinary.uploader.destroy(publicId);
}

// ─── Extract public_id from Cloudinary URL ────────────
// e.g. https://res.cloudinary.com/.../upload/v123/proriddler/avatars/userId.webp
//  → proriddler/avatars/userId
function extractPublicId(url) {
  if (!url || !url.includes('cloudinary.com')) return null;
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/);
  return match ? match[1] : null;
}

module.exports = {
  cloudinary,
  uploadToCloudinary,
  deleteFromCloudinary,
  extractPublicId,
};