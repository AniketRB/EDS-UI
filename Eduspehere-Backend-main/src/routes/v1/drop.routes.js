import { Router } from 'express';
import { DropController } from '@/controllers/v1/Drop.controller.js';
import {
  checkPermissions,
  requirePasswordChanged,
  validateToken,
} from '@/middlewares/auth.middleware.js';
import { validateSchema } from '@/middlewares/schema.middleware.js';
import { requireTenantContext } from '@/middlewares/tenant.middleware.js';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';
import {
  createDropSubmissionSchema,
  listDropReceiptsQuerySchema,
  listSchoolDropsQuerySchema,
  publicDropReceiptParamsSchema,
  publicDropSchoolParamsSchema,
  schoolDropParamsSchema,
  updateSchoolDropSchema,
} from '@/schema/edusphere/drop.schema.js';

export const publicDropRouter = Router();
export const schoolDropRouter = Router();
export const studentDropRouter = Router();

publicDropRouter.get(
  '/:schoolSlug/categories',
  validateSchema({ params: publicDropSchoolParamsSchema }),
  DropController.listCategories,
);
publicDropRouter.post(
  '/:schoolSlug/submissions',
  validateSchema({ params: publicDropSchoolParamsSchema, body: createDropSubmissionSchema }),
  DropController.submit,
);
publicDropRouter.get(
  '/:schoolSlug/receipts',
  validateSchema({ params: publicDropSchoolParamsSchema, query: listDropReceiptsQuerySchema }),
  DropController.listAddressedReceipts,
);
publicDropRouter.get(
  '/:schoolSlug/receipts/:submissionId',
  validateSchema({ params: publicDropReceiptParamsSchema }),
  DropController.getReceipt,
);

studentDropRouter.use(validateToken, requirePasswordChanged, requireTenantContext);
studentDropRouter.use(requireSchoolFeature('drop.enabled', 'The Drop'));
studentDropRouter.post(
  '/submissions',
  validateSchema({ body: createDropSubmissionSchema }),
  DropController.submitForStudent,
);

schoolDropRouter.use(
  validateToken,
  requirePasswordChanged,
  requireTenantContext,
  requireSchoolFeature('drop.enabled', 'The Drop'),
  checkPermissions('drop:manage'),
);
schoolDropRouter.get(
  '/submissions',
  validateSchema({ query: listSchoolDropsQuerySchema }),
  DropController.listForSchool,
);
schoolDropRouter.get(
  '/submissions/:submissionId',
  validateSchema({ params: schoolDropParamsSchema }),
  DropController.getForSchool,
);
schoolDropRouter.patch(
  '/submissions/:submissionId',
  validateSchema({ params: schoolDropParamsSchema, body: updateSchoolDropSchema }),
  DropController.updateForSchool,
);
