// client/src/utils/cropImage.js

// ════════════════════════════════════════════════════
//  getCroppedImg
//  Takes a data-URL (from FileReader) + the pixel area
//  selected by react-easy-crop, returns a Blob (JPEG).
//
//  Usage:
//    const blob = await getCroppedImg(imageSrc, croppedAreaPixels);
//    const formData = new FormData();
//    formData.append('avatar', blob, 'avatar.jpg');
// ════════════════════════════════════════════════════

export async function getCroppedImg(imageSrc, croppedAreaPixels, quality = 0.9) {
  // 1. Load the source image into an HTMLImageElement
  const image = await loadImage(imageSrc);

  // 2. Create an off-screen canvas sized to the cropped area
  const canvas  = document.createElement('canvas');
  const ctx     = canvas.getContext('2d');

  canvas.width  = croppedAreaPixels.width;
  canvas.height = croppedAreaPixels.height;

  // 3. Draw only the cropped region of the source image
  ctx.drawImage(
    image,
    croppedAreaPixels.x,       // source x
    croppedAreaPixels.y,       // source y
    croppedAreaPixels.width,   // source width
    croppedAreaPixels.height,  // source height
    0,                         // dest x
    0,                         // dest y
    croppedAreaPixels.width,   // dest width
    croppedAreaPixels.height   // dest height
  );

  // 4. Export canvas as JPEG Blob
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob failed'));
      },
      'image/jpeg',
      quality
    );
  });
}

// ─── Helper: load image from data-URL ────────────────
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img  = new Image();
    img.onload  = () => resolve(img);
    img.onerror = (err) => reject(err);
    // Allow cross-origin images (Cloudinary URLs etc.)
    img.crossOrigin = 'anonymous';
    img.src = src;
  });
}