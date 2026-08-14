import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { SURVEY_FORM_STATUS } from '@/utils/constants/db.constant.js';

export class StudentSurveyService {
  /**
   * Returns all survey forms visible to the student.
   *
   * A form is included if:
   *   - It is ACTIVE (regardless of submission status), OR
   *   - It is CLOSED/ARCHIVED AND the student has already submitted a response
   *     (so students can still view their past submissions after a survey closes)
   *
   * Audience matching uses the wildcard convention:
   *   branch_id = 0 → targets all branches
   *   semester_id = 0 → targets all semesters
   * Students never have 0 in their own profile; 0 only appears in audience records
   * set by admins to mean "everyone in this course".
   *
   * Each form is tagged with is_submitted and submitted_at derived from the
   * student's own response row — the raw responses array is stripped before returning.
   *
   * @param {string} studentId
   * @returns {Promise<Array<object>>} Forms with is_submitted and submitted_at appended
   */
  static getAvailableForms = async (studentId, student_course_id, branch_id, semester_id) => {
    try {
      // Reusable audience filter — matches exact course + wildcard-aware branch/semester
      const audienceFilter = {
        some: {
          course_id: student_course_id,
          branch_id: { in: [0, branch_id] },
          semester_id: { in: [0, semester_id] },
        },
      };

      // A form is visible to a student if it is either college-level or its audience matches.
      const audienceMatch = {
        OR: [{ is_college_level: true }, { audience: audienceFilter }],
      };

      const forms = await prisma.surveyforminfo.findMany({
        where: {
          deleted_at: null,
          AND: [
            audienceMatch,
            {
              OR: [
                // Active surveys — student can still fill these
                { status: SURVEY_FORM_STATUS.ACTIVE },
                // Closed/archived surveys — only shown if the student submitted
                {
                  status: { in: [SURVEY_FORM_STATUS.CLOSED, SURVEY_FORM_STATUS.ARCHIVED] },
                  responses: { some: { student_id: studentId } },
                },
              ],
            },
          ],
        },
        select: {
          form_id: true,
          form_title: true,
          form_description: true,
          status: true,
          allow_anonymous: true,
          allow_multiple_responses: true,
          deadline: true,
          created_at: true,
          _count: { select: { fields: true } },
          // Only fetch this student's own response to compute submission status
          responses: {
            where: { student_id: studentId },
            select: { response_id: true, submitted_at: true, is_complete: true },
          },
        },
        orderBy: { created_at: 'desc' },
      });

      // Strip the raw responses array and replace with flat is_submitted / submitted_at flags
      return forms.map((form) => {
        const submitted = form.responses.length > 0;
        const { responses, ...rest } = form;
        return {
          ...rest,
          is_submitted: submitted,
          submitted_at: submitted ? responses[0].submitted_at : null,
        };
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Returns the full form (with fields ordered by position) for a student to fill in.
   *
   * Guards checked in order:
   *   1. Form exists
   *   2. Form is ACTIVE (not draft/closed/archived)
   *   3. Deadline has not passed
   *   4. Student is in the target audience (wildcard-aware)
   *   5. Student has not already submitted (unless allow_multiple_responses is true)
   *
   * @param {string} formId
   * @param {string} studentId
   * @returns {Promise<object>} Form with fields array ordered by position
   */
  static getFormToFill = async (formId, studentId, student_course_id, branch_id, semester_id) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
        include: {
          fields: { orderBy: { position: 'asc' } },
        },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.status !== SURVEY_FORM_STATUS.ACTIVE) {
        throw new CustomError('This survey is not currently active', 400);
      }
      if (form.deadline && new Date() > new Date(form.deadline)) {
        throw new CustomError('This survey deadline has passed', 400);
      }

      // College-level surveys skip the audience check; everyone is eligible.
      if (!form.is_college_level) {
        // Audience check — branch/semester 0 in the audience record means "all"
        const inAudience = await prisma.surveyformaudienceinfo.findFirst({
          where: {
            form_id: formId,
            course_id: student_course_id,
            branch_id: { in: [0, branch_id] },
            semester_id: { in: [0, semester_id] },
          },
        });

        if (!inAudience) throw new CustomError('You are not eligible to fill this survey', 403);
      }

      // Block re-submission unless the form explicitly allows multiple responses
      if (!form.allow_multiple_responses) {
        const existing = await prisma.surveyformresponseinfo.findFirst({
          where: { form_id: formId, student_id: studentId },
        });
        if (existing) throw new CustomError('You have already submitted this survey', 400);
      }

      return form;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Persists a student's survey response inside a single transaction.
   *
   * Validation performed before the transaction:
   *   - Form is ACTIVE and deadline has not passed
   *   - No duplicate submission (unless allow_multiple_responses)
   *   - All is_required fields have a corresponding answer in the payload
   *   - Unknown field IDs are silently filtered out (fieldMap guard)
   *
   * Storage rules per field type:
   *   - Choice types (SINGLE_CHOICE, MULTIPLE_CHOICE, DROPDOWN, YES_NO):
   *       option_values = string[], text_value = null
   *   - All other types:
   *       text_value = string, option_values = null
   *
   * When allow_anonymous is true the response is saved with student_id = null,
   * meaning it cannot be traced back to any individual student.
   *
   * @param {string} formId
   * @param {string} studentId
   * @param {Array<{ fieldId: string, textValue?: string, optionValues?: string[] }>} answers
   * @returns {Promise<{ response_id: string, submitted_at: Date }>}
   */
  static submitResponse = async (formId, studentId, answers) => {
    try {
      const form = await prisma.surveyforminfo.findUnique({
        where: { form_id: formId },
        include: { fields: true },
      });

      if (!form) throw new CustomError('Survey form not found', 404);
      if (form.status !== SURVEY_FORM_STATUS.ACTIVE) {
        throw new CustomError('This survey is not currently active', 400);
      }
      if (form.deadline && new Date() > new Date(form.deadline)) {
        throw new CustomError('This survey deadline has passed', 400);
      }

      if (!form.allow_multiple_responses) {
        const existing = await prisma.surveyformresponseinfo.findFirst({
          where: { form_id: formId, student_id: studentId },
        });
        if (existing) throw new CustomError('You have already submitted this survey', 400);
      }

      // Server-side required field validation (mirrors client-side check)
      const requiredFields = form.fields.filter((f) => f.is_required);
      const answeredFieldIds = new Set(answers.map((a) => a.fieldId));
      for (const field of requiredFields) {
        if (!answeredFieldIds.has(field.field_id)) {
          throw new CustomError(`Field "${field.field_label}" is required`, 400);
        }
      }

      // Build a map for O(1) field lookup during answer row construction
      const fieldMap = new Map(form.fields.map((f) => [f.field_id, f]));

      const response = await prisma.$transaction(async (tx) => {
        const created = await tx.surveyformresponseinfo.create({
          data: {
            form_id: formId,
            // Null out student identity for anonymous forms
            student_id: form.allow_anonymous ? null : studentId,
            is_complete: true,
          },
        });

        const answerRows = answers
          // Drop any answer referencing a field that doesn't belong to this form
          .filter((a) => fieldMap.has(a.fieldId))
          .map((a) => {
            const field = fieldMap.get(a.fieldId);
            const isChoiceType = [
              'SINGLE_CHOICE',
              'MULTIPLE_CHOICE',
              'DROPDOWN',
              'YES_NO',
            ].includes(field.field_type);

            return {
              response_id: created.response_id,
              field_id: a.fieldId,
              text_value: isChoiceType ? null : (a.textValue ?? null),
              option_values: isChoiceType
                ? Array.isArray(a.optionValues)
                  ? a.optionValues
                  : []
                : null,
            };
          });

        if (answerRows.length) {
          await tx.surveyformanswerinfo.createMany({ data: answerRows });
        }

        return created;
      });

      return { response_id: response.response_id, submitted_at: response.submitted_at };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };

  /**
   * Returns the student's own submitted response for a form, including all
   * answers with their field metadata (label, type, position) ordered by position.
   *
   * Uses findFirst (not findUnique) because response_id is not known to the student —
   * we locate it by the (form_id, student_id) pair instead.
   *
   * Note: anonymous responses have student_id = null and are therefore not
   * retrievable through this method — 404 is returned in that case.
   *
   * @param {string} formId
   * @param {string} studentId
   * @returns {Promise<object>} Response with answers ordered by field position
   */
  static getOwnResponse = async (formId, studentId) => {
    try {
      const response = await prisma.surveyformresponseinfo.findFirst({
        where: { form_id: formId, student_id: studentId },
        include: {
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

      if (!response) throw new CustomError('No response found for this survey', 404);

      return response;
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  };
}
