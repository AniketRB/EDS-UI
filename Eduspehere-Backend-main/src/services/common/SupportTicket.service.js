import { prisma } from '@/config/app.config.js';
import { CustomError } from '../core/CustomResponse.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';

export class SupportTicketService {
  /**
   * @description Create support ticket
   * @param {Object} data - support ticket data
   * @param {number} data.id - user ID
   * @param {string} data.fullName - full name
   * @param {string} data.email - email address
   * @param {string} data.phoneNumber - phone number
   * @param {string} data.category - support category
   * @param {string} data.severity - severity level
   * @param {string} data.subject - subject
   * @param {string} data.description - issue description
   * @param {boolean} data.isStudent - is student
   * @returns {Promise<Object>}
   */
  static async createSupportTicket(data) {
    try {
      const supportTicket = await prisma.supportTicket.create({
        data: {
          subject: data.subject,
          category: data.category,
          priority: data.severity?.toUpperCase(),
          subject: data.subject,
          description: data.description,
          userType: data.isStudent ? USER_TYPES.STUDENT : USER_TYPES.USER,
          ...(data.isStudent
            ? {
                student: {
                  connect: {
                    student_id: data.id,
                  },
                },
              }
            : {
                user: {
                  connect: {
                    user_role_id: data.id,
                  },
                },
              }),
        },
      });
      return supportTicket;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
