import axios from 'axios';
import { CustomError } from '@/services/core/CustomResponse.js';

export class GeminiAIService {
  /**
   * Gemini API Configuration
   */
  static GEMINI_API_URL =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent';
  static GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  /**
   * Question Type Templates
   */
  static QUESTION_TYPE_CONFIG = {
    MULTIPLE_CHOICE: {
      label: 'Multiple Choice (Multiple Answers)',
      minOptions: 4,
      maxOptions: 6,
      description: 'Students can select multiple correct answers',
    },
    SINGLE_CHOICE: {
      label: 'Single Choice (One Answer)',
      minOptions: 4,
      maxOptions: 6,
      description: 'Students can select only one correct answer',
    },
    TRUE_FALSE: {
      label: 'True/False',
      minOptions: 2,
      maxOptions: 2,
      description: 'Students choose between True or False',
    },
    SHORT_ANSWER: {
      label: 'Short Answer (Text)',
      minOptions: 0,
      maxOptions: 0,
      description: 'Students provide a text answer',
    },
  };

  /**
   * Generate Quiz Questions using Gemini AI
   * @param {Object} params - Generation parameters
   * @param {string} params.subjectName - The subject name
   * @param {string} params.questionType - Question type (MULTIPLE_CHOICE, SINGLE_CHOICE, TRUE_FALSE, SHORT_ANSWER)
   * @param {string} params.context - Additional context or hints for question generation
   * @param {number} params.count - Number of questions to generate (default: 1)
   * @param {string} params.difficulty - Difficulty level (easy, medium, hard)
   * @param {number} params.points - Points per question (default: 5)
   * @returns {Promise<Array>} Generated questions in quiz format
   */
  static async generateQuizQuestions({
    subjectName,
    questionType = 'SINGLE_CHOICE',
    context = '',
    count = 1,
    difficulty = 'medium',
    points = 1,
  }) {
    try {
      // Validate API key
      if (!this.GEMINI_API_KEY) {
        throw new CustomError('Gemini API key not configured', 500);
      }

      // Validate question type
      if (!this.QUESTION_TYPE_CONFIG[questionType]) {
        throw new CustomError(`Invalid question type: ${questionType}`, 400);
      }

      // Validate parameters
      if (!subjectName || subjectName.trim().length === 0) {
        throw new CustomError('Subject name is required', 400);
      }

      if (count < 1 || count > 10) {
        throw new CustomError('Question count must be between 1 and 10', 400);
      }

      // Generate the prompt
      const prompt = this._buildPrompt({
        subjectName,
        questionType,
        context,
        count,
        difficulty,
        points,
      });

      // Make API request
      const response = await axios.post(
        this.GEMINI_API_URL,
        {
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 2048,
          },
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': this.GEMINI_API_KEY,
          },
          timeout: 30000, // 30 seconds timeout
        },
      );

