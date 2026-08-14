import { APIResponse } from '@/services/core/CustomResponse.js';
import { MediaVaultService } from '@/services/v1/mediaVault.service.js';

const respond = async (res, operation, message, statusCode = 200) => {
  try {
    const data = await operation();
    return APIResponse.success(res, data, message, statusCode);
  } catch (error) {
    return APIResponse.error(res, error.message, error.statusCode);
  }
};

export class MediaVaultController {
  static list(req, res) {
    res.set({
      'Cache-Control': 'private, max-age=60, stale-while-revalidate=300',
      Vary: 'Authorization, Cookie',
    });
    return respond(
      res,
      () => MediaVaultService.list(req.query, req.user),
      'Media Vault fetched successfully',
    );
  }

  static upload(req, res) {
    res.set('Cache-Control', 'no-store');
    return respond(
      res,
      () => MediaVaultService.upload(req.file, req.user),
      'File added to your Media Vault',
      201,
    );
  }
}
