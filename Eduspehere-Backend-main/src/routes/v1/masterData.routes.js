import { Router } from 'express';
import { MasterDataController } from '@/controllers/v1/MasterData.controller.js';

const router = Router();

router.get('/resources', MasterDataController.listResources);

router.route('/users/:userId/roles').post(MasterDataController.assignRoleToUser);

router.route('/users/:userId/roles/:roleId').delete(MasterDataController.removeRoleFromUser);

router.route('/roles/:roleId/permissions').post(MasterDataController.assignPermissionToRole);

router
  .route('/roles/:roleId/permissions/:permissionId')
  .delete(MasterDataController.removePermissionFromRole);

router
  .route('/users/:userId/permission-overrides')
  .put(MasterDataController.upsertUserPermissionOverride);

router
  .route('/users/:userId/permission-overrides/:permissionId')
  .delete(MasterDataController.removeUserPermissionOverride);

router.route('/:resource').get(MasterDataController.list).post(MasterDataController.create);

router
  .route('/:resource/:id')
  .get(MasterDataController.get)
  .patch(MasterDataController.update)
  .delete(MasterDataController.remove);

export default router;
