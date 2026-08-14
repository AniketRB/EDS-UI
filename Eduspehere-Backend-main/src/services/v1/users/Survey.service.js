import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { SURVEY_FORM_STATUS, SURVEY_STATUS_TRANSITIONS } from '@/utils/constants/db.constant.js';

export class SurveyService {
  // ------------------------------------
  // Form Management
  // ------------------------------------

  /**
   * Creates a new survey form with optional fields and audience targeting.
   * All three writes (form, fields, audience) run inside a single transaction.
   * Returns the full form with details via #getFormWithDetails.
   *
   * @param {string} userId - ID of the creator (admin/staff)
   * @param {object} data
   * @param {string}   data.formTitle
   * @param {string}  [data.formDescription]
   * @param {boolean} [data.allowAnonymous=false]
   * @param {boolean} [data.allowMultipleResponses=false]
   * @param {boolean} [data.isCollegeLevel=false] - When true, the survey targets the
   *                  entire college and audience rows are skipped.
   * @param {Date}    [data.deadline]
   * @param {Array}   [data.audience] - [{ courseId, branchId, semesterId }] — ignored
   *                  when isCollegeLevel is true.
   * @param {Array}   [data.fields]   - [{ fieldLabel, fieldType, isRequired, position, config, ... }]
   * @returns {Promise<object>} Created form with fields, audience, and response count
   */
  static createForm = async (userId, data) => {
    try {
      const {
        formTitle,
        formDescription,
        allowAnonymous,
        allowMultipleResponses,
        isCollegeLevel,
        deadline,
        audience = [],
        fields,
      } = data;
      const collegeLevel = isCollegeLevel ?? false;

      const form = await prisma.$transaction(async (tx) => {
        const created = await tx.surveyforminfo.create({
          data: {
            form_title: formTitle,
            form_description: formDescription ?? null,
            creator_id: userId,
            allow_anonymous: allowAnonymous ?? false,
            allow_multiple_responses: allowMultipleResponses ?? false,
            is_college_level: collegeLevel,
            deadline: deadline ?? null,
          },
        });

        if (fields?.length) {
          await tx.surveyformfieldinfo.createMany({
            data: fields.map((f) => ({
              form_id: created.form_id,
              field_label: f.fieldLabel,
              field_description: f.fieldDescription ?? null,
              field_type: f.fieldType,
              is_required: f.isRequired ?? false,
              position: f.position,
              config: f.config ?? null,
            })),
          });
        }

        // Audience rows are meaningless when the form is college-level; skip them.
        if (!collegeLevel && audience?.length) {
          await tx.surveyformaudienceinfo.createMany({
            data: audience.map((a) => ({
              form_id: created.form_id,
              course_id: a.courseId,
              branch_id: a.branchId,
              semester_id: a.semesterId,
            })),
          });
        }

        return created;
      });

      return await SurveyService.#getFormWithDetails(form.form_id);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Returns a paginated list of survey forms created by the given user.
   * Includes audience rows (raw IDs), field/response counts, and settings.
   * Does NOT include field definitions — use getFormById for that.
   *
   * @param {string} userId
   * @param {{ page?: number, limit?: number }} [pagination]
   * @returns {Promise<{ forms: Array, total: number, page: number, limit: number }>}
   */
  static getForms = async (userId, { page = 1, limit = 10 } = {}, isSuperAdmin = false) => {
    try {
      const skip = (page - 1) * limit;

      const [forms, total] = await Promise.all([
        prisma.surveyforminfo.findMany({
          where: {
            ...(!isSuperAdmin ? { creator_id: userId } : {}),
            deleted_at: null,
          },
          select: {
            form_id: true,
            form_title: true,
            form_description: true,
            status: true,
            allow_anonymous: true,
            allow_multiple_responses: true,
            is_college_level: true,
            deadline: true,
            created_at: true,
            updated_at: true,
            _count: { select: { responses: true, fields: true } },
            audience: true,
          },
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
        }),
        prisma.surveyforminfo.count({
          where: {
            ...(!isSuperAdmin ? { creator_id: userId } : {}),
            deleted_at: null,
          },
        }),
      ]);

      return { forms, total, page, limit };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Returns full details of a single form including fields and resolved audience names.
   * Enforces ownership — only the creator can fetch.
   *
   * @param {string} formId
   * @param {string} userId
   * @returns {Promise<object>} Form with fields, audience (with resolved names), and response count
   */
  static getFormById = async (formId, userId) => {
    try {
      const form = await SurveyService.#getFormWithDetails(formId);

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);

      return form;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Updates a survey form. Only allowed while status is DRAFT.
   * Fields and audience are replaced wholesale when provided (delete + re-insert).
   * Omit a key entirely to leave it unchanged.
   *
   * @param {string} formId
   * @param {string} userId
   * @param {object} data - Partial update; only provided keys are applied
   * @returns {Promise<object>} Updated form with full details
   */
  static updateForm = async (formId, userId, data) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);
      if (form.status !== SURVEY_FORM_STATUS.DRAFT) {
        throw new CustomError('Only DRAFT forms can be edited', 400);
      }

      const {
        formTitle,
        formDescription,
        allowAnonymous,
        allowMultipleResponses,
        isCollegeLevel,
        deadline,
        audience,
        fields,
      } = data;

      await prisma.$transaction(async (tx) => {
        await tx.surveyforminfo.update({
          where: { form_id: formId },
          data: {
            ...(formTitle !== undefined && { form_title: formTitle }),
            ...(formDescription !== undefined && { form_description: formDescription }),
            ...(allowAnonymous !== undefined && { allow_anonymous: allowAnonymous }),
            ...(allowMultipleResponses !== undefined && {
              allow_multiple_responses: allowMultipleResponses,
            }),
            ...(isCollegeLevel !== undefined && { is_college_level: isCollegeLevel }),
            ...(deadline !== undefined && { deadline }),
          },
        });

        // Toggling college-level on wipes any existing audience rows. Toggling
        // it off leaves audience handling to the caller's `audience` payload.
        if (isCollegeLevel === true) {
          await tx.surveyformaudienceinfo.deleteMany({ where: { form_id: formId } });
        }

        // Replace fields if provided — delete all existing then bulk-insert the new set
        if (fields !== undefined) {
          await tx.surveyformfieldinfo.deleteMany({ where: { form_id: formId } });
          if (fields.length) {
            await tx.surveyformfieldinfo.createMany({
              data: fields.map((f) => ({
                form_id: formId,
                field_label: f.fieldLabel,
                field_description: f.fieldDescription ?? null,
                field_type: f.fieldType,
                is_required: f.isRequired ?? false,
                position: f.position,
                config: f.config ?? null,
              })),
            });
          }
        }

        // Replace audience if provided — same delete + re-insert strategy.
        // Skip entirely when isCollegeLevel was set to true above; the wipe
        // already happened and audience rows would contradict the flag.
        if (audience !== undefined && isCollegeLevel !== true) {
          await tx.surveyformaudienceinfo.deleteMany({ where: { form_id: formId } });
          if (audience.length) {
            await tx.surveyformaudienceinfo.createMany({
              data: audience.map((a) => ({
                form_id: formId,
                course_id: a.courseId,
                branch_id: a.branchId,
                semester_id: a.semesterId,
              })),
            });
          }
        }
      });

      return await SurveyService.#getFormWithDetails(formId);
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Transitions a form to a new status following the allowed state machine.
   * Archiving also soft-deletes the form (sets deleted_at) so it is excluded
   * from future list queries but responses remain intact.
   *
   * Allowed transitions (defined in SURVEY_STATUS_TRANSITIONS):
   *   DRAFT → ACTIVE | ARCHIVED
   *   ACTIVE → CLOSED
   *   CLOSED → ARCHIVED
   *
   * @param {string} formId
   * @param {string} userId
   * @param {string} newStatus - Target status key from SURVEY_FORM_STATUS
   * @returns {Promise<{ form_id, form_title, status, updated_at }>}
   */
  static changeStatus = async (formId, userId, newStatus) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);

      const allowedTransitions = SURVEY_STATUS_TRANSITIONS[form.status] ?? [];
      if (!allowedTransitions.includes(newStatus)) {
        throw new CustomError(`Cannot transition from ${form.status} to ${newStatus}`, 400);
      }

      const updated = await prisma.surveyforminfo.update({
        where: { form_id: formId },
        data: {
          status: newStatus,
          // Soft-delete on archive so the form is hidden from list queries
          ...(newStatus === SURVEY_FORM_STATUS.ARCHIVED && { deleted_at: new Date() }),
        },
        select: {
          form_id: true,
          form_title: true,
          form_description: true,
          status: true,
          updated_at: true,
          is_college_level: true,
          audience: {
            select: { course_id: true, branch_id: true, semester_id: true },
          },
        },
      });

      return updated;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  // ------------------------------------
  // Responses
  // ------------------------------------

  /**
   * Returns a paginated list of responses for a form.
   * Each response includes the submitting student's name/email and an answer count.
   * student is null when allow_anonymous is true and the response was submitted anonymously.
   *
   * @param {string} formId
   * @param {string} userId - Must be the form creator
   * @param {{ page?: number, limit?: number }} [pagination]
   * @returns {Promise<{ responses: Array, total: number, page: number, limit: number }>}
   */
  static getResponses = async (formId, userId, { page = 1, limit = 20 } = {}) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);

      const skip = (page - 1) * limit;

      const [responses, total] = await Promise.all([
        prisma.surveyformresponseinfo.findMany({
          where: { form_id: formId },
          include: {
            student: {
              select: {
                student_id: true,
                student_full_name: true,
                student_email: true,
              },
            },
            _count: { select: { answers: true } },
          },
          orderBy: { submitted_at: 'desc' },
          skip,
          take: limit,
        }),
        prisma.surveyformresponseinfo.count({ where: { form_id: formId } }),
      ]);

      return { responses, total, page, limit };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Returns a single response with all answers and their associated field metadata,
   * ordered by field position. Verifies the response belongs to the requested form.
   *
   * @param {string} formId
   * @param {string} responseId
   * @param {string} userId - Must be the form creator
   * @returns {Promise<object>} Response with student info and ordered answers
   */
  static getResponseById = async (formId, responseId, userId) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);

      const response = await prisma.surveyformresponseinfo.findUnique({
        where: { response_id: responseId },
        include: {
          student: {
            select: {
              student_id: true,
              student_full_name: true,
              student_email: true,
            },
          },
          answers: {
            include: {
              field: {
                select: {
                  field_id: true,
                  field_label: true,
                  field_type: true,
                  position: true,
                },
              },
            },
            orderBy: { field: { position: 'asc' } },
          },
        },
      });

      if (!response || response.form_id !== formId) {
        throw new CustomError('Response not found', 404);
      }

      return response;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  // ------------------------------------
  // Analytics
  // ------------------------------------

  /**
   * Computes per-field analytics for a form.
   * Aggregation strategy varies by field type (see #aggregateField):
   *   - Choice types  → option tally (breakdown object)
   *   - Rating/Number → average, min, max
   *   - Text types    → raw response array
   *
   * @param {string} formId
   * @param {string} userId - Must be the form creator
   * @returns {Promise<{ form_id, form_title, total_responses, fields: Array }>}
   */
  static getAnalytics = async (formId, userId) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
        include: {
          fields: { orderBy: { position: 'asc' } },
        },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.creator_id !== userId) throw new CustomError('Unauthorized', 403);

