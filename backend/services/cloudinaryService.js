import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

// Configure Cloudinary if keys exist
const isCloudinaryConfigured =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  console.log('Cloudinary configuration loaded successfully.');
} else {
  console.log('Cloudinary not configured. Falling back to local storage uploads.');
}

/**
 * Uploads a file to Cloudinary (or returns the local path if Cloudinary is not configured)
 * @param {string} localFilePath - Local temp path of the file
 * @param {string} folder - Folder name in Cloudinary
 * @returns {Promise<{secure_url: string, public_id: string}>}
 */
export const uploadToCloud = async (localFilePath, folder = 'gigshield_deliverables') => {
  try {
    if (!isCloudinaryConfigured) {
      // Local fallback
      return {
        secure_url: localFilePath,
        public_id: `local_${Date.now()}`,
      };
    }

    const result = await cloudinary.uploader.upload(localFilePath, {
      folder,
      resource_type: 'auto', // Detect PDF, Zip, Images automatically
    });

    // Delete local temp file after uploading to cloud
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }

    return {
      secure_url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    console.error('Cloudinary upload error:', error.message);
    throw new Error('Failed to upload deliverable to cloud storage.');
  }
};

/**
 * Deletes a file from Cloudinary (or local disk if fallback was used)
 * @param {string} fileIdOrUrl - Cloudinary public ID or local file path
 */
export const deleteFromCloud = async (fileIdOrUrl) => {
  try {
    if (!isCloudinaryConfigured || fileIdOrUrl.startsWith('uploads/')) {
      if (fs.existsSync(fileIdOrUrl)) {
        fs.unlinkSync(fileIdOrUrl);
      }
      return { result: 'ok' };
    }

    return await cloudinary.uploader.destroy(fileIdOrUrl);
  } catch (error) {
    console.error('Cloudinary deletion error:', error.message);
    // Log error but don't crash the server since it's cleanup
    return null;
  }
};
