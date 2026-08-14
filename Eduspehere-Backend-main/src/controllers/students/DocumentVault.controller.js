import { APIResponse } from '@/services/core/CustomResponse.js';
import { DocumentVaultService } from '@/services/v1/students/DocumentVault.service.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';
import { FILE_KEYS } from '@/utils/constants/app.constant.js';

export class DocumentVaultController {
  /**
   * Get all documents for authenticated student
   */
  static async getStudentDocuments(req, res) {
    try {
      // Use student ID from authenticated user
      const studentId = req.user.studentId || req.user.id;

      const data = await DocumentVaultService.getStudentDocuments({
        studentId,
      });

      return APIResponse.success(res, data, 'Documents fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get documents by student ID (Admin/Faculty access)
   */
  static async getDocumentsByStudentId(req, res) {
    try {
      const { studentId } = req.params;

      const data = await DocumentVaultService.getStudentDocuments({
        studentId: parseInt(studentId),
      });

      return APIResponse.success(res, data, 'Documents fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get single document by ID
   */
  static async getDocumentById(req, res) {
    try {
      const { documentId } = req.params;

      // Check if user is accessing their own document
      const studentId = req.user.userType === 'Student' ? req.user.studentId || req.user.id : null;

      const data = await DocumentVaultService.getDocumentById(parseInt(documentId), studentId);

      return APIResponse.success(res, data, 'Document fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Update document metadata
   */
  static async updateDocument(req, res) {
    try {
      const { documentId } = req.params;
      const updateData = req.body;

      // Check if user is updating their own document
      const studentId = req.user.userType === 'Student' ? req.user.studentId || req.user.id : null;

      const data = await DocumentVaultService.updateDocument(
        parseInt(documentId),
        updateData,
        studentId,
      );

      return APIResponse.success(res, data, 'Document updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Replace document file
   */
  static async replaceDocumentFile(req, res) {
    try {
      const { documentId } = req.params;

      // Check if file is uploaded
      if (!req.files || !req.files[FILE_KEYS.DOCUMENT]) {
        return APIResponse.error(res, 'No file uploaded', 400);
      }

      // Check if user is updating their own document
      const studentId = req.user.userType === 'Student' ? req.user.studentId || req.user.id : null;

      // Get the uploaded file URL from your file handling system
      const { url: fileUrl } = req.files[FILE_KEYS.DOCUMENT];

      // Update document with new URL
      const result = await DocumentVaultService.updateDocumentFile(
        parseInt(documentId),
        fileUrl,
        studentId,
      );

      // Delete old file from S3
      if (result.oldUrl) {
        try {
          await AwsS3Service.deleteFileFromS3(result.oldUrl);
        } catch (deleteError) {
          console.error('Error deleting old file:', deleteError);
          // Don't fail the request if old file deletion fails
        }
      }

      return APIResponse.success(res, result.document, 'Document file replaced successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Delete document
   */
  static async deleteDocument(req, res) {
    try {
      const { documentId } = req.params;

      // Check if user is deleting their own document
      const studentId = req.user.userType === 'Student' ? req.user.studentId || req.user.id : null;

      const result = await DocumentVaultService.deleteDocument(parseInt(documentId), studentId);

      // Delete file from S3
      if (result.document_url) {
        try {
          await AwsS3Service.deleteFileFromS3(result.document_url);
        } catch (deleteError) {
          console.error('Error deleting file from S3:', deleteError);
          // Don't fail the request if file deletion fails
        }
      }

      return APIResponse.success(res, { message: result.message }, 'Document deleted successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get available document types
   */
  static async getDocumentTypes(req, res) {
    try {
      const data = await DocumentVaultService.getDocumentTypes();

      return APIResponse.success(res, data, 'Document types fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Download document file
   */
  static async downloadDocument(req, res) {
    try {
      const { documentId } = req.params;

      // Check if user can access this document
      const studentId = req.user.userType === 'Student' ? req.user.studentId || req.user.id : null;

      const document = await DocumentVaultService.getDocumentById(parseInt(documentId), studentId);

      if (!document.document_url) {
        return APIResponse.error(res, 'Document file not found', 404);
      }

      // Generate signed URL for download
      const downloadUrl = await AwsS3Service.getSignedUrl(document.document_url);

      return APIResponse.success(
        res,
        {
          downloadUrl,
          fileName: document.document_title,
          documentType: document.document_type,
        },
        'Download URL generated successfully',
      );
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  /**
   * Get document statistics for student
   */
  static async getDocumentStats(req, res) {
    try {
      const studentId = req.user.studentId || req.user.id;

      const data = await DocumentVaultService.getDocumentStats(studentId);

      return APIResponse.success(res, data, 'Document statistics fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  // NOTE: uploadDocument method is intentionally left empty for user implementation
  /**
   * Upload new document (TO BE IMPLEMENTED BY USER)
   */
  static async uploadDocument(req, res, next) {
    try {
      const { url } = req.files[FILE_KEYS.DOCUMENT];
      const { studentId, documentTitle, documentDescription, documentType } = req.body;

      const document = await DocumentVaultService.createDocument({
        studentId,
        documentTitle,
        documentDescription,
        documentType,
        documentUrl: url,
      });

      return APIResponse.success(res, document, 'Document uploaded successfully');
    } catch (error) {
      next(error);
    }
  }
}
