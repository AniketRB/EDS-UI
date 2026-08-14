import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class DocumentVaultService {
  /**
   * Get student documents with pagination and filtering
   * @param {Object} params
   * @param {number} params.studentId
   * @param {number} params.page
   * @param {number} params.limit
   * @param {string} params.search
   * @param {string} params.documentType
   * @returns {Promise<Object>}
   */
  static async getStudentDocuments(params) {
    try {
      const { studentId } = params;

      const documents = await prisma.studentDocuments.findMany({
        where: {
          student_id: studentId,
        },
        select: {
          document_id: true,
          document_title: true,
          document_description: true,
          document_type: true,
          document_url: true,
          created_at: true,
          updated_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      });

      return documents;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get single document by ID
   * @param {number} documentId
   * @param {number} studentId - for authorization check
   * @returns {Promise<Object>}
   */
  static async getDocumentById(documentId, studentId = null) {
    try {
      const where = { document_id: documentId };

      // If studentId provided, ensure document belongs to student
      if (studentId) {
        where.student_id = studentId;
      }

      const document = await prisma.studentDocuments.findFirst({
        where,
        select: {
          document_id: true,
          student_id: true,
          document_title: true,
          document_description: true,
          document_type: true,
          document_url: true,
          created_at: true,
          updated_at: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
            },
          },
        },
      });

      if (!document) {
        throw new CustomError('Document not found', 404);
      }

      return document;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Create new document
   * @param {Object} data - document data
   * @param {number} data.studentId - student ID
   * @param {string} data.documentTitle - document title
   * @param {string} data.documentDescription - document description
   * @param {string} data.documentType - document type
   * @param {string} data.documentUrl - document URL
   * @returns {Promise<Object>}
   */
  static async createDocument(data) {
    try {
      const document = await prisma.studentDocuments.create({
        data: {
          student_id: data.studentId,
          document_title: data.documentTitle,
          document_description: data.documentDescription,
          document_type: data.documentType,
          document_url: data.documentUrl,
        },
      });

      return document;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Update document metadata
   * @param {number} documentId
   * @param {Object} updateData
   * @param {number} studentId - for authorization check
   * @returns {Promise<Object>}
   */
  static async updateDocument(documentId, updateData, studentId = null) {
    try {
      // First check if document exists and belongs to student
      const existingDoc = await this.getDocumentById(documentId, studentId);

      const updatedDocument = await prisma.studentDocuments.update({
        where: { document_id: documentId },
        data: {
          ...updateData,
          updated_at: new Date(),
        },
        select: {
          document_id: true,
          document_title: true,
          document_description: true,
          document_type: true,
          document_url: true,
          created_at: true,
          updated_at: true,
        },
      });

      return updatedDocument;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Document not found', 404);
      }
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Delete document
   * @param {number} documentId
   * @param {number} studentId - for authorization check
   * @returns {Promise<Object>}
   */
  static async deleteDocument(documentId, studentId = null) {
    try {
      // First check if document exists and belongs to student
      const existingDoc = await this.getDocumentById(documentId, studentId);

      await prisma.studentDocuments.delete({
        where: { document_id: documentId },
      });

      return {
        message: 'Document deleted successfully',
        document_url: existingDoc.document_url, // Return URL for file cleanup
      };
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Document not found', 404);
      }
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get available document types
   * @returns {Promise<Array>}
   */
  static async getDocumentTypes() {
    try {
      // Get distinct document types from existing documents
      const types = await prisma.studentDocuments.findMany({
        select: {
          document_type: true,
        },
        distinct: ['document_type'],
      });

      // Predefined common document types
      const commonTypes = [
        'Academic Certificate',
        'Identity Proof',
        'Address Proof',
        'Medical Certificate',
        'Character Certificate',
        'Migration Certificate',
        'Transfer Certificate',
        'Mark Sheet',
        'Degree Certificate',
        'Experience Certificate',
        'Other',
      ];

      // Combine and deduplicate
      const allTypes = [
        ...commonTypes,
        ...types.map((t) => t.document_type).filter((type) => !commonTypes.includes(type)),
      ];

      return allTypes.map((type) => ({ value: type, label: type }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Update document file URL (for file replacement)
   * @param {number} documentId
   * @param {string} newUrl
   * @param {number} studentId - for authorization check
   * @returns {Promise<Object>}
   */
  static async updateDocumentFile(documentId, newUrl, studentId = null) {
    try {
      // First check if document exists and belongs to student
      const existingDoc = await this.getDocumentById(documentId, studentId);

      const updatedDocument = await prisma.studentDocuments.update({
        where: { document_id: documentId },
        data: {
          document_url: newUrl,
          updated_at: new Date(),
        },
        select: {
          document_id: true,
          document_title: true,
          document_description: true,
          document_type: true,
          document_url: true,
          created_at: true,
          updated_at: true,
        },
      });

      return {
        document: updatedDocument,
        oldUrl: existingDoc.document_url, // Return old URL for cleanup
      };
    } catch (error) {
      if (error.code === 'P2025') {
        throw new CustomError('Document not found', 404);
      }
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  /**
   * Get documents stats for student
   * @param {number} studentId
   * @returns {Promise<Object>}
   */
  static async getDocumentStats(studentId) {
    try {
      const [totalCount, typeStats] = await Promise.all([
        prisma.studentDocuments.count({
          where: { student_id: studentId },
        }),
        prisma.studentDocuments.groupBy({
          by: ['document_type'],
          where: { student_id: studentId },
          _count: {
            document_type: true,
          },
        }),
      ]);

      return {
        totalDocuments: totalCount,
        documentsByType: typeStats.map((stat) => ({
          type: stat.document_type,
          count: stat._count.document_type,
        })),
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }
}
