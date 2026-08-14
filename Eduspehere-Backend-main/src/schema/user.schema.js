import { TUTOR_STATUS } from '@/utils/constants/db.constant.js';
import { VALIDATION_TYPES } from '../utils/constants/app.constant.js';

export class UserSchema {
  // Student Specific Notification Schema
  static createStudentSpecificNotificationSchema = [
    {
      field: 'notificationTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'notificationBody',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'studentIds',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.INTEGER,
    },
    {
      field: 'attachments',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'url',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'originalName',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'type',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
      ],
    },
  ];

  // Broadcast Notification Schema
  static createBroadcastNotificationSchema = [
    {
      field: 'notificationTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'notificationBody',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'isCollegeLevel',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
    {
      field: 'attachments',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'url',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'originalName',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'type',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
      ],
    },
  ];

  // Acknowledgement Notification Schema
  static createDirectAcknowledgementNotificationSchema = [
    {
      field: 'notificationTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'notificationBody',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'options',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.STRING,
    },
    {
      field: 'studentIds',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.INTEGER,
    },
    {
      field: 'attachments',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'url',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'originalName',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'type',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
      ],
    },
  ];

  // Broadcast Acknowledgement Notification Schema
  static createBroadcastAcknowledgementNotificationSchema = [
    {
      field: 'notificationTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'notificationBody',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'options',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.STRING,
    },
    {
      field: 'isCollegeLevel',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
    {
      field: 'attachments',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'url',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'originalName',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'type',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
      ],
    },
  ];

  // User Profile Schema
  static updateUserProfileSchema = [
    {
      field: 'fullName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'userName',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        // Check for lowercase letters only (a-z)
        if (!/^[a-z0-9]+$/.test(value)) {
          return 'Username must be lowercase and contain no special characters or spaces';
        }
        return true;
      },
    },
    {
      field: 'address',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'phoneNumber',
      type: VALIDATION_TYPES.PHONE,
      required: true,
    },
    {
      field: 'dob',
      type: VALIDATION_TYPES.DATETIME,
      required: true,
    },
  ];

  // User Id Schema
  static userIdSchema = [
    {
      field: 'userId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Update Academic Permission Schema
  static updateAcademicPermissionSchema = [
    ...UserSchema.userIdSchema,
    {
      field: 'isFirstYearFaculty',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
    {
      field: 'courseId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'branchId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Update user type schema
  static updateUserTypeSchema = [
    ...UserSchema.userIdSchema,
    {
      field: 'userTypeId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static featureReleaseSchema = [
    {
      field: 'title',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'description',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'secretCode',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  static remarkSchema = [
    {
      field: 'thoughtId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'remark',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'studentId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static tutorIdSchema = [
    {
      field: 'tutorId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static tutorProfileActionSchema = [
    {
      field: 'action',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        return Object.values(TUTOR_STATUS).includes(value);
      },
      message: 'Invalid action',
    },
    {
      field: 'remarks',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];
}
