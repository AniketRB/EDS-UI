import { CustomError } from '@/services/core/CustomResponse.js';
import { QUESTION_TYPES, VALIDATION_TYPES } from '../utils/constants/app.constant.js';

export class CommonSchema {
  static categoryIdSchema = [
    {
      field: 'categoryId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static createSkillSchema = [
    {
      field: 'skillName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'skillCategoryId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static createSkillCategorySchema = [
    {
      field: 'categoryName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'categoryDescription',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  static permissionIdSchema = [
    {
      field: 'permissionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static createPermissionSchema = [
    {
      field: 'permissionName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'permissionDescription',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'permissionSlug',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        const slugRegex = /^[a-z]+(?:-[a-z]+)*$/;
        if (!slugRegex.test(value)) {
          throw new CustomError(
            'Invalid slug (only lowercase letters and hyphens are allowed). Example: read-skills',
            400,
          );
        }
        return value;
      },
    },
  ];

  static updatePermissionSchema = [
    ...CommonSchema.permissionIdSchema,
    ...CommonSchema.createPermissionSchema,
  ];

  static createUserTypeSchema = [
    {
      field: 'userTypeName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  static subjectsFetchSchema = [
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
    {
      field: 'semesterId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  // Gemini AI Schemas
  static generateQuizQuestionsSchema = [
    {
      field: 'subjectName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'questionType',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const validTypes = Object.values(QUESTION_TYPES);
        if (value && !validTypes.includes(value)) {
          throw new CustomError(
            `Invalid question type. Must be one of: ${validTypes.join(', ')}`,
            400,
          );
        }
        return value || QUESTION_TYPES.SINGLE_CHOICE;
      },
    },
    {
      field: 'context',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'count',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const count = parseInt(value) || 1;
        if (count < 1 || count > 10) {
          throw new CustomError('Count must be between 1 and 10', 400);
        }
        return count;
      },
    },
    {
      field: 'difficulty',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const validDifficulties = ['easy', 'medium', 'hard'];
        if (value && !validDifficulties.includes(value)) {
          throw new CustomError(
            `Invalid difficulty. Must be one of: ${validDifficulties.join(', ')}`,
            400,
          );
        }
        return value || 'medium';
      },
    },
    {
      field: 'points',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const points = parseInt(value) || 5;
        if (points < 1 || points > 100) {
          throw new CustomError('Points must be between 1 and 100', 400);
        }
        return points;
      },
    },
  ];

  static generateSingleQuestionSchema = [
    {
      field: 'subjectName',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'questionType',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const validTypes = ['MULTIPLE_CHOICE', 'SINGLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER'];
        if (value && !validTypes.includes(value)) {
          throw new CustomError(
            `Invalid question type. Must be one of: ${validTypes.join(', ')}`,
            400,
          );
        }
        return value || 'SINGLE_CHOICE';
      },
    },
    {
      field: 'context',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'difficulty',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const validDifficulties = ['easy', 'medium', 'hard'];
        if (value && !validDifficulties.includes(value)) {
          throw new CustomError(
            `Invalid difficulty. Must be one of: ${validDifficulties.join(', ')}`,
            400,
          );
        }
        return value || 'medium';
      },
    },
    {
      field: 'points',
      type: VALIDATION_TYPES.CUSTOM,
      required: false,
      validate: (value) => {
        const points = parseInt(value) || 5;
        if (points < 1 || points > 100) {
          throw new CustomError('Points must be between 1 and 100', 400);
        }
        return points;
      },
    },
  ];

  static bulkGenerateQuestionsSchema = [
    {
      field: 'subjects',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => {
        if (!Array.isArray(value)) {
          throw new CustomError('Subjects must be an array', 400);
        }
        if (value.length === 0) {
          throw new CustomError('Subjects array cannot be empty', 400);
        }
        if (value.length > 5) {
          throw new CustomError('Maximum 5 subjects allowed per bulk request', 400);
        }

        // Validate each subject in the array
        value.forEach((subject, index) => {
          if (!subject.subjectName || typeof subject.subjectName !== 'string') {
            throw new CustomError(`Subject at index ${index} must have a valid subjectName`, 400);
          }

          if (subject.questionType) {
            const validTypes = ['MULTIPLE_CHOICE', 'SINGLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER'];
            if (!validTypes.includes(subject.questionType)) {
              throw new CustomError(
                `Subject at index ${index} has invalid question type. Must be one of: ${validTypes.join(', ')}`,
                400,
              );
            }
          }

          if (subject.count) {
            const count = parseInt(subject.count);
            if (count < 1 || count > 10) {
              throw new CustomError(
                `Subject at index ${index} count must be between 1 and 10`,
                400,
              );
            }
          }

          if (subject.difficulty) {
            const validDifficulties = ['easy', 'medium', 'hard'];
            if (!validDifficulties.includes(subject.difficulty)) {
              throw new CustomError(
                `Subject at index ${index} has invalid difficulty. Must be one of: ${validDifficulties.join(', ')}`,
                400,
              );
            }
          }

          if (subject.points) {
            const points = parseInt(subject.points);
            if (points < 1 || points > 100) {
              throw new CustomError(
                `Subject at index ${index} points must be between 1 and 100`,
                400,
              );
            }
          }
        });

        return value;
      },
    },
  ];
}
