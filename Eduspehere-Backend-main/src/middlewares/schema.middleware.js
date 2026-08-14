import { APIResponse } from '@/services/core/CustomResponse.js';

const formatIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));

export const validateSchema =
  (schemas = {}) =>
  async (req, res, next) => {
    try {
      for (const [source, schema] of Object.entries(schemas)) {
        if (!schema) continue;
        const result = await schema.safeParseAsync(req[source]);
        if (!result.success) {
          return APIResponse.error(
            res,
            'Request validation failed',
            400,
            formatIssues(result.error.issues),
          );
        }
        req[source] = result.data;
      }
      return next();
    } catch (error) {
      return APIResponse.error(res, error.message, error.statusCode || 500);
    }
  };