      const totalResponses = await prisma.surveyformresponseinfo.count({
        where: { form_id: formId, is_complete: true },
      });

      const fieldAnalytics = await Promise.all(
        form.fields.map((field) => SurveyService.#aggregateField(field, formId)),
      );

      return {
        form_id: formId,
        form_title: form.form_title,
        total_responses: totalResponses,
        fields: fieldAnalytics,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  // ------------------------------------
  // Private helpers
  // ------------------------------------

  /**
   * Fetches a form with its fields (ordered by position), audience rows with
   * resolved course/branch/semester names, and a total response count.
   * Used internally after create and update to return a consistent shape.
   *
   * @param {string} formId
   * @returns {Promise<object|null>}
   */
  static #getFormWithDetails = async (formId) => {
    return prisma.surveyforminfo.findUnique({
      where: { form_id: formId },
      include: {
        fields: { orderBy: { position: 'asc' } },
        audience: {
          include: {
            courseinfo: { select: { course_id: true, course_name: true } },
            branchinfo: { select: { branch_id: true, branch_name: true } },
            semesterinfo: { select: { semester_id: true, semester_name: true } },
          },
        },
        _count: { select: { responses: true } },
      },
    });
  };

  /**
   * Aggregates all answers for a single field across all responses of a form.
   * Returns different shapes depending on field type:
   *
   *   Choice (SINGLE_CHOICE, MULTIPLE_CHOICE, DROPDOWN, YES_NO):
   *     { breakdown: { [option]: count } }
   *
   *   Numeric (RATING, NUMBER):
   *     { average, min, max }
   *
   *   Text (SHORT_TEXT, LONG_TEXT) and DATE:
   *     { responses: string[] }
   *
   * All shapes include field_id, field_label, field_type, and total_answered.
   *
   * @param {object} field - Field row from surveyformfieldinfo
   * @param {string} formId
   * @returns {Promise<object>}
   */
  static #aggregateField = async (field, formId) => {
    const CHOICE_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'DROPDOWN', 'YES_NO'];
    const TEXT_TYPES = ['SHORT_TEXT', 'LONG_TEXT'];

