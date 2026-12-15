import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'product-images';
const MAX_SIZE_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Compress and resize an image file client-side before uploading.
 * Returns a Blob at max 800×800px, quality 0.8.
 */
export function compressImage(file, maxDim = 800, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Image compression failed'));
        },
        'image/jpeg',
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load image'));
    };

    img.src = url;
  });
}

/**
 * Validate file before upload.
 * @returns {string|null} error message or null if valid
 */
export function validateImageFile(file) {
  if (!file) return 'No file selected';
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, or WebP images are allowed';
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return `Image must be under ${MAX_SIZE_MB}MB`;
  }
  return null;
}

/**
 * Upload a product image to Supabase Storage.
 * Compresses before upload. Returns the public URL.
 *
 * @param {File}   file         - The image file from an <input type="file">
 * @param {string} enterpriseId - Used to namespace the storage path
 * @param {string} productId    - Used as the filename
 * @returns {Promise<string>}   - Public URL of the uploaded image
 */
export async function uploadProductImage(file, enterpriseId, productId) {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  // Compress the image
  const compressed = await compressImage(file);

  // Build a path: enterprise-id/product-id.jpg
  const path = `${enterpriseId}/${productId}.jpg`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, compressed, {
      contentType: 'image/jpeg',
      upsert: true, // overwrite if re-uploading for same product
    });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  // Get the public URL
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Delete a product image from storage.
 * Safe to call even if the image doesn't exist.
 */
export async function deleteProductImage(enterpriseId, productId) {
  const path = `${enterpriseId}/${productId}.jpg`;
  await supabase.storage.from(BUCKET).remove([path]);
}
