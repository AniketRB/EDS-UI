import { VALIDATION_TYPES } from '@/utils/constants/app.constant.js';

export class StudentQuestionBankSchema {
  static contributeQuestionSchema = [
    {
      field: 'question_text',
      type: VALIDATION_TYPES.STRING,
      required: true,
      minLength: 10,
      maxLength: 1000,
    },
    {
      field: 'question_image_src',
      type: VALIDATION_TYPES.STRING,
      required: false,
      maxLength: 500,
    },
    {
      field: 'question_options',
      type: VALIDATION_TYPES.ARRAY,
      required: true,
      arrayType: VALIDATION_TYPES.OBJECT,
      minItems: 2,
      maxItems: 6,
      schema: [
        {
          field: 'option_text',
          type: VALIDATION_TYPES.STRING,
          required: true,
          minLength: 1,
          maxLength: 200,
        },
        {
          field: 'is_correct',
          type: VALIDATION_TYPES.BOOLEAN,
          required: true,
        },
      ],
    },
    {
      field: 'correct_option',
      type: VALIDATION_TYPES.STRING,
      required: true,
      minLength: 1,
      maxLength: 200,
    },
    {
      field: 'subject_id',
      type: VALIDATION_TYPES.INTEGER,
      required: true,
      min: 1,
    },
    {
      field: 'question_tags',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.STRING,
      maxItems: 10,
    },
  ];

  static updateContributionSchema = [
    {
      field: 'question_text',
      type: VALIDATION_TYPES.STRING,
      required: false,
      minLength: 10,
      maxLength: 1000,
    },
    {
      field: 'question_image_src',
      type: VALIDATION_TYPES.STRING,
      required: false,
      maxLength: 500,
    },
    {
      field: 'question_options',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.OBJECT,
      minItems: 2,
      maxItems: 6,
      schema: [
        {
          field: 'option_text',
          type: VALIDATION_TYPES.STRING,
          required: true,
          minLength: 1,
          maxLength: 200,
        },
        {
          field: 'is_correct',
          type: VALIDATION_TYPES.BOOLEAN,
          required: true,
        },
      ],
    },
    {
      field: 'correct_option',
      type: VALIDATION_TYPES.STRING,
      required: false,
      minLength: 1,
      maxLength: 200,
    },
    {
      field: 'question_tags',
      type: VALIDATION_TYPES.ARRAY,
      required: false,
      arrayType: VALIDATION_TYPES.STRING,
      maxItems: 10,
    },
  ];

  // Validation helpers
  static validateQuestionOptions = (options, correctOption) => {
    if (!Array.isArray(options) || options.length < 2) {
      return { valid: false, message: 'At least 2 options are required' };
    }

    const hasCorrectOption = options.some(
      (option) => option.is_correct === true && option.option_text === correctOption,
    );

    if (!hasCorrectOption) {
      return {
        valid: false,
        message: 'The correct_option must match one of the options marked as correct',
      };
    }

    const correctCount = options.filter((option) => option.is_correct === true).length;
    if (correctCount !== 1) {
      return {
        valid: false,
        message: 'Exactly one option must be marked as correct',
      };
    }

    // Check for duplicate option texts
    const optionTexts = options.map((option) => option.option_text.toLowerCase());
    const uniqueTexts = new Set(optionTexts);
    if (optionTexts.length !== uniqueTexts.size) {
      return {
        valid: false,
        message: 'All options must have unique text',
      };
    }

    return { valid: true };
  };

  static validateQuestionTags = (tags) => {
    if (!Array.isArray(tags)) {
      return { valid: false, message: 'Tags must be an array' };
    }

    // Check for duplicate tags
    const lowerCaseTags = tags.map((tag) => tag.toLowerCase());
    const uniqueTags = new Set(lowerCaseTags);
    if (lowerCaseTags.length !== uniqueTags.size) {
      return {
        valid: false,
        message: 'Tags must be unique (case insensitive)',
      };
    }

    // Check tag length
    const invalidTags = tags.filter(
      (tag) => typeof tag !== 'string' || tag.length < 2 || tag.length > 30,
    );
    if (invalidTags.length > 0) {
      return {
        valid: false,
        message: 'Each tag must be a string between 2 and 30 characters',
      };
    }

    return { valid: true };
  };

  static sanitizeQuestionData = (data) => {
    const sanitized = { ...data };

    // Trim strings
    if (sanitized.question_text) {
      sanitized.question_text = sanitized.question_text.trim();
    }
    if (sanitized.correct_option) {
      sanitized.correct_option = sanitized.correct_option.trim();
    }

    // Sanitize options
    if (sanitized.question_options) {
      sanitized.question_options = sanitized.question_options.map((option) => ({
        ...option,
        option_text: option.option_text.trim(),
      }));
    }

    // Sanitize tags
    if (sanitized.question_tags) {
      sanitized.question_tags = sanitized.question_tags
        .map((tag) => tag.trim().toLowerCase())
        .filter((tag) => tag.length > 0);
    }

    return sanitized;
  };
}
