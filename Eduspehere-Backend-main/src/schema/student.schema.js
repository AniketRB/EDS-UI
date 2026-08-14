import { GENDER, GRADE_TYPE } from '@/utils/constants/db.constant.js';
import { VALIDATION_TYPES } from '../utils/constants/app.constant.js';
import { AppHelper } from '@/utils/helpers/app.helpers.js';

export class StudentSchema {
  // Student ID Schema
  static studentIdSchema = [
    {
      field: 'studentId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Skill ID Schema
  static skillIdSchema = [
    {
      field: 'skillId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Add Skill Schema
  static addSkillSchema = [
    {
      field: 'skillId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'level',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Update Growth Meter Schema
  static updateGrowthMeterSchema = [
    {
      field: 'growthMeter',
      type: VALIDATION_TYPES.NUMBER,
      required: true,
    },
    {
      field: 'remarks',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'studentId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Student Registration Schema
  static studentRegistrationSchema = [
    // Personal Details
    {
      field: 'fullName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'fatherName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'motherName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'dob',
      type: VALIDATION_TYPES.DATETIME,
      required: true,
    },
    {
      field: 'gender',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    // Contact Details
    {
      field: 'email',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'phoneNumber',
      type: VALIDATION_TYPES.PHONE,
      required: true,
    },
    {
      field: 'alternatePhoneNumber',
      type: VALIDATION_TYPES.PHONE,
      required: false,
    },
    // Address Details
    {
      field: 'address',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'cityId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },

    // Academic Details
    {
      field: 'programId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'branchId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'semesterId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },

    {
      field: 'admissionYear',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        // Last 5 years
        const currentYear = new Date().getFullYear();
        const last5Years = currentYear - 5;
        return value.toString().length === 4 && value >= last5Years;
      },
      message: 'Invalid admission year',
    },

    // Carrer Details
    {
      field: 'carrerType',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'careerGoal',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'studentAbout',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Update Student Personal Info Schema
  static updateStudentPersonalInfoSchema = [
    {
      field: 'fullName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'fatherName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'motherName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'dateOfBirth',
      type: VALIDATION_TYPES.DATETIME,
      required: true,
    },
    {
      field: 'gender',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        return Object.values(GENDER).includes(value);
      },
      message: 'Invalid gender',
    },
    {
      field: 'universityId',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Update Student Contact Info Schema
  static updateStudentContactInfoSchema = [
    {
      field: 'email',
      type: VALIDATION_TYPES.EMAIL,
      required: true,
    },
    {
      field: 'phoneNumber',
      type: VALIDATION_TYPES.PHONE,
      required: true,
    },
    {
      field: 'alternatePhoneNumber',
      type: VALIDATION_TYPES.PHONE,
      required: false,
    },
    {
      field: 'cityId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'address',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Update Student Academic Info Schema
  static updateStudentAcademicInfoSchema = [
    {
      field: 'semesterId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'admissionYear',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        // Last 15 years
        return AppHelper.getLastNYearsArray(15).includes(parseInt(value));
      },
      message: 'Invalid admission year',
    },
  ];

  // Update Student Career Info Schema
  static updateStudentCareerInfoSchema = [
    {
      field: 'careerType',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'careerGoal',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'studentAbout',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Past Qualification ID Schema
  static pastQualificationIdSchema = [
    {
      field: 'pastQualificationId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Add Past Qualification Schema
  static addPastQualificationSchema = [
    {
      field: 'qualificationTypeId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'schoolName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'percentage',
      type: VALIDATION_TYPES.NUMBER,
      required: true,
    },
    {
      field: 'gradeType',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        return Object.values(GRADE_TYPE).includes(value);
      },
      message: 'Invalid grade type',
    },
    {
      field: 'passingYear',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        return AppHelper.getLastNYearsArray(30).includes(parseInt(value));
      },
      message: 'Invalid passing year',
    },
  ];
  // Update Past Qualification Schema
  static updatePastQualificationSchema = [
    ...StudentSchema.pastQualificationIdSchema,
    ...StudentSchema.addPastQualificationSchema,
  ];

  // Achievement ID Schema
  static achievementIdSchema = [
    {
      field: 'achievementId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Add Achievement Schema
  static addAchievementSchema = [
    {
      field: 'categoryId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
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
      field: 'issuingAuthority',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'startDate',
      type: VALIDATION_TYPES.DATETIME,
      required: true,
    },
    {
      field: 'endDate',
      type: VALIDATION_TYPES.DATETIME,
      required: false,
    },
  ];

  // Update Achievement Schema
  static updateAchievementSchema = [
    ...StudentSchema.achievementIdSchema,
    ...StudentSchema.addAchievementSchema,
  ];

  // Growth Meter Schema
  static studentGrowthMeterSchema = [
    {
      field: 'growthMeter',
      type: VALIDATION_TYPES.NUMBER,
      required: true,
    },
    {
      field: 'remarks',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'studentId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static updateStudentGrowthMeterSchema = [
    {
      field: 'meterId',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    ...StudentSchema.studentGrowthMeterSchema,
  ];

  static deleteStudentGrowthMeterSchema = [
    {
      field: 'studentId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'meterId',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  static createAcknowledgementResponseSchema = [
    {
      field: 'optionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'notificationId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static thoughtIdSchema = [
    {
      field: 'thoughtId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Student Thought Schema
  static studentThoughtSchema = [
    {
      field: 'thoughtText',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  static applyForTutorSchema = [
    {
      field: 'title',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'tutorBio',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'skills',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.STRING,
    },
  ];

  static tutorIdSchema = [
    {
      field: 'tutorId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static reviewSchema = [
    {
      field: 'tutorId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'rating',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        const num = parseFloat(value);
        return num >= 0 && num <= 5;
      },
      message: 'Rating must be between 0 and 5',
    },
    {
      field: 'review',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // Project ID Schema
  static projectIdSchema = [
    {
      field: 'projectId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Add Project Schema
  static addProjectSchema = [
    {
      field: 'title',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'description',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'category',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'role',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'organization',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'projectUrl',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'demoUrl',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
  ];

  // Update Project Schema
  static updateProjectSchema = [
    ...StudentSchema.projectIdSchema,
    ...StudentSchema.addProjectSchema,
  ];
}