    const answers = await prisma.surveyformanswerinfo.findMany({
      where: { field_id: field.field_id, response: { form_id: formId } },
      select: { text_value: true, option_values: true },
    });

    const totalAnswered = answers.length;

    if (CHOICE_TYPES.includes(field.field_type)) {
      // Tally each selected option across all responses (supports multi-select)
      const tally = {};
      for (const answer of answers) {
        const selected = Array.isArray(answer.option_values) ? answer.option_values : [];
        for (const opt of selected) {
          tally[opt] = (tally[opt] || 0) + 1;
        }
      }
      return {
        field_id: field.field_id,
        field_label: field.field_label,
        field_type: field.field_type,
        total_answered: totalAnswered,
        breakdown: tally,
      };
    }

    if (field.field_type === 'RATING' || field.field_type === 'NUMBER') {
      const nums = answers.map((a) => parseFloat(a.text_value)).filter((n) => !isNaN(n));
      const avg = nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0;
      const min = nums.length ? Math.min(...nums) : null;
      const max = nums.length ? Math.max(...nums) : null;
      return {
        field_id: field.field_id,
        field_label: field.field_label,
        field_type: field.field_type,
        total_answered: totalAnswered,
        average: parseFloat(avg.toFixed(2)),
        min,
        max,
      };
    }

    if (TEXT_TYPES.includes(field.field_type)) {
      return {
        field_id: field.field_id,
        field_label: field.field_label,
        field_type: field.field_type,
        total_answered: totalAnswered,
        responses: answers.map((a) => a.text_value).filter(Boolean),
      };
    }

    // DATE and any future field types — return raw text values
    return {
      field_id: field.field_id,
      field_label: field.field_label,
      field_type: field.field_type,
      total_answered: totalAnswered,
      responses: answers.map((a) => a.text_value).filter(Boolean),
    };
  };
}
