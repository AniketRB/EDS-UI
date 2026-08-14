import { APIResponse } from '@/services/core/CustomResponse.js';
import { GrowthService } from '@/services/v1/growth.service.js';

const handle = (operation) => async (req, res) => {
  try {
    const result = await operation(req);
    return APIResponse.success(res, result.data, result.message, result.statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class GrowthController {
  static listCycles = handle(async (req) => ({
    data: await GrowthService.listCycles(req.query, req.user),
    message: 'Growth cycles fetched successfully',
  }));

  static createCycle = handle(async (req) => ({
    data: await GrowthService.createCycle(req.body, req.user),
    message: 'Growth cycle created successfully',
    statusCode: 201,
  }));

  static openCycle = handle(async (req) => ({
    data: await GrowthService.openCycle(req.params.cycleId, req.body.reason, req.user),
    message: 'Growth cycle opened successfully',
  }));

  static freezeCycle = handle(async (req) => ({
    data: await GrowthService.freezeCycle(req.params.cycleId, req.body.reason, req.user),
    message: 'Growth cycle frozen successfully',
  }));

  static recalculate = handle(async (req) => ({
    data: await GrowthService.recalculate(req.params.cycleId, req.body.reason, req.user),
    message: 'Growth cycle recalculated successfully',
  }));

  static lockCycle = handle(async (req) => ({
    data: await GrowthService.lockCycle(req.params.cycleId, req.body.reason, req.user),
    message: 'Growth cycle locked successfully',
  }));

  static listObservationTags = handle(async (req) => ({
    data: await GrowthService.listObservationTags(req.user),
    message: 'Observation tags fetched successfully',
  }));

  static createObservation = handle(async (req) => ({
    data: await GrowthService.createObservation(req.body, req.user),
    message: 'Observation stored successfully',
    statusCode: 201,
  }));

  static acknowledgeEscalation = handle(async (req) => ({
    data: await GrowthService.acknowledgeEscalation(
      req.params.escalationId,
      req.body.reason,
      req.user,
    ),
    message: 'Concern escalation acknowledged successfully',
  }));

  static createIncident = handle(async (req) => ({
    data: await GrowthService.createIncident(req.body, req.user),
    message: 'Tier-3 incident logged successfully',
    statusCode: 201,
  }));

  static ownGrowth = handle(async (req) => ({
    data: await GrowthService.getOwnGrowth(req.query, req.user),
    message: 'Your Growth timeline was fetched successfully',
  }));

  static ownPointHistory = handle(async (req) => ({
    data: await GrowthService.getOwnPointHistory(req.query, req.user),
    message: 'Your points history was fetched successfully',
  }));

  static ownObservations = handle(async (req) => ({
    data: await GrowthService.getOwnObservations(req.query, req.user),
    message: 'Your observations were fetched successfully',
  }));
}
