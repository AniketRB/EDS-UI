import { CustomError } from '@/services/core/CustomResponse.js';
import { VALIDATION_TYPES } from '@/utils/constants/app.constant.js';

export class RbacSchema {
  // Shared: userTypeId + permissionId (role-level operations)
  static rolePermissionSchema = [
    {
      field: 'userTypeId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
      // validate: (value) => {
      //   if (parseInt(value) < 1) throw new CustomError('userTypeId must be a positive integer', 400);
      //   return value;
      // },
    },
    {
      field: 'permissionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
      // validate: (value) => {
      //   if (parseInt(value) < 1) throw new CustomError('permissionId must be a positive integer', 400);
      //   return value;
      // },
    },
  ];

  // Shared: userRoleId + permissionId (user-level override operations)
  static userOverrideBaseSchema = [
    {
      field: 'userRoleId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
      // validate: (value) => {
      //   if (parseInt(value) < 1) throw new CustomError('userRoleId must be a positive integer', 400);
      //   return value;
      // },
    },
    {
      field: 'permissionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
      // validate: (value) => {
      //   if (parseInt(value) < 1) throw new CustomError('permissionId must be a positive integer', 400);
      //   return value;
      // },
    },
  ];

  // POST /user-overrides — includes isGranted
  static setUserOverrideSchema = [
    ...RbacSchema.userOverrideBaseSchema,
    {
      field: 'isGranted',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
  ];

  // DELETE /user-overrides — no isGranted needed
  static removeUserOverrideSchema = [...RbacSchema.userOverrideBaseSchema];

  // POST /role-permissions/bulk — grant or revoke a list of permissions for a role
  static bulkRolePermissionSchema = [
    {
      field: 'userTypeId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'permissionIds',
      type: VALIDATION_TYPES.ARRAY,
      arrayType: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'action',
      type: VALIDATION_TYPES.STRING,
      required: true,
      validate: (value) => {
        if (!['grant', 'revoke'].includes(value))
          throw new CustomError('action must be "grant" or "revoke"', 400);
      },
    },
  ];
}
