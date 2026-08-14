import { APIResponse } from '@/services/core/CustomResponse.js';
import { SparkService } from '@/services/v1/spark.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class SparkController {
  static listLibrary(req, res) {
    return respond(
      res,
      () => SparkService.listLibrary(req.query, req.user),
      'Spark library fetched successfully',
    );
  }

  static importLibrary(req, res) {
    return respond(
      res,
      () => SparkService.importLibrary(req.body.import, req.user),
      'Spark library import processed successfully',
      201,
    );
  }

  static generateLibrary(req, res) {
    return respond(
      res,
      () => SparkService.generateLibrary(req.body.generation, req.user),
      'AI Spark drafts generated successfully',
      201,
    );
  }

  static updateLibraryItem(req, res) {
    return respond(
      res,
      () => SparkService.updateLibraryItem(req.params.libraryItemId, req.body.item, req.user),
      'Spark library item updated successfully',
    );
  }

  static updateLibraryStatus(req, res) {
    return respond(
      res,
      () => SparkService.updateLibraryStatus(req.body.update, req.user),
      'Spark library status updated successfully',
    );
  }

  static scheduleLibrary(req, res) {
    return respond(
      res,
      () => SparkService.scheduleLibrary(req.body.schedule, req.user),
      req.body.schedule.commit
        ? 'Spark library schedule created successfully'
        : 'Spark library schedule previewed successfully',
      req.body.schedule.commit ? 201 : 200,
    );
  }

  static createPrompt(req, res) {
    return respond(
      res,
      () => SparkService.createPrompt(req.body.prompt, req.user, req.get('Idempotency-Key')),
      'Spark prompt scheduled successfully',
      201,
    );
  }

  static listPrompts(req, res) {
    return respond(
      res,
      () => SparkService.listPrompts(req.query, req.user),
      'Spark prompts fetched successfully',
    );
  }

  static promptActivity(req, res) {
    return respond(
      res,
      () => SparkService.promptActivity(req.params.promptId, req.query, req.user),
      'Spark activity fetched successfully',
    );
  }

  static today(req, res) {
    return respond(res, () => SparkService.today(req.user), 'Today Spark fetched successfully');
  }

  static submitResponse(req, res) {
    return respond(
      res,
      () => SparkService.submitResponse(req.params.promptId, req.body.response, req.user),
      'Spark response submitted successfully',
      201,
    );
  }

  static listModeration(req, res) {
    return respond(
      res,
      () => SparkService.listModeration(req.query, req.user),
      'Spark moderation queue fetched successfully',
    );
  }

  static moderateResponse(req, res) {
    return respond(
      res,
      () => SparkService.moderateResponse(req.params.responseId, req.body.moderation, req.user),
      'Spark moderation saved successfully',
    );
  }

  static getWallSelection(req, res) {
    return respond(
      res,
      () => SparkService.getWallSelection(req.query, req.user),
      'Spark Wall selection fetched successfully',
    );
  }

  static saveWallSelection(req, res) {
    return respond(
      res,
      () => SparkService.saveWallSelection(req.body.selection, req.user),
      'Spark Wall selection saved successfully',
    );
  }

  static lockWallSelection(req, res) {
    return respond(
      res,
      () => SparkService.lockWallSelection(req.params.selectionId, req.user),
      'Spark Wall selection locked successfully',
    );
  }

  static scanFallbacks(req, res) {
    return respond(
      res,
      () => SparkService.scanFallbacks(req.user),
      'Spark Wall fallback scan completed successfully',
    );
  }
}
