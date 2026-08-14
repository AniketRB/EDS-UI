import { APIResponse } from '@/services/core/CustomResponse.js';
import { StudentProjectService } from '@/services/v1/students/StudentProject.service.js';
import { FILE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentProjectController {
  static async getAllProjects(req, res, next) {
    try {
      const { studentId } = req.student;
      const projects = await StudentProjectService.getAllProjects(studentId);
      return APIResponse.success(res, projects, 'Projects fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  static async addProject(req, res, next) {
    try {
      const { studentId } = req.student;
      const { url } = req.files[FILE_KEYS.PROJECT_THUMBNAIL] || {};

      const project = await StudentProjectService.addProject(studentId, req.body, url);
      return APIResponse.success(res, project, 'Project added successfully');
    } catch (error) {
      next(error);
    }
  }

  static async updateProject(req, res, next) {
    try {
      const { studentId } = req.student;
      const project = await StudentProjectService.updateProject(
        studentId,
        parseInt(req.body.projectId),
        req.body,
      );
      return APIResponse.success(res, project, 'Project updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async updateThumbnail(req, res, next) {
    try {
      const { studentId } = req.student;
      const { url } = req.files[FILE_KEYS.PROJECT_THUMBNAIL] || {};
      const project = await StudentProjectService.updateThumbnail(
        studentId,
        parseInt(req.body.projectId),
        url,
      );
      return APIResponse.success(res, project, 'Thumbnail updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async deleteProject(req, res, next) {
    try {
      const { studentId } = req.student;
      await StudentProjectService.deleteProject(studentId, parseInt(req.body.projectId));
      return APIResponse.success(res, null, 'Project deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
