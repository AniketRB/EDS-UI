import { APIResponse } from '@/services/core/CustomResponse.js';
import { StudentProfileService } from '@/services/v1/studentProfile.service.js';
import { StudentResumeService } from '@/services/v1/studentResume.service.js';

export class StudentProfileController {
  static async updateOwn(req, res) {
    try {
      const data = await StudentProfileService.updateOwn(req.body.profile, req.user);
      res.set('Cache-Control', 'private, no-store');
      return APIResponse.success(res, data, 'Own student profile updated successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async exportOwnResume(req, res) {
    try {
      const { buffer, fileName } = await StudentResumeService.exportOwn(req.user);
      res.set({
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': String(buffer.length),
        'Content-Type': 'application/pdf',
      });
      return res.status(200).send(buffer);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }

  static async getOwn(req, res) {
    try {
      // This private projection must always return a body; stale validators can otherwise turn it
      // into a 304 response that the dashboard cannot safely normalize.
      delete req.headers['if-none-match'];
      delete req.headers['if-modified-since'];
      const data = await StudentProfileService.getOwn(req.query, req.user);
      res.set('Cache-Control', 'private, no-store');
      return APIResponse.success(res, data, 'Own student profile fetched successfully');
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  }
}
