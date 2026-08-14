import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class FacultyMappingService {
  /**
   * Get faculty mapping
   * @param {Object} { user, isSuperAdmin }
   * @returns {Object} { facultyMapping }
   */
  static async getFacultyMapping(user, isSuperAdmin) {
    try {
      const facultyMapping = await prisma.facultysubjectmappinginfo.findMany({
        select: {
          subject_mapping_id: true,
          subjectsmappinginfo: {
            select: {
              subject_id: true,
              course_id: true,
              branch_id: true,
              semester_id: true,
              subjectinfo: {
                select: {
                  subject_id: true,
                  subject_name: true,
                  subject_code: true,
                },
              },
            },
          },
          userrolesinfo: {
            select: {
              user_role_id: true,
              user_full_name: true,
            },
          },
        },
        orderBy: {
          subject_mapping_id: 'asc',
        },
      });

      // Group by user_role_id
      const groupedByFaculty = facultyMapping.reduce((acc, item) => {
        const userId = item.userrolesinfo.user_role_id;
        const userName = item.userrolesinfo.user_full_name;

        if (!acc[userId]) {
          acc[userId] = {
            user_role_id: userId,
            user_full_name: userName,
            mappings: [],
          };
        }

        item.subjects = {
          mapping_id: item.subject_mapping_id,
          course_id: item.subjectsmappinginfo.course_id,
          branch_id: item.subjectsmappinginfo.branch_id,
          semester_id: item.subjectsmappinginfo.semester_id,
          subject_id: item.subjectsmappinginfo.subject_id,
          subject_name: item.subjectsmappinginfo.subjectinfo.subject_name,
          subject_code: item.subjectsmappinginfo.subjectinfo.subject_code,
        };

        acc[userId].mappings.push(item.subjects);
        return acc;
      }, {});

      return Object.values(groupedByFaculty);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Assign faculty to subject
   * @param {number} subjectMappingId
   * @param {number} facultyId
   * @returns {Object} { result }
   */
  static async assignFacultyToSubject(subjectMappingId, facultyId) {
    try {
      const result = await prisma.facultysubjectmappinginfo.create({
        data: {
          subjectsmappinginfo: {
            connect: {
              mapping_id: subjectMappingId,
            },
          },
          userrolesinfo: {
            connect: {
              user_role_id: facultyId,
            },
          },
        },
      });
      return result;
    } catch (error) {
      if (error.code === 'P2002') {
        throw new CustomError('Faculty already assigned to this subject', 409);
      } else if (error.code === 'P2025') {
        if (error.meta.cause.includes('subjectmappinginfo')) {
          throw new CustomError('Subject not found', 404);
        } else if (error.meta.cause.includes('userrolesinfo')) {
          throw new CustomError('Faculty not found', 404);
        }
      }
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Remove faculty from subject
   * @param {number} facultyMappingId
   * @returns {Object} { result }
   */
  static async removeFacultyFromSubject(facultyId, subjectMappingId) {
    try {
      const result = await prisma.facultysubjectmappinginfo.delete({
        where: {
          user_role_id_subject_mapping_id: {
            user_role_id: facultyId,
            subject_mapping_id: subjectMappingId,
          },
        },
      });
      return result;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
