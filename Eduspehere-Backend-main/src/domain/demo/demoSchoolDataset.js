import crypto from 'node:crypto';

export const DEMO_DATASET_VERSION = 'F5-2026.07-v1';
export const DEMO_DATASET_SIGNATURE = 'EDUSPHERE_MANAGED_DEMO';
export const DEMO_RESET_CONFIRMATION = 'RESET_DEMO_DATASET';

export const DEMO_DATASET_SUMMARY = Object.freeze({
  principalAccounts: 1,
  teachers: 4,
  currentClasses: 4,
  students: 80,
  quizzes: 8,
  teacherNotices: 8,
  weeks: 2,
  quizAttempts: 60,
  growthSnapshots: 80,
});

export const DEMO_CLASS_BLUEPRINTS = Object.freeze([
  {
    gradeNumber: 6,
    gradeName: 'Grade 6',
    displayName: 'Grade 6 A',
    roomNo: 'D-601',
    teacherName: 'Ananya Iyer',
    employeeNo: 'DEMO-T01',
    teacherTitle: 'Mathematics Teacher',
    subjectName: 'Mathematics',
    subjectCode: 'MATH',
  },
  {
    gradeNumber: 7,
    gradeName: 'Grade 7',
    displayName: 'Grade 7 A',
    roomNo: 'D-701',
    teacherName: 'Rohan Mehta',
    employeeNo: 'DEMO-T02',
    teacherTitle: 'Science Teacher',
    subjectName: 'Science',
    subjectCode: 'SCI',
  },
  {
    gradeNumber: 8,
    gradeName: 'Grade 8',
    displayName: 'Grade 8 A',
    roomNo: 'D-801',
    teacherName: 'Farah Khan',
    employeeNo: 'DEMO-T03',
    teacherTitle: 'English Teacher',
    subjectName: 'English',
    subjectCode: 'ENG',
  },
  {
    gradeNumber: 9,
    gradeName: 'Grade 9',
    displayName: 'Grade 9 A',
    roomNo: 'D-901',
    teacherName: 'Vikram Nair',
    employeeNo: 'DEMO-T04',
    teacherTitle: 'Social Studies Teacher',
    subjectName: 'Social Studies',
    subjectCode: 'SST',
  },
]);

const firstNames = Object.freeze([
  'Aarav',
  'Aditi',
  'Advait',
  'Anika',
  'Arjun',
  'Diya',
  'Ishaan',
  'Kavya',
  'Krish',
  'Meera',
  'Neel',
  'Nisha',
  'Pranav',
  'Riya',
  'Saanvi',
  'Samar',
  'Tara',
  'Ved',
  'Vihaan',
  'Zoya',
]);

const lastNames = Object.freeze(['Shah', 'Rao', 'Patel', 'Singh']);

export const getDemoStudentName = (index) =>
  `${firstNames[index % firstNames.length]} ${lastNames[Math.floor(index / firstNames.length)]}`;

const utcDay = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const addUtcDays = (date, days) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

export const buildDemoTimeline = (at = new Date()) => {
  const today = utcDay(at);
  const academicStartYear =
    today.getUTCMonth() >= 3 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  const academicStartsOn = new Date(Date.UTC(academicStartYear, 3, 1));
  const academicEndsOn = new Date(Date.UTC(academicStartYear + 1, 2, 31));
  const currentWeekCreatedAt = addUtcDays(today, -3);
  const previousWeekCreatedAt = addUtcDays(today, -10);
  return {
    today,
    academicStartsOn,
    academicEndsOn,
    academicYearName: `${academicStartYear}-${String(academicStartYear + 1).slice(-2)}`,
    termStartsOn: academicStartsOn,
    termEndsOn: new Date(Date.UTC(academicStartYear, 8, 30)),
    growthStartsOn: addUtcDays(today, -7),
    growthEndsOn: addUtcDays(today, 7),
    previousWeek: {
      createdAt: previousWeekCreatedAt,
      deadline: addUtcDays(today, -7),
    },
    currentWeek: {
      createdAt: currentWeekCreatedAt,
      deadline: addUtcDays(today, 2),
    },
  };
};

export const buildDemoSchoolProfile = () => ({
  demoDataset: {
    managed: true,
    signature: DEMO_DATASET_SIGNATURE,
    version: DEMO_DATASET_VERSION,
  },
});

export const hasDemoResetSafetyMarkers = (school) =>
  school?.isDemo === true &&
  school?.demoDatasetVersion === DEMO_DATASET_VERSION &&
  school?.profile?.demoDataset?.managed === true &&
  school?.profile?.demoDataset?.signature === DEMO_DATASET_SIGNATURE &&
  school?.profile?.demoDataset?.version === DEMO_DATASET_VERSION;

export const hashDemoSchoolOperation = ({ action, schoolId = null }) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        action,
        schoolId,
        datasetVersion: DEMO_DATASET_VERSION,
      }),
    )
    .digest('hex');

export const hashDemoRecord = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
