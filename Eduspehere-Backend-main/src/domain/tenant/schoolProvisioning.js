import crypto from 'node:crypto';
import { nanoid } from 'nanoid';
import slugify from 'slugify';

export const normalizeSchoolName = (value) =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');

export const createSchoolIdentifiers = (name, randomSuffix = nanoid(6)) => {
  const normalizedName = normalizeSchoolName(name);
  const baseSlug =
    slugify(normalizedName, { lower: true, strict: true, trim: true }).slice(0, 66) || 'school';
  const suffix = String(randomSuffix)
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 8);
  const safeSuffix = suffix || nanoid(6);

  return {
    slug: `${baseSlug}-${safeSuffix.toLowerCase()}`,
    code: `SCH-${safeSuffix.toUpperCase().padEnd(8, '0')}`,
  };
};

export const hashProvisioningRequest = ({ name }) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify({ name: normalizeSchoolName(name) }))
    .digest('hex');

const step = (key, label, status, description) => ({ key, label, status, description });

export const buildSchoolSetupProgress = ({ school, counts, userKinds = [] }) => {
  const profileFields = [
    school.board,
    school.type,
    school.contactEmail,
    school.contactPhone,
    school.address,
    school.logoUrl,
  ];
  const completedProfileFields = profileFields.filter(Boolean).length;
  const hasPrincipal = userKinds.includes('PRINCIPAL');
  const hasSchoolAdmin = userKinds.includes('SCHOOL_ADMIN');
  const hasAcademicFoundation =
    counts.academicYears > 0 && counts.gradeLevels > 0 && counts.sections > 0;
  const hasAcademicStructure = counts.classSections > 0 && counts.subjects > 0;

  const steps = [
    step('overview', 'Tenant created', 'COMPLETE', 'School identity and tenant identifiers exist.'),
    step(
      'profile',
      'School profile',
      completedProfileFields === 0
        ? 'NOT_STARTED'
        : completedProfileFields === profileFields.length
          ? 'COMPLETE'
          : 'IN_PROGRESS',
      'Contact, address, board, website, logo, and branding are optional.',
    ),
    step(
      'users',
      'Leadership users',
      hasPrincipal && hasSchoolAdmin
        ? 'COMPLETE'
        : hasPrincipal || hasSchoolAdmin
          ? 'IN_PROGRESS'
          : 'NOT_STARTED',
      'Add a Principal and School Admin from the school workspace.',
    ),
    step(
      'academics',
      'Academic setup',
      hasAcademicStructure ? 'COMPLETE' : hasAcademicFoundation ? 'IN_PROGRESS' : 'NOT_STARTED',
      'Create an academic year, grades, sections, class sections, and subjects.',
    ),
    step(
      'roles',
      'Roles and permissions',
      counts.roles >= 4 && counts.permissions > 0 ? 'COMPLETE' : 'IN_PROGRESS',
      'Default school roles are seeded and can be customized later.',
    ),
    step(
      'features',
      'Feature availability',
      counts.featureFlags > 0 ? 'COMPLETE' : 'NOT_STARTED',
      'Safe platform defaults are seeded; optional features remain disabled until ready.',
    ),
    step(
      'parameters',
      'Global parameters',
      counts.configs > 0 ? 'COMPLETE' : 'NOT_STARTED',
      'Typed Growth, moderation, registration, resource, Spark, and Drop defaults are seeded.',
    ),
    step(
      'growth',
      'Growth configuration',
      counts.growthCycles > 0 ? 'COMPLETE' : 'NOT_STARTED',
      'Create the first 15-day Growth cycle after academic setup.',
    ),
  ];

  const scoreByStatus = { NOT_STARTED: 0, IN_PROGRESS: 0.5, COMPLETE: 1 };
  const completed = steps.reduce((sum, item) => sum + scoreByStatus[item.status], 0);

  return {
    percent: Math.round((completed / steps.length) * 100),
    completedSteps: steps.filter((item) => item.status === 'COMPLETE').length,
    totalSteps: steps.length,
    steps,
  };
};
