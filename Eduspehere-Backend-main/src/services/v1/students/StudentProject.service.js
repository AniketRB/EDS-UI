import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { AwsS3Service } from '@/services/core/AwsS3.service.js';

export class StudentProjectService {
  static async getAllProjects(studentId) {
    try {
      return await prisma.studentprojectinfo.findMany({
        where: { student_id: studentId },
        orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  static async addProject(studentId, data, thumbnail_url) {
    try {
      return await prisma.studentprojectinfo.create({
        data: {
          student_id: studentId,
          project_title: data.title,
          project_description: data.description || null,
          project_category: data.category || 'TECHNICAL',
          role: data.role || null,
          organization: data.organization || null,
          tags: data.tags ? JSON.parse(data.tags) : null,
          project_url: data.projectUrl || null,
          demo_url: data.demoUrl || null,
          thumbnail_url,
          start_date: data.startDate ? new Date(data.startDate) : null,
          end_date: data.endDate ? new Date(data.endDate) : null,
          is_featured: data.isFeatured === 'true' || data.isFeatured === true,
          display_order: data.displayOrder ? parseInt(data.displayOrder) : 0,
        },
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  static async updateProject(studentId, projectId, data) {
    try {
      const existing = await prisma.studentprojectinfo.findFirst({
        where: { project_id: projectId, student_id: studentId },
      });
      if (!existing) throw new CustomError('Project not found', 404);

      const updateData = {};
      if (data.title !== undefined) updateData.project_title = data.title;
      if (data.description !== undefined) updateData.project_description = data.description || null;
      if (data.category !== undefined) updateData.project_category = data.category;
      if (data.role !== undefined) updateData.role = data.role || null;
      if (data.organization !== undefined) updateData.organization = data.organization || null;
      if (data.tags !== undefined)
        updateData.tags =
          typeof data.tags === 'string' ? JSON.parse(data.tags) : (data.tags ?? null);
      if (data.projectUrl !== undefined) updateData.project_url = data.projectUrl || null;
      if (data.demoUrl !== undefined) updateData.demo_url = data.demoUrl || null;
      if (data.startDate !== undefined)
        updateData.start_date = data.startDate ? new Date(data.startDate) : null;
      if (data.endDate !== undefined)
        updateData.end_date = data.endDate ? new Date(data.endDate) : null;
      if (data.isFeatured !== undefined)
        updateData.is_featured = data.isFeatured === 'true' || data.isFeatured === true;
      if (data.displayOrder !== undefined) updateData.display_order = parseInt(data.displayOrder);

      return await prisma.studentprojectinfo.update({
        where: { project_id: projectId },
        data: updateData,
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  static async updateThumbnail(studentId, projectId, thumbnailFile) {
    try {
      const existing = await prisma.studentprojectinfo.findFirst({
        where: { project_id: projectId, student_id: studentId },
      });
      if (!existing) throw new CustomError('Project not found', 404);

      // Delete old thumbnail from S3 if exists
      if (existing.thumbnail_url) {
        await AwsS3Service.deleteFileFromS3(existing.thumbnail_url).catch(() => {});
      }

      return await prisma.studentprojectinfo.update({
        where: { project_id: projectId },
        data: { thumbnail_url: thumbnailFile },
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }

  static async deleteProject(studentId, projectId) {
    try {
      const existing = await prisma.studentprojectinfo.findFirst({
        where: { project_id: projectId, student_id: studentId },
      });
      if (!existing) throw new CustomError('Project not found', 404);

      if (existing.thumbnail_url) {
        await AwsS3Service.deleteFileFromS3(existing.thumbnail_url).catch(() => {});
      }

      await prisma.studentprojectinfo.delete({ where: { project_id: projectId } });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }
}
