import { APIResponse } from '@/services/core/CustomResponse.js';
import { HonourBoardService } from '@/services/v1/honourBoard.service.js';

const handle =
  (operation, message, statusCode = 200) =>
  async (req, res) => {
    try {
      return APIResponse.success(res, await operation(req), message, statusCode);
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
  };

export class HonourBoardController {
  static get = handle(
    (req) => HonourBoardService.get(req.user),
    'Honour Board fetched successfully',
  );

  static addHousePoints = handle(
    (req) =>
      HonourBoardService.addHousePoints(
        req.params.houseId,
        req.body,
        req.user,
        req.get('Idempotency-Key'),
      ),
    'Culture-only House points added successfully',
    201,
  );

  static featureLeader = handle(
    (req) =>
      HonourBoardService.featureLeader(
        req.params.studentId,
        req.body,
        req.user,
        req.get('Idempotency-Key'),
      ),
    'Growth leader recognition submitted successfully',
    201,
  );
}
