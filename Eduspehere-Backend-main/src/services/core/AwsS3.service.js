import config from '@/config/app.config.js';
import { s3Client } from '@/config/aws.config.js';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { CustomError } from './CustomResponse.js';

export class AwsS3Service {
  static async uploadBufferAtKey(fileBuffer, fileType, filePath, options = {}) {
    try {
      const params = {
        Bucket: config.AWS.S3.BUCKET_NAME,
        Key: filePath,
        Body: fileBuffer,
        ContentType: fileType,
        ...(options.cacheControl ? { CacheControl: options.cacheControl } : {}),
        ...(options.contentDisposition
          ? { ContentDisposition: options.contentDisposition }
          : {}),
      };
      await s3Client.send(new PutObjectCommand(params));
      return `https://${config.AWS.S3.BUCKET_NAME}.s3.${config.AWS.S3.REGION}.amazonaws.com/${filePath}`;
    } catch (error) {
      throw new CustomError(error.message, 500);
    }
  }

  /**
   * Uploads a file to AWS S3
   *
   * @param {string} originalFileName - The original name of the file
   * @param {Buffer} fileBuffer - The file buffer to upload
   * @param {string} fileType - The type of the file
   * @param {string} folderName - The folder name to upload the file to
   * @returns {Promise<Object>} - A result object indicating success or failure
   */
  static async uploadFileToS3(
    originalFileName,
    fileBuffer,
    fileType,
    folderName = config.AWS.S3.USER_PROFILE_IMAGE_FOLDER,
  ) {
    try {
      // Get the file extension
      const fileExtension = originalFileName.split('.').pop();

      // Generate a random filename
      const randomFileName = `${originalFileName
        .split('.')[0]
        .replaceAll(' ', '_')}_${Date.now()}.${fileExtension}`;

      const filePath = `${folderName}/${randomFileName}`; // Specify the path of the file in the bucket

      const params = {
        Bucket: config.AWS.S3.BUCKET_NAME,
        Key: filePath,
        Body: fileBuffer,
        ContentType: fileType,
      };

      const putCommand = new PutObjectCommand(params);

      await s3Client.send(putCommand);

      const fileUrl = `https://${config.AWS.S3.BUCKET_NAME}.s3.${config.AWS.S3.REGION}.amazonaws.com/${folderName}/${randomFileName}`;

      return fileUrl;
    } catch (error) {
      throw new CustomError(error.message, 500);
    }
  }

  /**
   * Deletes a file from AWS S3
   *
   * @param {string} fileUrl - The URL of the file to delete
   * @returns {Promise<Object>} - A result object indicating success or failure
   */
  static async deleteFileFromS3(fileUrl, folderName = config.AWS.S3.USER_PROFILE_IMAGE_FOLDER) {
    try {
      if (!fileUrl) {
        throw new CustomError('File URL is required', 400);
      }

      const fileName = fileUrl.split('/').slice(-1)[0];

      const params = {
        Bucket: config.AWS.S3.BUCKET_NAME,
        Key: `${folderName}/${fileName}`,
      };

      const deleteCommand = new DeleteObjectCommand(params);

      await s3Client.send(deleteCommand);

      return 'File deleted successfully';
    } catch (error) {
      throw new CustomError(error.message);
    }
  }
}
