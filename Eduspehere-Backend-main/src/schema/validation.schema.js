import { METADATA_KEYS } from '@/utils/constants/db.constant.js';
import { CustomError } from '../services/core/CustomResponse.js';
import { USER_TYPES, VALIDATION_TYPES } from '../utils/constants/app.constant.js';
import { validatePhoneNumber } from '../utils/helpers/app.helpers.js';

export class ValidationSchema {
  static idSchema = [{ field: 'id', type: VALIDATION_TYPES.INTEGER, required: true }];

  static dynamicIdSchema = (field) => [
    { field: field, type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static fileDeleteSchema = [{ field: 'url', type: VALIDATION_TYPES.STRING, required: true }];

  static studentIdSchema = [{ field: 'studentId', type: VALIDATION_TYPES.INTEGER, required: true }];

  static thoughtIdParamSchema = [
    { field: 'thoughtId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static toggleFeaturedSchema = [
    { field: 'isFeatured', type: VALIDATION_TYPES.BOOLEAN, required: true },
  ];

  static studentIdArraySchema = [
    {
      field: 'studentIds',
      type: VALIDATION_TYPES.ARRAY,
      arrayType: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static academicDetailsSchema = [
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'semesterId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static admissionYearSchema = [
    { field: 'admissionYear', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  // Login Schema
  static loginSchema = [
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    { field: 'password', type: VALIDATION_TYPES.STRING, required: true },
  ];

  // Forgot Password Schema
  static forgotPasswordSchema = [{ field: 'email', type: VALIDATION_TYPES.EMAIL, required: true }];

  // Simple User Onboarding Schema
  static userOnboardingSchema = [
    { field: 'fullName', type: VALIDATION_TYPES.PURE_NAME, required: true },
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    { field: 'userTypeId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: true },
    {
      field: 'isFirstYearFaculty',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
  ];

  // Request Password Reset Schema
  static requestPasswordResetSchema = [
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
  ];

  // Update Password Schema
  static updatePasswordSchema = [
    { field: 'password', type: VALIDATION_TYPES.PASSWORD, required: true },
    {
      field: 'confirmPassword',
      type: VALIDATION_TYPES.PASSWORD,
      required: true,
    },
    { field: 'token', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
  ];

  // Subject Management Schemas
  static createSubjectSchema = [
    { field: 'subject_name', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'subject_code', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'subject_min_marks', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'subject_max_marks', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'isfy', type: VALIDATION_TYPES.BOOLEAN, required: false },
    { field: 'subject_type', type: VALIDATION_TYPES.STRING, required: false },
  ];

  static updateSubjectSchema = [
    { field: 'subjectId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'subject_name', type: VALIDATION_TYPES.STRING, required: false },
    { field: 'subject_code', type: VALIDATION_TYPES.STRING, required: false },
    { field: 'subject_min_marks', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'subject_max_marks', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'isfy', type: VALIDATION_TYPES.BOOLEAN, required: false },
  ];

  static subjectIdSchema = [{ field: 'subjectId', type: VALIDATION_TYPES.INTEGER, required: true }];

  static subjectQuerySchema = [
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'semesterId', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'page', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'limit', type: VALIDATION_TYPES.INTEGER, required: false },
    { field: 'search', type: VALIDATION_TYPES.STRING, required: false },
  ];

  static getSubjectsByCourseSchema = [
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'semesterId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static studentLoginSchema = [
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    { field: 'password', type: VALIDATION_TYPES.STRING, required: true },
  ];

  static accountRecoveryRequestSchema = [
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    {
      field: 'userType',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        if (value !== USER_TYPES.USER && value !== USER_TYPES.STUDENT) {
          throw new CustomError('Invalid user type', 400);
        }
        return value;
      },
    },
  ];

  static resetPasswordSchema = [
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    { field: 'token', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'password', type: VALIDATION_TYPES.PASSWORD, required: true },
    { field: 'confirmPassword', type: VALIDATION_TYPES.PASSWORD, required: true },
  ];

  // Complex User Onboarding Schema
  static complexUserOnboardingSchema = [
    { field: 'fullName', type: VALIDATION_TYPES.PURE_NAME, required: true },
    { field: 'email', type: VALIDATION_TYPES.EMAIL, required: true },
    { field: 'password', type: VALIDATION_TYPES.PASSWORD, required: true },
    {
      field: 'hobbies',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.STRING,
    },
    {
      field: 'address',
      type: VALIDATION_TYPES.OBJECT,
      required: true,
      schema: [
        {
          field: 'street',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'city',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'state',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'country',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'zipCode',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
      ],
    },
    {
      field: 'phoneNumber',
      type: VALIDATION_TYPES.OBJECT,
      required: true,
      validate: (value) => {
        const isValid = validatePhoneNumber(value.phoneNumber);
        if (!isValid) {
          throw new CustomError('Invalid phone number', 400);
        }
        return isValid;
      },
    },
  ];

  static verifyRegistrationCodeSchema = [
    {
      field: 'registrationCode',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Document Vault Schemas
  static documentIdSchema = [
    { field: 'documentId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static uploadDocumentSchema = [
    { field: 'studentId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'documentTitle', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'documentDescription', type: VALIDATION_TYPES.STRING, required: false },
    { field: 'documentType', type: VALIDATION_TYPES.STRING, required: true },
  ];

  static updateDocumentSchema = [
    { field: 'documentTitle', type: VALIDATION_TYPES.STRING, required: false },
    { field: 'documentDescription', type: VALIDATION_TYPES.STRING, required: false },
    { field: 'documentType', type: VALIDATION_TYPES.STRING, required: false },
  ];

  static assignSubjectToCourseSchema = [
    { field: 'subjectId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'semesterId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static editSubjectMappingSchema = [
    { field: 'mappingId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'courseId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'branchId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'semesterId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static assignFacultyToSubjectSchema = [
    { field: 'subjectMappingId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'facultyId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static removeFacultyFromSubjectSchema = [
    { field: 'facultyId', type: VALIDATION_TYPES.INTEGER, required: true },
    { field: 'subjectMappingId', type: VALIDATION_TYPES.INTEGER, required: true },
  ];

  static configSchema = [
    {
      field: 'data_key',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        if (!Object.values(METADATA_KEYS).includes(value)) {
          throw new CustomError('Invalid data key', 400);
        }
        return value;
      },
    },
    { field: 'data_value', type: VALIDATION_TYPES.STRING, required: true },
  ];

  static contactSupportSchema = [
    { field: 'fullName', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'email', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'phoneNumber', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'category', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'severity', type: VALIDATION_TYPES.STRING, required: true },
    { field: 'description', type: VALIDATION_TYPES.STRING, required: true },
  ];

  static firebaseTestSchema = [
    {
      field: 'token',
      type: VALIDATION_TYPES.STRING,
      required: true,
      message: 'Notification Token is missing, Please check your device settings',
    },
    {
      field: 'fullName',
      type: VALIDATION_TYPES.STRING,
      required: true,
      message: 'Full name is required',
    },
  ];

  static studentContactSchema = [
    {
      field: 'email',
      type: VALIDATION_TYPES.EMAIL,
      required: true,
    },
    {
      field: 'phone',
      type: VALIDATION_TYPES.PHONE,
      required: true,
    },
  ];
}
