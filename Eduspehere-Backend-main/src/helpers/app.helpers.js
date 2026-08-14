import config, { prisma } from '@/config/app.config.js';
import { customLogger } from '@/middlewares/logging.middleware.js';
import { RedisService } from '@/services/core/Redis.service.js';
import { branchesMap, coursesMap, semestersMap } from '@/utils/app.utils.js';
import { CACHE_KEYS } from '@/utils/constants/app.constant.js';

export class AppStaticDataHelper {
  static async loadStaticData() {
    try {
      // Check if data is already loaded
      const [prevCourses, prevBranches, prevSemesters] = await Promise.all([
        RedisService.get(CACHE_KEYS.STATIC_DATA.COURSES),
        RedisService.get(CACHE_KEYS.STATIC_DATA.BRANCHES),
        RedisService.get(CACHE_KEYS.STATIC_DATA.SEMESTERS),
      ]);

      if (!prevCourses || !prevBranches || !prevSemesters) {
        const [courses, branches, semesters] = await Promise.all([
          prisma.courseinfo.findMany({
            select: { course_id: true, course_name: true },
          }),
          prisma.branchinfo.findMany({
            select: { branch_id: true, branch_name: true },
          }),
          prisma.semesterinfo.findMany({
            select: { semester_id: true, semester_name: true },
          }),
        ]);

        await Promise.all([
          RedisService.set(CACHE_KEYS.STATIC_DATA.COURSES, courses, config.REDIS.TTL.MONTH_1),
          RedisService.set(CACHE_KEYS.STATIC_DATA.BRANCHES, branches, config.REDIS.TTL.MONTH_1),
          RedisService.set(CACHE_KEYS.STATIC_DATA.SEMESTERS, semesters, config.REDIS.TTL.MONTH_1),
        ]);
      } else {
        coursesMap.clear();
        branchesMap.clear();
        semestersMap.clear();

        prevCourses.forEach((course) => {
          coursesMap.set(course.course_id, course.course_name);
        });

        prevBranches.forEach((branch) => {
          branchesMap.set(branch.branch_id, branch.branch_name);
        });

        prevSemesters.forEach((semester) => {
          semestersMap.set(semester.semester_id, semester.semester_name);
        });
      }
    } catch (error) {
      customLogger.error(error);
    }
  }
}
