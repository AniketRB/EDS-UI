import { APIResponse } from '@/services/core/CustomResponse.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { StudentPortfolioService } from '@/services/v1/students/StudentPortfolio.service.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class StudentPortfolioController {
  static async getSettings(req, res, next) {
    try {
      const { studentId } = req.student;
      const settings = await StudentPortfolioService.getSettings(studentId);
      return APIResponse.success(res, settings, 'Portfolio settings fetched');
    } catch (error) {
      next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const { studentId } = req.student;
      const {
        is_public,
        show_skills,
        show_achievements,
        show_about,
        show_career_goal,
        show_growth_meter,
        show_contact_email,
        custom_headline,
        linkedin_url,
        github_url,
        website_url,
        theme,
        featured_achievement_id,
        custom_slug,
      } = req.body;

      const payload = {};
      if (is_public !== undefined) payload.is_public = is_public;
      if (show_skills !== undefined) payload.show_skills = show_skills;
      if (show_achievements !== undefined) payload.show_achievements = show_achievements;
      if (show_about !== undefined) payload.show_about = show_about;
      if (show_career_goal !== undefined) payload.show_career_goal = show_career_goal;
      if (show_growth_meter !== undefined) payload.show_growth_meter = show_growth_meter;
      if (show_contact_email !== undefined) payload.show_contact_email = show_contact_email;
      if (custom_headline !== undefined) payload.custom_headline = custom_headline || null;
      if (linkedin_url !== undefined) payload.linkedin_url = linkedin_url || null;
      if (github_url !== undefined) payload.github_url = github_url || null;
      if (website_url !== undefined) payload.website_url = website_url || null;
      if (theme !== undefined) payload.theme = theme;
      if (featured_achievement_id !== undefined)
        payload.featured_achievement_id = featured_achievement_id || null;
      if (custom_slug !== undefined) payload.custom_slug = custom_slug || null;

      const settings = await StudentPortfolioService.updateSettings(studentId, payload);
      // Bust per-slug public portfolio caches AND the Campus Wall portfolios
      // feed — both `is_public` flips and any visible-field change (headline,
      // theme) should surface immediately on the wall.
      await Promise.all([
        RedisService.del(CACHE_KEYS.STUDENT.PUBLIC_PORTFOLIO_BY_SLUG(settings.portfolio_slug)),
        RedisService.del(CACHE_KEYS.STUDENT.PUBLIC_PORTFOLIO_BY_SLUG(settings.custom_slug)),
        RedisService.del(CACHE_KEYS.CAMPUS_WALL.PORTFOLIOS),
      ]);

      return APIResponse.success(res, settings, 'Portfolio settings updated');
    } catch (error) {
      next(error);
    }
  }
}
