import { VALIDATION_TYPES } from '@/utils/constants/app.constant.js';
import { SURVEY_FORM_STATUS, SURVEY_FIELD_TYPES } from '@/utils/constants/db.constant.js';

export class SurveySchema {
  static formIdParamSchema = [
    {
      field: 'formId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static responseIdParamSchema = [
    {
      field: 'responseId',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
  ];

  // audience item schema (reused in create + update)
  // branchId / semesterId use 0 to mean "all branches / all semesters"
  static #audienceItemSchema = [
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

  // field item schema (reused in create + update)
  static #fieldItemSchema = [
    {
      field: 'fieldLabel',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'fieldDescription',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'fieldType',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => Object.values(SURVEY_FIELD_TYPES).includes(value),
      message: 'Invalid field type',
    },
    {
      field: 'isRequired',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'position',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'config',
      type: VALIDATION_TYPES.JSON,
      required: false,
    },
  ];

  static createFormSchema = [
    {
      field: 'formTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'formDescription',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'allowAnonymous',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'allowMultipleResponses',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'isCollegeLevel',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'deadline',
      type: VALIDATION_TYPES.DATETIME,
      required: false,
    },
    {
      field: 'audience',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: SurveySchema.#audienceItemSchema,
    },
    {
      field: 'fields',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: SurveySchema.#fieldItemSchema,
    },
  ];

  static updateFormSchema = [
    {
      field: 'formTitle',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'formDescription',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'allowAnonymous',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'allowMultipleResponses',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'isCollegeLevel',
      type: VALIDATION_TYPES.BOOLEAN,
      required: false,
    },
    {
      field: 'deadline',
      type: VALIDATION_TYPES.DATETIME,
      required: false,
    },
    {
      field: 'audience',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: SurveySchema.#audienceItemSchema,
    },
    {
      field: 'fields',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: SurveySchema.#fieldItemSchema,
    },
  ];

  static changeStatusSchema = [
    {
      field: 'status',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => Object.values(SURVEY_FORM_STATUS).includes(value),
      message: 'Invalid survey form status',
    },
  ];

  static submitResponseSchema = [
    {
      field: 'answers',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'fieldId',
          type: VALIDATION_TYPES.INTEGER,
          required: true,
        },
        {
          field: 'textValue',
          type: VALIDATION_TYPES.STRING,
          required: false,
        },
        {
          field: 'optionValues',
          type: VALIDATION_TYPES.ARRAY,
          required: false,
          arrayType: VALIDATION_TYPES.STRING,
        },
      ],
    },
  ];

  static getResponsesSchema = [
    {
      field: 'page',
      type: VALIDATION_TYPES.INTEGER,
      required: false,
    },
    {
      field: 'limit',
      type: VALIDATION_TYPES.INTEGER,
      required: false,
    },
  ];
}
