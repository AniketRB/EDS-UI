import { Prisma } from '@prisma/client';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

/**
 * Read-only aggregator for the Campus Wall feed.
 *
 * Owns the wall-shaped reads that mix data from multiple domain models
 * (thoughts, portfolios, …) so each domain service stays focused on its
 * own management/write code. Cache key ownership lives with the
 * controller; this service just returns fresh data.
 */
export class CampusWallService {
  /**
   * Featured (non-deleted) thoughts, newest first.
   * @returns {Promise<Array>}
   */
  static async getFeaturedThoughts() {
    try {
      return await prisma.studentthoughtsinfo.findMany({
        where: { is_featured: true, deleted_at: null },
        select: {
          thought_id: true,
          thought_text: true,
          created_at: true,
          featured_at: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
              profile_picture: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Growth-rating leaderboard, assembled from the growthmetertimeline
   * table — each student's *latest* timeline entry is their current
   * rating. studentinfo.student_rating is intentionally NOT the source
   * here; the timeline is the canonical audit trail and matches how
   * faculty interact with the growth meter.
   *
   * Used by both the global (campus-wide) and class-scoped (course +
   * branch + semester) views. Filters out alumni and unverified students —
   * leaderboard is for *active* enrolled students only.
   *
   * Modes:
   *   - Global: pass `threshold` (from THRESHOLD_RATING); students must
   *     have at least one timeline entry AND a current rating >= threshold.
   *   - Class:  pass class triple + `includeUnrated: true` so every
   *     classmate appears (unrated students render at rating 0).
   *
   * Rank is assigned in JS using standard ranking (1, 2, 2, 4) so ties
   * share a position and the next rank skips. The per-student "latest
   * entry" sub-select is the heavier part of this query; we cache the
   * whole result for 15 min and bust on any timeline write.
   *
   * @param {object} opts
   * @param {number} [opts.threshold=0]       - Min current rating to include
   * @param {number} [opts.courseId]          - Restrict to this course
   * @param {number} [opts.branchId]          - Restrict to this branch
   * @param {number} [opts.semesterId]        - Restrict to this semester
   * @param {boolean} [opts.includeUnrated]   - Include students with no timeline entry yet
   * @returns {Promise<Array>} Ranked rows with student profile + current rating
   */
  static async getLeaderboard({
    threshold = 0,
    courseId,
    branchId,
    semesterId,
    includeUnrated = false,
  } = {}) {
    try {
      // Class scope and unrated handling are conditional WHERE fragments.
      // Prisma.sql interpolates as parameters (not concat) so this stays
      // injection-safe even with composed pieces.
      const classFilter =
        courseId !== undefined
          ? Prisma.sql`AND s.student_course_id = ${courseId} AND s.branch_id = ${branchId} AND s.semester_id = ${semesterId}`
          : Prisma.empty;
      const unratedFilter = includeUnrated ? Prisma.empty : Prisma.sql`AND g.value IS NOT NULL`;

      // One round-trip:
      //   • LATERAL pulls each student's latest timeline entry (the only
      //     candidate that matters for "current rating")
      //   • RANK() OVER (...) is standard ranking (1, 2, 2, 4) computed in-DB
      //   • Threshold + class + verified filters all push to SQL — no
      //     fetch-then-filter in JS
      const rows = await prisma.$queryRaw`
        SELECT
          s.student_id,
          s.student_full_name,
          s.profile_picture,
          s.student_course_id,
          s.branch_id,
          s.semester_id,
          c.course_name,
          b.branch_name,
          COALESCE(g.value, 0)::float AS student_rating,
          g.created_at AS rated_at,
          RANK() OVER (ORDER BY COALESCE(g.value, 0) DESC)::INT AS rank
        FROM studentinfo s
        LEFT JOIN courseinfo c ON c.course_id = s.student_course_id
        LEFT JOIN branchinfo b ON b.branch_id = s.branch_id
        LEFT JOIN LATERAL (
          SELECT value, created_at
          FROM growthmetertimeline
          WHERE student_id = s.student_id
          ORDER BY created_at DESC
          LIMIT 1
        ) g ON TRUE
        WHERE s.is_student_verified = true
          AND s.is_student_alumni = false
          ${classFilter}
          ${unratedFilter}
          AND COALESCE(g.value, 0) >= ${threshold}
        ORDER BY student_rating DESC, s.student_full_name ASC;
      `;

      // Re-nest course/branch so the response shape matches what the
      // frontend already consumes (row.courseinfo?.course_name etc).
      return rows.map((r) => ({
        student_id: r.student_id,
        student_full_name: r.student_full_name,
        profile_picture: r.profile_picture,
        student_course_id: r.student_course_id,
        branch_id: r.branch_id,
        semester_id: r.semester_id,
        courseinfo: r.course_name ? { course_name: r.course_name } : null,
        branchinfo: r.branch_name ? { branch_name: r.branch_name } : null,
        student_rating: Number(r.student_rating),
        rated_at: r.rated_at,
        rank: Number(r.rank),
      }));
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }

  /**
   * Every student whose portfolio is set to public. The student's own
   * `is_public` toggle is the gate — no admin curation. Newest-updated
   * portfolios surface first so recently-refreshed profiles get visibility.
   * @returns {Promise<Array>}
   */
  static async getPublicPortfolios() {
    try {
      return await prisma.studentportfolioinfo.findMany({
        where: { is_public: true },
        select: {
          portfolio_id: true,
          portfolio_slug: true,
          custom_slug: true,
          custom_headline: true,
          theme: true,
          updated_at: true,
          studentinfo: {
            select: {
              student_id: true,
              student_full_name: true,
              profile_picture: true,
              courseinfo: { select: { course_name: true } },
              branchinfo: { select: { branch_name: true } },
            },
          },
        },
        orderBy: { updated_at: 'desc' },
      });
    } catch (error) {
      throw new CustomError(error.message, error.statusCode);
    }
  }
}
