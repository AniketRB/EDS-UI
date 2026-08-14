import config from '@/config/app.config.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { SUPPORTED_FILE_TYPES } from '@/utils/constants/app.constant.js';
import sharp from 'sharp';
import fs from 'fs';

const defaultFileOptions = {
  compress: true,
  quality: 60,
  folderName: config.AWS.S3.USER_PROFILE_IMAGE_FOLDER,
};

export class CommonController {
  /**
   * @description Upload a file (single/multiple) to Supabase Storage
   * @param {string} fieldName - The name of the field to upload
   * @returns {Function} Middleware function
   */
  static handleUploadFile({
    fieldName,
    fileTypeGroup = SUPPORTED_FILE_TYPES.IMAGE,
    fileOptions = defaultFileOptions,
    required = true,
  }) {
    return async (req, res, next) => {
      try {
        fileOptions = { ...defaultFileOptions, ...fileOptions };

        if (!req.files) req.files = {};

        let uploadedFiles = req.files[fieldName] || req.file;

        // Handle absence
        if (!uploadedFiles) {
          if (!required) return next();
          throw new CustomError(`${fieldName} file is required`, 400);
        }

        // Normalize to array
        const fileArray = Array.isArray(uploadedFiles) ? uploadedFiles : [uploadedFiles];

        const processedFiles = [];

        for (const fileItem of fileArray) {
          const originalFileName = fileItem.originalname;
          const fileBuffer = fileItem.buffer || fs.readFileSync(fileItem.path);
          const fileType = fileItem.mimetype;

          const supportedTypes = fileTypeGroup.types;
          if (
            !supportedTypes ||
            (!supportedTypes.includes(fileType) && !supportedTypes.includes('*'))
          ) {
            throw new CustomError(fileTypeGroup.message, 415);
          }

          if (fileItem.size > fileTypeGroup.sizeLimit) {
            throw new CustomError(fileTypeGroup.message, 415);
          }

          let finalBuffer = fileBuffer;
          if (fileOptions.compress) {
            finalBuffer = await this.compressImage(fileBuffer, {
              quality: fileOptions.quality,
              format: fileOptions.format,
            });
          }

          const fileUrl = await AwsS3Service.uploadFileToS3(
            originalFileName,
            finalBuffer,
            fileType,
            fileOptions.folderName,
          );

          processedFiles.push({
            url: fileUrl,
            originalName: originalFileName,
            type: fileType,
          });
        }

        // Return as array if input was array, else object
        req.files[fieldName] = Array.isArray(uploadedFiles) ? processedFiles : processedFiles[0];

        next();
      } catch (error) {
        console.error('Error uploading file', error);
        return next(error);
      } finally {
        try {
          // Remove temp files
          const filesToClean = Array.isArray(req.files[fieldName])
            ? req.files[fieldName]
            : [req.files[fieldName]];

          for (const file of filesToClean || []) {
            if (file?.path && fs.existsSync(file.path)) {
              fs.unlinkSync(file.path);
            }
          }

          if (req.file?.path && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
          }
        } catch (cleanupError) {
          console.warn('File cleanup error:', cleanupError.message);
        }
      }
    };
  }

  /**
   * Compress and resize an image buffer using sharp
   * @param {Buffer} buffer - Original image buffer
   * @param {Object} options - Compression options
   * @param {number} [options.width] - Resize width (optional)
   * @param {number} [options.quality=80] - JPEG/WebP quality (default: 80)
   * @param {string} [options.format='jpeg'] - Output format ('jpeg' | 'png' | 'webp')
   * @returns {Promise<Buffer>} Compressed image buffer
   */
  static async compressImage(buffer, options = {}) {
    const {
      width = null,
      quality = 80,
      format = 'jpeg', // default to jpeg
    } = options;

    let image = sharp(buffer);

    if (width) {
      image = image.resize({ width });
    }

    switch (format) {
      case 'png':
        image = image.png({ quality });
        break;
      case 'webp':
        image = image.webp({ quality });
        break;
      default:
        image = image.jpeg({ quality });
    }

    return await image.toBuffer();
  }
}
