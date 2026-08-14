import { Router } from 'express';
import userSubjectsRoutes from './userSubjects.routes.js';
import facultyMappingRoutes from './facultyMapping.routes.js';

const router = Router();

/**
 * User Subjects Routes
 * Route: /api/v1/user/academics/subjects
 */
router.use('/subjects', userSubjectsRoutes);

/**
 * Faculty Mapping Routes
 * Route: /api/v1/user/academics/faculty-mapping
 */
router.use('/faculty-mapping', facultyMappingRoutes);

export default router;
