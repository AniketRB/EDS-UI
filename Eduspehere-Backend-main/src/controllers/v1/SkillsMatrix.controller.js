import { APIResponse } from '@/services/core/CustomResponse.js';
import { SkillsMatrixService } from '@/services/v1/skillsMatrix.service.js';

const respond = async (res, operation, message, status = 200) => {
  try {
    return APIResponse.success(res, await operation(), message, status);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class SkillsMatrixController {
  static own(req, res) {
    return respond(
      res,
      () => SkillsMatrixService.own(req.user),
      'Skills matrix fetched successfully',
    );
  }
  static forStudent(req, res) {
    return respond(
      res,
      () => SkillsMatrixService.forStudent(req.params.studentUserId, req.user),
      'Student skills matrix fetched successfully',
    );
  }
  static createDefinition(req, res) {
    return respond(
      res,
      () => SkillsMatrixService.createDefinition(req.body.skill, req.user),
      'Skill created successfully',
      201,
    );
  }
  static verify(req, res) {
    return respond(
      res,
      () =>
        SkillsMatrixService.verify(
          req.params.studentUserId,
          req.params.skillId,
          req.body.skill,
          req.user,
        ),
      'Student skill verified successfully',
    );
  }
  static remove(req, res) {
    return respond(
      res,
      () => SkillsMatrixService.remove(req.params.studentUserId, req.params.skillId, req.user),
      'Student skill removed successfully',
    );
  }
}