      // Extract generated content
      const generatedText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!generatedText) {
        throw new CustomError('No content generated from Gemini API', 500);
      }

      // Parse and format the generated questions
      const questions = this._parseGeneratedQuestions(generatedText, questionType, points);

      return questions;
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      // Handle axios errors
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;

        if (status === 400) {
          throw new CustomError(
            `Invalid request to Gemini API: ${errorData.error?.message || 'Bad request'}`,
            400,
          );
        } else if (status === 401) {
          throw new CustomError('Invalid Gemini API key', 401);
        } else if (status === 403) {
          throw new CustomError('Gemini API access forbidden', 403);
        } else if (status === 429) {
          throw new CustomError('Gemini API rate limit exceeded', 429);
        } else {
          throw new CustomError(
            `Gemini API error: ${errorData.error?.message || 'Unknown error'}`,
            status,
          );
        }
      } else if (error.request) {
        throw new CustomError('Failed to connect to Gemini API', 503);
      } else {
        throw new CustomError(`Question generation failed: ${error.message}`, 500);
      }
    }
  }

  /**
   * Build AI prompt for question generation
   * @private
   */
  static _buildPrompt({ subjectName, questionType, context, count, difficulty, points }) {
    const typeConfig = this.QUESTION_TYPE_CONFIG[questionType];

    let prompt = `You are an expert educator creating quiz questions for ${subjectName}.

REQUIREMENTS:
- Generate exactly ${count} ${difficulty} level question(s)
- Question type: ${typeConfig.label}
- Each question worth ${points} points
- ${typeConfig.description}`;

    if (context && context.trim()) {
      prompt += `\n- Additional context: ${context.trim()}`;
    }

    prompt += `\n\nFORMAT YOUR RESPONSE AS VALID JSON ARRAY:
[
  {
    "questionText": "Your question here?",
    "questionType": "${questionType}",
    "points": ${points},`;

    if (questionType !== 'SHORT_ANSWER') {
      prompt += `
    "questionOptions": [
      {
        "optionText": "Option A text",
        "isCorrect": true
      },
      {
        "optionText": "Option B text", 
        "isCorrect": false
      }`;

      if (typeConfig.minOptions > 2) {
        prompt += `,
      {
        "optionText": "Option C text",
        "isCorrect": false
      },
      {
        "optionText": "Option D text",
        "isCorrect": false
      }`;
      }

      prompt += `
    ]`;
    } else {
      prompt += `
    "questionOptions": []`;
    }

    prompt += `
  }
]

IMPORTANT RULES:
1. Return ONLY valid JSON, no markdown formatting or extra text
2. For ${questionType}: `;

    switch (questionType) {
      case 'SINGLE_CHOICE':
        prompt += 'Exactly ONE option should have "isCorrect": true';
        break;
      case 'MULTIPLE_CHOICE':
        prompt += 'Multiple options can have "isCorrect": true (at least 1)';
        break;
      case 'TRUE_FALSE':
        prompt += 'Only "True" and "False" options, exactly one correct';
        break;
      case 'SHORT_ANSWER':
        prompt += 'No options needed, just the question text';
        break;
    }

    prompt += `
3. Questions should be clear, unambiguous, and educationally valuable
4. Options should be plausible but clearly distinguishable
5. Ensure proper grammar and spelling
6. Make questions relevant to ${subjectName}`;

    return prompt;
  }

  /**
   * Parse and validate generated questions from AI response
   * @private
   */
  static _parseGeneratedQuestions(generatedText, questionType, points) {
    try {
      // Clean the response - remove any markdown formatting
      let cleanedText = generatedText.trim();

      // Remove markdown code blocks if present
      cleanedText = cleanedText.replace(/```json\n?/g, '').replace(/```\n?/g, '');

      // Parse JSON
      const parsedQuestions = JSON.parse(cleanedText);

      // Ensure it's an array
      const questionsArray = Array.isArray(parsedQuestions) ? parsedQuestions : [parsedQuestions];

      // Validate and format each question
      const validatedQuestions = questionsArray.map((question, index) => {
        return this._validateQuestion(question, questionType, points, index);
      });

      return validatedQuestions;
    } catch (parseError) {
      // If JSON parsing fails, try to extract JSON from the text
      const jsonMatch = generatedText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        try {
          const extractedJson = JSON.parse(jsonMatch[0]);
          const questionsArray = Array.isArray(extractedJson) ? extractedJson : [extractedJson];
          return questionsArray.map((question, index) => {
            return this._validateQuestion(question, questionType, points, index);
          });
        } catch (secondParseError) {
          throw new CustomError('Failed to parse generated questions as JSON', 500);
        }
      }

      throw new CustomError('Generated content is not in valid JSON format', 500);
    }
  }

  /**
   * Validate individual question structure
   * @private
   */
  static _validateQuestion(question, expectedType, expectedPoints, index) {
    const questionNum = index + 1;

    // Validate required fields
    if (!question.questionText || typeof question.questionText !== 'string') {
      throw new CustomError(`Question ${questionNum}: Missing or invalid question text`, 400);
    }

    if (!question.questionType || question.questionType !== expectedType) {
      question.questionType = expectedType; // Fix the type
    }

    if (!question.points || typeof question.points !== 'number') {
      question.points = expectedPoints; // Fix the points
    }

    // Validate options based on question type
    const typeConfig = this.QUESTION_TYPE_CONFIG[expectedType];

    if (expectedType !== 'SHORT_ANSWER') {
      if (!Array.isArray(question.questionOptions)) {
        throw new CustomError(`Question ${questionNum}: Missing or invalid options array`, 400);
      }

      const optionsCount = question.questionOptions.length;
      if (optionsCount < typeConfig.minOptions || optionsCount > typeConfig.maxOptions) {
        throw new CustomError(
          `Question ${questionNum}: Expected ${typeConfig.minOptions}-${typeConfig.maxOptions} options, got ${optionsCount}`,
          400,
        );
      }

      // Validate each option
      question.questionOptions.forEach((option, optIndex) => {
        if (!option.optionText || typeof option.optionText !== 'string') {
          throw new CustomError(
            `Question ${questionNum}, Option ${optIndex + 1}: Missing or invalid option text`,
            400,
          );
        }

        if (typeof option.isCorrect !== 'boolean') {
          throw new CustomError(
            `Question ${questionNum}, Option ${optIndex + 1}: Missing or invalid isCorrect field`,
            400,
          );
        }
      });

      // Validate correct answers count
      const correctAnswers = question.questionOptions.filter((opt) => opt.isCorrect);

      switch (expectedType) {
        case 'SINGLE_CHOICE':
        case 'TRUE_FALSE':
          if (correctAnswers.length !== 1) {
            throw new CustomError(
              `Question ${questionNum}: ${expectedType} must have exactly 1 correct answer`,
              400,
            );
          }
          break;
        case 'MULTIPLE_CHOICE':
          if (correctAnswers.length < 1) {
            throw new CustomError(
              `Question ${questionNum}: MULTIPLE_CHOICE must have at least 1 correct answer`,
              400,
            );
          }
          break;
      }
    } else {
      // SHORT_ANSWER should have empty options array
      question.questionOptions = [];
    }

    return {
      questionText: question.questionText.trim(),
      questionType: question.questionType,
      points: question.points,
      questionOptions: question.questionOptions || [],
    };
  }

  /**
   * Generate single question (convenience method)
   * @param {Object} params - Generation parameters
   * @returns {Promise<Object>} Single generated question
   */
  static async generateSingleQuestion(params) {
    const questions = await this.generateQuizQuestions({ ...params, count: 1 });
    return questions[0];
  }

  static async generateSparkDrafts({ type, count, theme, gradeBand, tone, context = '' }) {
    if (!this.GEMINI_API_KEY) {
      throw new CustomError('Gemini API key not configured', 500);
    }
    const formatRule =
      type === 'MCQ'
        ? '"options": ["Option 1", "Option 2", "Option 3", "Option 4"] with 2 to 8 balanced, non-scored choices'
        : '"options": []';
    const prompt = `You create safe, inclusive daily reflection prompts called Sparks for school students.

Generate exactly ${count} ${type === 'MCQ' ? 'multiple-choice poll' : 'open-response'} Sparks.
Grade or age band: ${gradeBand}
Theme: ${theme}
Tone: ${tone}
${context ? `Additional school context: ${context}` : ''}

Return only a valid JSON array. Each item must be:
{
  "promptText": "A clear prompt between 10 and 1000 characters",
  "category": "A short category",
  ${formatRule}
}

Rules:
- Sparks are reflective or participatory, never scored tests.
- MCQ choices must not identify a correct answer.
- Keep language age-appropriate, culturally inclusive, and free of personal-data requests.
- Avoid medical, legal, diagnostic, political persuasion, or unsafe advice.
- Do not use markdown or add commentary outside the JSON array.`;

    try {
      const response = await axios.post(
        this.GEMINI_API_URL,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.75,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
          },
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': this.GEMINI_API_KEY,
          },
          timeout: 30000,
        },
      );
      const generatedText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!generatedText) throw new CustomError('No Spark content was generated', 502);
      const parsed = JSON.parse(
        generatedText
          .trim()
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, ''),
      );
      if (!Array.isArray(parsed) || parsed.length !== count) {
        throw new CustomError(
          `AI returned ${Array.isArray(parsed) ? parsed.length : 0} of ${count} requested Sparks`,
          502,
        );
      }
      return parsed.map((item, index) => {
        const promptText = String(item?.promptText ?? '').trim();
        const category = String(item?.category ?? theme)
          .trim()
          .slice(0, 80);
        const options = Array.isArray(item?.options)
          ? item.options.map((option) => String(option).trim()).filter(Boolean)
          : [];
        if (promptText.length < 10 || promptText.length > 1000) {
          throw new CustomError(`Generated Spark ${index + 1} has invalid prompt text`, 502);
        }
        if (
          type === 'MCQ' &&
          (options.length < 2 ||
            options.length > 8 ||
            options.some((option) => option.length > 300))
        ) {
          throw new CustomError(`Generated Spark ${index + 1} has invalid options`, 502);
        }
        return {
          promptText,
          category,
          gradeBand,
          options: type === 'MCQ' ? options : [],
        };
      });
    } catch (error) {
      if (error instanceof CustomError) throw error;
      if (error.response?.status === 429) {
        throw new CustomError('AI generation is temporarily busy. Try again shortly.', 429);
      }
      if (error.response) {
        throw new CustomError('AI generation could not be completed', 502);
      }
      if (error.request) {
        throw new CustomError('Could not connect to the AI generation service', 503);
      }
      throw new CustomError('AI returned content that could not be validated', 502);
    }
  }

  /**
   * Test API connection
   * @returns {Promise<boolean>} Connection status
   */
  static async testConnection() {
    try {
      const testResponse = await this.generateSingleQuestion({
        subjectName: 'General Knowledge',
        questionType: 'TRUE_FALSE',
        context: 'Simple test question',
        difficulty: 'easy',
      });

      return !!testResponse.questionText;
    } catch (error) {
      throw new CustomError(`API connection test failed: ${error.message}`, 500);
    }
  }
}
