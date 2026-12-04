import { v2 as cloudinary } from 'cloudinary';
import logger from '../utils/logger.js';

// Initialize Cloudinary
let initialized = false;

function initializeCloudinary() {
  if (initialized) return;
  initialized = true;
  
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  
  logger.info('Image Upload Service Initialization (Cloudinary)');
  logger.info(`Cloud Name: ${cloudName ? 'CONFIGURED' : 'NOT CONFIGURED'}`);
  
  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret
    });
  }
}

const BASE64_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validate base64 image data URI strictly (blocks remote URLs / SSRF and non-image payloads like SVG/HTML)
 */
export function isValidBase64Image(input) {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  const match = BASE64_IMAGE_RE.exec(trimmed);
  if (!match) return false;
  const approxBytes = Math.floor((match[2].length * 3) / 4);
  return approxBytes > 0 && approxBytes <= MAX_IMAGE_BYTES;
}

/**
 * Upload image to Cloudinary
 * @param {string} base64Image - Base64 encoded image data URI
 * @returns {Promise<{success: boolean, url?: string, error?: string}>}
 */
export async function uploadImage(base64Image) {
  initializeCloudinary();

  if (!isValidBase64Image(base64Image)) {
    logger.warn('Rejected invalid image upload payload (expected JPEG/PNG/WebP/GIF base64 data URI)');
    return { success: false, error: 'Invalid image format or size' };
  }
  
  if (!process.env.CLOUDINARY_CLOUD_NAME) {
    logger.warn('Image upload skipped - Cloudinary not configured');
    return { success: false, error: 'Image upload not configured' };
  }
  
  try {
    logger.debug('Uploading image to Cloudinary');
    const startTime = Date.now();
    
    const result = await cloudinary.uploader.upload(base64Image.trim(), {
      folder: 'ssg-innovoice',
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
      transformation: [
        { width: 1200, height: 1200, crop: 'limit' },
        { quality: 'auto:good' },
        { fetch_format: 'auto' }
      ]
    });
    
    const elapsed = Date.now() - startTime;
    logger.info(`Image uploaded successfully in ${elapsed}ms`, { url: result.secure_url });
    
    return { success: true, url: result.secure_url };
  } catch (error) {
    logger.error('Image upload failed', { error: error.message });
    return { success: false, error: error.message };
  }
}

export default { uploadImage };
