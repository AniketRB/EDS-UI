import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

export class PublicPortfolioService {
  /**
   * Resolve a slug (custom or generated) to a studentId.
   * Also validates that the portfolio is public.
   */
  static async resolveSlug(slug) {
    const settings = await prisma.studentportfolioinfo.findFirst({
      where: {
        OR: [{ portfolio_slug: slug }, { custom_slug: slug }],
      },
    });

    if (!settings) throw new CustomError('Portfolio not found', 404);
    if (!settings.is_public) throw new CustomError('This portfolio is private', 403);

    return settings;
  }

  /**
   * Get full public portfolio for a student by slug.
   * Respects all visibility toggles from studentportfolioinfo.
   */
  static async getPublicPortfolio(slug) {
    try {
      const settings = await this.resolveSlug(slug);
      const { student_id } = settings;

      const [student, skills, projects, achievements] = await Promise.all([
        prisma.studentinfo.findUnique({
          where: { student_id },
          select: {
            student_id: true,
            student_full_name: true,
            profile_picture: true,
            student_about: true,
            student_career_type: true,
            student_career_aspiration: true,
            course_admission_year: true,
            is_student_verified: true,
            is_student_alumni: true,
            student_email: settings.show_contact_email,
            courseinfo: { select: { course_name: true } },
            branchinfo: { select: { branch_name: true } },
            semesterinfo: { select: { semester_name: true } },
            growthmetertimeline: settings.show_growth_meter
              ? { select: { value: true }, take: 1, orderBy: { created_at: 'desc' } }
              : false,
          },
        }),

        settings.show_skills
          ? prisma.studentskillsinfo.findMany({
              where: { student_id },
              select: {
                student_skill_level: true,
                skillsinfo: {
                  select: {
                    skill_name: true,
                    skillcategoryinfo: { select: { skill_category_name: true } },
                  },
                },
              },
            })
          : [],

        settings.show_projects
          ? prisma.studentprojectinfo.findMany({
              where: { student_id },
              orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
            })
          : [],

        settings.show_achievements
          ? prisma.studentachievementinfo.findMany({
              where: { student_id },
              select: {
                student_achievement_id: true,
                student_achievement_title: true,
                student_achievement_description: true,
                student_achievement_issuing_organization: true,
                student_achievement_start_date: true,
                student_achievement_end_date: true,
                student_achievement_certificate_image_src: true,
                achievementcategoryinfo: {
                  select: { achievement_category_name: true },
                },
              },
              orderBy: { student_achievement_start_date: 'desc' },
            })
          : [],
      ]);

      if (!student) throw new CustomError('Portfolio not found', 404);

      // Group skills by category
      const skillsByCategory = skills.reduce((acc, item) => {
        const category = item.skillsinfo.skillcategoryinfo.skill_category_name;
        if (!acc[category]) acc[category] = { category, skills: [] };
        acc[category].skills.push({
          name: item.skillsinfo.skill_name,
          level: item.student_skill_level,
        });
        return acc;
      }, {});

      const mappedAchievements = achievements.map((a) => ({
        id: a.student_achievement_id,
        title: a.student_achievement_title,
        description: a.student_achievement_description,
        organization: a.student_achievement_issuing_organization,
        startDate: a.student_achievement_start_date,
        endDate: a.student_achievement_end_date,
        certificateUrl: a.student_achievement_certificate_image_src,
        category: a.achievementcategoryinfo?.achievement_category_name || null,
        isFeatured: a.student_achievement_id === settings.featured_achievement_id,
      }));

      // Put featured achievement first
      mappedAchievements.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));

      const mappedProjects = projects.map((p) => ({
        id: p.project_id,
        title: p.project_title,
        description: p.project_description,
        category: p.project_category,
        role: p.role,
        organization: p.organization,
        tags: p.tags || [],
        projectUrl: p.project_url,
        demoUrl: p.demo_url,
        thumbnailUrl: p.thumbnail_url,
        startDate: p.start_date,
        endDate: p.end_date,
        isFeatured: p.is_featured,
      }));

      // Featured project first
      mappedProjects.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));

      return {
        profile: {
          studentId: student.student_id,
          name: student.student_full_name,
          profilePicture: student.profile_picture || null,
          about: settings.show_about ? student.student_about || null : null,
          careerType: student.student_career_type || null,
          careerGoal: settings.show_career_goal ? student.student_career_aspiration || null : null,
          admissionYear: student.course_admission_year || null,
          program: student.courseinfo?.course_name || null,
          branch: student.branchinfo?.branch_name || null,
          semester: student.semesterinfo?.semester_name || null,
          growthMeter: settings.show_growth_meter
            ? student.growthmetertimeline?.[0]?.value || null
            : null,
          isVerified: student.is_student_verified || false,
          isAlumni: student.is_student_alumni || false,
          email: settings.show_contact_email ? student.student_email || null : null,
        },
        customization: {
          headline: settings.custom_headline || null,
          linkedinUrl: settings.linkedin_url || null,
          githubUrl: settings.github_url || null,
          websiteUrl: settings.website_url || null,
          theme: settings.theme || 'default',
        },
        skills: Object.values(skillsByCategory),
        projects: mappedProjects,
        achievements: mappedAchievements,
      };
    } catch (error) {
      throw new CustomError(error.message, error.statusCode || 500);
    }
  }
}
