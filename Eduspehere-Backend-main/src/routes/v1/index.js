import { Router } from 'express';
import academicSetupRoutes from './academicSetup.routes.js';
import achievementRoutes from './achievement.routes.js';
import authRoutes from './auth.routes.js';
import configurationRoutes from './configuration.routes.js';
import demoSchoolRoutes from './demoSchool.routes.js';
import domainEventStreamRoutes from './domainEventStream.routes.js';
import { publicDropRouter, schoolDropRouter, studentDropRouter } from './drop.routes.js';
import echoRoutes from './echo.routes.js';
import growthRoutes from './growth.routes.js';
import honourBoardRoutes from './honourBoard.routes.js';
import mediaVaultRoutes from './mediaVault.routes.js';
import notificationInboxRoutes from './notificationInbox.routes.js';
import onboardingRoutes from './onboarding.routes.js';
import plannerRoutes from './planner.routes.js';
import quizRoutes from './quiz.routes.js';
import { systemRbacRouter, tenantRbacRouter } from './rbac.routes.js';
import resourceRoutes from './resource.routes.js';
import responseFeedbackRoutes from './responseFeedback.routes.js';
import schoolDirectoryRoutes from './schoolDirectory.routes.js';
import schoolRoutes from './school.routes.js';
import sparkRoutes from './spark.routes.js';
import skillsMatrixRoutes from './skillsMatrix.routes.js';
import staffDashboardRoutes from './staffDashboard.routes.js';
import staffProfileRoutes from './staffProfile.routes.js';
import studentProfileRoutes from './studentProfile.routes.js';
import teachingContextRoutes from './teachingContext.routes.js';
import viewingAsRoutes from './viewingAs.routes.js';
import { publicWallRouter, schoolWallRouter } from './wall.routes.js';

const router = Router();

// Auth Routes
router.use('/auth', authRoutes);
router.use('/school/drop', schoolDropRouter);
router.use('/student/drop', studentDropRouter);
router.use('/school/events', domainEventStreamRoutes);
router.use('/school/achievements', achievementRoutes);
router.use('/school/echo', echoRoutes);
router.use('/school/growth', growthRoutes);
router.use('/school/honour-board', honourBoardRoutes);
router.use('/school/media-vault', mediaVaultRoutes);
router.use('/school/notifications', notificationInboxRoutes);
router.use('/school/planner', plannerRoutes);
router.use('/school/quizzes', quizRoutes);
router.use('/school/rbac', tenantRbacRouter);
router.use('/school/resources', resourceRoutes);
router.use('/school/response-feedback', responseFeedbackRoutes);
router.use('/school/directory', schoolDirectoryRoutes);
router.use('/school/spark', sparkRoutes);
router.use('/school/skills-matrix', skillsMatrixRoutes);
router.use('/school/dashboard', staffDashboardRoutes);
router.use('/school/staff-profile', staffProfileRoutes);
router.use('/school/student-profile', studentProfileRoutes);
router.use('/school/teaching-context', teachingContextRoutes);
router.use('/school/viewing-as', viewingAsRoutes);
router.use('/school/wall', schoolWallRouter);
router.use('/school', schoolRoutes);
router.use('/public/drop', publicDropRouter);
router.use('/public/wall', publicWallRouter);

// Explicit progressive academic setup. Generic inherited master-data CRUD remains unmounted.
router.use('/onboarding/schools/:schoolId/academic-setup', academicSetupRoutes);
router.use('/onboarding/schools/:schoolId/configuration', configurationRoutes);
router.use('/onboarding/schools/:schoolId/rbac', systemRbacRouter);
router.use('/onboarding/demo-schools', demoSchoolRoutes);

// Onboarding Routes
router.use('/onboarding', onboardingRoutes);

export default router;
