import { Router } from 'express';
import multer from 'multer';
import { MediaVaultController } from '@/controllers/v1/MediaVault.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { listMediaVaultQuerySchema } from '@/schema/edusphere/mediaVault.schema.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const router = Router();
const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5 * 1024 * 1024 },
});
const uploadMedia = (req, res, next) =>
  mediaUpload.single('file')(req, res, (error) => {
    if (!error) return next();
    return next(
      new CustomError(
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Media Vault files must be 5 MB or smaller'
          : 'The Media Vault upload is invalid',
        error.code === 'LIMIT_FILE_SIZE' ? 413 : 415,
      ),
    );
  });

router.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  checkPermissions('media:manage-own'),
);

router
  .route('/')
  .get(validateSchema({ query: listMediaVaultQuerySchema }), MediaVaultController.list)
  .post(uploadMedia, MediaVaultController.upload);

export default router;
