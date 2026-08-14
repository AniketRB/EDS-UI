import multerConfig from '@/config/multer.config.js';
import { CommonController } from '@/controllers/common/App.controller.js';
import { DocumentVaultController } from '@/controllers/students/DocumentVault.controller.js';
import {
  higherOrderUserDataValidation,
  validateRequestParams,
} from '@/middlewares/validation.middleware.js';
import { ValidationSchema } from '@/schema/validation.schema.js';
import { FILE_KEYS, SUPPORTED_FILE_TYPES } from '@/utils/constants/app.constant.js';
import { Router } from 'express';

const router = Router();

/**
 * Get All Student Documents
 * Route: /api/v1/students/documents
 * Method: GET
 * Description: Get all documents for authenticated student
 * Access: Private (Student)
 */
router.get('/', DocumentVaultController.getStudentDocuments);

/**
 * Get Student Documents by Student ID (Admin/Faculty access)
 * Route: /api/v1/students/documents/:studentId
 * Method: GET
 * Description: Get all documents for a specific student
 * Access: Private (Admin/Faculty)
 * Parameters:
 * - studentId: number
 * - page: number (default: 1)
 * - limit: number (default: 20)
 * - search: string (optional)
 * - document_type: string (optional)
 */
router.get(
  '/:studentId',
  validateRequestParams(ValidationSchema.studentIdSchema),
  DocumentVaultController.getDocumentsByStudentId,
);

/**
 * Get Single Document
 * Route: /api/v1/students/documents/single/:documentId
 * Method: GET
 * Description: Get a specific document by ID
 * Access: Private
 * Parameters:
 * - documentId: number
 */
router.get(
  '/single/:documentId',
  validateRequestParams(ValidationSchema.documentIdSchema),
  DocumentVaultController.getDocumentById,
);

/**
 * Upload Student Document
 * Route: /api/v1/students/documents/upload
 * Method: POST
 * Description: Upload a new document for student
 * Access: Private (Student/Admin/Faculty)
 * Body:
 * - student_id: number (optional for students, required for admin/faculty)
 * - document_title: string
 * - document_description: string (optional)
 * - document_type: string
 * - file: multipart file
 *
 * NOTE: Implementation left for user
 */
router.post(
  '/upload',
  multerConfig.single(FILE_KEYS.DOCUMENT),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.DOCUMENT,
    fileTypeGroup: SUPPORTED_FILE_TYPES.DOCUMENT,
    fileOptions: {
      compress: false,
    },
  }),
  higherOrderUserDataValidation(ValidationSchema.uploadDocumentSchema),
  DocumentVaultController.uploadDocument,
);

/**
 * Update Document
 * Route: /api/v1/students/documents/:documentId
 * Method: PUT
 * Description: Update document details (not file)
 * Access: Private
 * Parameters:
 * - documentId: number
 * Body:
 * - document_title: string (optional)
 * - document_description: string (optional)
 * - document_type: string (optional)
 */
router.put(
  '/:documentId',
  validateRequestParams(ValidationSchema.documentIdSchema),
  higherOrderUserDataValidation(ValidationSchema.updateDocumentSchema),
  DocumentVaultController.updateDocument,
);

/**
 * Replace Document File
 * Route: /api/v1/students/documents/:documentId/replace
 * Method: PUT
 * Description: Replace document file
 * Access: Private
 * Parameters:
 * - documentId: number
 * Body:
 * - file: multipart file
 */
router.put(
  '/:documentId/replace',
  multerConfig.single(FILE_KEYS.DOCUMENT),
  CommonController.handleUploadFile({
    fieldName: FILE_KEYS.DOCUMENT,
    fileTypeGroup: SUPPORTED_FILE_TYPES.DOCUMENT,
    fileOptions: {
      compress: false,
    },
  }),
  validateRequestParams(ValidationSchema.documentIdSchema),
  DocumentVaultController.replaceDocumentFile,
);

/**
 * Delete Document
 * Route: /api/v1/students/documents/:documentId
 * Method: DELETE
 * Description: Delete a document
 * Access: Private
 * Parameters:
 * - documentId: number
 */
router.delete(
  '/:documentId',
  validateRequestParams(ValidationSchema.documentIdSchema),
  DocumentVaultController.deleteDocument,
);

/**
 * Get Document Types
 * Route: /api/v1/students/documents/types/list
 * Method: GET
 * Description: Get all available document types
 * Access: Private
 */
router.get('/types/list', DocumentVaultController.getDocumentTypes);

/**
 * Get Document Statistics
 * Route: /api/v1/students/documents/stats
 * Method: GET
 * Description: Get document statistics for authenticated student
 * Access: Private (Student)
 */
router.get('/stats', DocumentVaultController.getDocumentStats);

/**
 * Download Document
 * Route: /api/v1/students/documents/:documentId/download
 * Method: GET
 * Description: Download document file
 * Access: Private
 * Parameters:
 * - documentId: number
 */
router.get(
  '/:documentId/download',
  validateRequestParams(ValidationSchema.documentIdSchema),
  DocumentVaultController.downloadDocument,
);

export default router;
