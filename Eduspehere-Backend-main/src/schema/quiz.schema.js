import { QUIZ_STATUS, QUESTION_TYPES, VALIDATION_TYPES } from '@/utils/constants/app.constant.js';

export class QuizSchema {
  static quizIdSchema = [
    {
      field: 'quizId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static questionIdSchema = [
    {
      field: 'questionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static createQuizSchema = [
    {
      field: 'quizTitle',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'quizDescription',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'subjectMappingId',
      type: VALIDATION_TYPES.INTEGER,
      required: false,
    },
    {
      field: 'timeLimit',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'passingScore',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'shuffleQuestions',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
    {
      field: 'accessCode',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
    {
      field: 'scheduledAt',
      type: VALIDATION_TYPES.DATETIME,
      required: false,
    },
    {
      field: 'isGeneral',
      type: VALIDATION_TYPES.BOOLEAN,
      required: true,
    },
    {
      field: 'audience',
      type: VALIDATION_TYPES.OBJECT,
      required: false,
      schema: [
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
      ],
    },
  ];

  static addQuestionSchema = [
    {
      field: 'quizId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'questions',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'questionText',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'questionType',
          type: VALIDATION_TYPES.CUSTOM,
          required: true,
          validate: (value) => Object.values(QUESTION_TYPES).includes(value),
          message: 'Invalid question type',
        },
        {
          field: 'questionOptions',
          type: VALIDATION_TYPES.ARRAY,
          required: true,
          arrayType: VALIDATION_TYPES.OBJECT,
          schema: [
            {
              field: 'optionText',
              type: VALIDATION_TYPES.STRING,
              required: true,
            },
            {
              field: 'isCorrect',
              type: VALIDATION_TYPES.BOOLEAN,
              required: true,
            },
          ],
          dependsOn: {
            field: 'questionType',
            value: QUESTION_TYPES.MULTIPLE_CHOICE,
          },
        },
        {
          field: 'points',
          type: VALIDATION_TYPES.INTEGER,
          required: true,
        },
      ],
    },
  ];

  static submitQuizSchema = [
    {
      field: 'quizId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'answers',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'questionId',
          type: VALIDATION_TYPES.INTEGER,
          required: true,
        },
        {
          field: 'questionType',
          type: VALIDATION_TYPES.CUSTOM,
          required: true,
          validate: (value) => Object.values(QUESTION_TYPES).includes(value),
          message: 'Invalid question type',
        },
        {
          field: 'optionId',
          type: VALIDATION_TYPES.INTEGER,
          required: true,
          dependsOn: {
            field: 'questionType',
            value: QUESTION_TYPES.MULTIPLE_CHOICE,
          },
        },
        {
          field: 'textAnswer',
          type: VALIDATION_TYPES.STRING,
          required: true,
          dependsOn: {
            field: 'questionType',
            value: QUESTION_TYPES.SHORT_ANSWER,
          },
        },
      ],
    },
  ];

  static updateQuizStatusSchema = [
    {
      field: 'title',
      type: VALIDATION_TYPES.STRING,
      required: true,
    },
    {
      field: 'status',
      type: VALIDATION_TYPES.CUSTOM,
      required: true,
      validate: (value) => Object.values(QUIZ_STATUS).includes(value),
      message: 'Invalid quiz status',
    },
    {
      field: 'scheduledAt',
      type: VALIDATION_TYPES.DATETIME,
      required: true,
    },
    {
      field: 'timeLimit',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'passingScore',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'instructions',
      type: VALIDATION_TYPES.STRING,
      required: false,
    },
  ];

  static updateQuestionSchema = [
    {
      field: 'quizId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'questionIds',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.INTEGER,
    },
  ];

  static deleteQuestionSchema = [
    {
      field: 'questionId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'quizId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
  ];

  static addQuestionBankSchema = [
    {
      field: 'subjectId',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
    },
    {
      field: 'questions',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      schema: [
        {
          field: 'questionText',
          type: VALIDATION_TYPES.STRING,
          required: true,
        },
        {
          field: 'questionType',
          type: VALIDATION_TYPES.CUSTOM,
          required: true,
          validate: (value) => Object.values(QUESTION_TYPES).includes(value),
          message: 'Invalid question type',
        },
        {
          field: 'questionOptions',
          type: VALIDATION_TYPES.ARRAY,
          required: true,
          arrayType: VALIDATION_TYPES.OBJECT,
          schema: [
            {
              field: 'optionText',
              type: VALIDATION_TYPES.STRING,
              required: true,
            },
            {
              field: 'isCorrect',
              type: VALIDATION_TYPES.BOOLEAN,
              required: true,
            },
          ],
          dependsOn: {
            field: 'questionType',
            value: QUESTION_TYPES.MULTIPLE_CHOICE,
          },
        },
        {
          field: 'points',
          type: VALIDATION_TYPES.INTEGER,
          required: true,
        },
      ],
    },
  ];
}
