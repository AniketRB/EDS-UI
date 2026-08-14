import 'dotenv/config';
import bcrypt from 'bcrypt';
import { prisma } from '../src/config/app.config.js';
import { createTenantDefaults } from '../src/services/v1/onboarding.service.js';

const SHARED_PASSWORD =
  process.env.SEED_SHARED_PASSWORD ||
  process.env.SEED_SYSTEM_ADMIN_PASSWORD ||
  null;

const SCHOOL = Object.freeze({
  name: 'Ballarpur Public School',
  code: 'BPS-DEMO-2026',
  slug: 'ballarpur-public-school',
  board: 'CBSE',
  timezone: 'Asia/Kolkata',
});

const ACADEMIC_YEAR = Object.freeze({
  name: '2026-2027',
  startsOn: new Date('2026-04-01T00:00:00.000Z'),
  endsOn: new Date('2027-03-31T00:00:00.000Z'),
});

const PRINCIPALS = Object.freeze([
  {
    fullName: 'Meera Deshmukh',
    email: 'principal.one@ballarpur.edusphere.local',
    employeeNo: 'BPS-PR-001',
  },
  {
    fullName: 'Arvind Rao',
    email: 'principal.two@ballarpur.edusphere.local',
    employeeNo: 'BPS-PR-002',
  },
]);

const SCHOOL_ADMINS = Object.freeze([
  {
    fullName: 'Ritika Sharma',
    email: 'school.admin.one@ballarpur.edusphere.local',
    employeeNo: 'BPS-SA-001',
  },
  {
    fullName: 'Sameer Joshi',
    email: 'school.admin.two@ballarpur.edusphere.local',
    employeeNo: 'BPS-SA-002',
  },
]);

const TEACHERS = Object.freeze([
  {
    fullName: 'Ananya Mehta',
    email: 'teacher.english@ballarpur.edusphere.local',
    employeeNo: 'BPS-T-001',
    title: 'English Teacher',
  },
  {
    fullName: 'Ravi Kulkarni',
    email: 'teacher.mathematics@ballarpur.edusphere.local',
    employeeNo: 'BPS-T-002',
    title: 'Mathematics Teacher',
  },
  {
    fullName: 'Nisha Verma',
    email: 'teacher.science@ballarpur.edusphere.local',
    employeeNo: 'BPS-T-003',
    title: 'Science Teacher',
  },
  {
    fullName: 'Farhan Khan',
    email: 'teacher.social-science@ballarpur.edusphere.local',
    employeeNo: 'BPS-T-004',
    title: 'Social Science Teacher',
  },
  {
    fullName: 'Kavita Iyer',
    email: 'teacher.activities@ballarpur.edusphere.local',
    employeeNo: 'BPS-T-005',
    title: 'Languages and Activities Teacher',
  },
]);

const STUDENTS = Object.freeze([
  ['Aarav Sharma', 'student01@ballarpur.edusphere.local', 'BPS-STU-0001', 'MALE'],
  ['Aditi Patil', 'student02@ballarpur.edusphere.local', 'BPS-STU-0002', 'FEMALE'],
  ['Vivaan Singh', 'student03@ballarpur.edusphere.local', 'BPS-STU-0003', 'MALE'],
  ['Isha Gupta', 'student04@ballarpur.edusphere.local', 'BPS-STU-0004', 'FEMALE'],
  ['Arjun Nair', 'student05@ballarpur.edusphere.local', 'BPS-STU-0005', 'MALE'],
  ['Kavya Joshi', 'student06@ballarpur.edusphere.local', 'BPS-STU-0006', 'FEMALE'],
  ['Reyansh Kumar', 'student07@ballarpur.edusphere.local', 'BPS-STU-0007', 'MALE'],
  ['Saanvi Shah', 'student08@ballarpur.edusphere.local', 'BPS-STU-0008', 'FEMALE'],
  ['Dhruv Mishra', 'student09@ballarpur.edusphere.local', 'BPS-STU-0009', 'MALE'],
  ['Myra Reddy', 'student10@ballarpur.edusphere.local', 'BPS-STU-0010', 'FEMALE'],
]);

const SUBJECTS = Object.freeze([
  ['English', 'ENG'],
  ['Hindi', 'HIN'],
  ['Mathematics', 'MAT'],
  ['Science', 'SCI'],
  ['Social Science', 'SST'],
  ['Computer Science', 'CSC'],
  ['Physical Education', 'PED'],
]);

const SUBJECT_TEACHER_INDEX = Object.freeze({
  ENG: 0,
  HIN: 4,
  MAT: 1,
  SCI: 2,
  SST: 3,
  CSC: 4,
  PED: 4,
});

const normalizeEmail = (email) => email.trim().toLowerCase();

const ensureActiveRole = async (userId, roleId) => {
  const now = new Date();
  const existing = await prisma.userRole.findFirst({
    where: {
      userId,
      roleId,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    select: { id: true },
  });
  if (!existing) await prisma.userRole.create({ data: { userId, roleId } });
};

const seedSchool = async () => {
  let school = await prisma.school.findFirst({
    where: { name: { equals: SCHOOL.name, mode: 'insensitive' } },
  });

  if (!school) {
    school = await prisma.$transaction(async (tx) => {
      const created = await tx.school.create({
        data: {
          ...SCHOOL,
          status: 'ACTIVE',
          type: 'DAY_SCHOOL',
          category: 'K12',
        },
      });
      await createTenantDefaults(tx, created.id);
      return created;
    });
  }

  return prisma.school.update({
    where: { id: school.id },
    data: {
      name: SCHOOL.name,
      board: SCHOOL.board,
      timezone: SCHOOL.timezone,
      status: 'ACTIVE',
      type: school.type || 'DAY_SCHOOL',
      category: school.category || 'K12',
    },
  });
};

const seedAcademicStructure = async (schoolId) => {
  await prisma.academicYear.updateMany({
    where: { schoolId, isCurrent: true, name: { not: ACADEMIC_YEAR.name } },
    data: { isCurrent: false },
  });
  const academicYear = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId, name: ACADEMIC_YEAR.name } },
    create: { schoolId, ...ACADEMIC_YEAR, isCurrent: true },
    update: { ...ACADEMIC_YEAR, isCurrent: true, isLocked: false },
  });

  const terms = [
    ['Term 1', '2026-04-01', '2026-09-30', 1],
    ['Term 2', '2026-10-01', '2027-03-31', 2],
  ];
  for (const [name, startsOn, endsOn, sortOrder] of terms) {
    await prisma.academicTerm.upsert({
      where: { academicYearId_name: { academicYearId: academicYear.id, name } },
      create: {
        academicYearId: academicYear.id,
        name,
        startsOn: new Date(`${startsOn}T00:00:00.000Z`),
        endsOn: new Date(`${endsOn}T00:00:00.000Z`),
        sortOrder,
      },
      update: {
        startsOn: new Date(`${startsOn}T00:00:00.000Z`),
        endsOn: new Date(`${endsOn}T00:00:00.000Z`),
        sortOrder,
      },
    });
  }

  const grades = [];
  for (const gradeNumber of [8, 9, 10]) {
    grades.push(
      await prisma.gradeLevel.upsert({
        where: { schoolId_gradeNumber: { schoolId, gradeNumber } },
        create: {
          schoolId,
          gradeNumber,
          name: `Grade ${gradeNumber}`,
          sortOrder: gradeNumber,
        },
        update: { name: `Grade ${gradeNumber}`, sortOrder: gradeNumber, isActive: true },
      }),
    );
  }

  const sections = [];
  for (const [index, name] of ['A', 'B', 'C'].entries()) {
    sections.push(
      await prisma.section.upsert({
        where: { schoolId_name: { schoolId, name } },
        create: { schoolId, name, sortOrder: index + 1 },
        update: { sortOrder: index + 1, isActive: true },
      }),
    );
  }

  const classSections = [];
  for (const grade of grades) {
    for (const section of sections) {
      classSections.push(
        await prisma.classSection.upsert({
          where: {
            academicYearId_gradeLevelId_sectionId: {
              academicYearId: academicYear.id,
              gradeLevelId: grade.id,
              sectionId: section.id,
            },
          },
          create: {
            schoolId,
            academicYearId: academicYear.id,
            gradeLevelId: grade.id,
            sectionId: section.id,
            displayName: `Class ${grade.gradeNumber} Section ${section.name}`,
            roomNo: `${grade.gradeNumber}${section.name}`,
            capacity: 40,
          },
          update: {
            displayName: `Class ${grade.gradeNumber} Section ${section.name}`,
            roomNo: `${grade.gradeNumber}${section.name}`,
            capacity: 40,
            isActive: true,
          },
        }),
      );
    }
  }

  const subjects = [];
  for (const [index, [name, code]] of SUBJECTS.entries()) {
    subjects.push(
      await prisma.subject.upsert({
        where: { schoolId_code: { schoolId, code } },
        create: { schoolId, name, code, description: `${name} for Grades 8 to 10.` },
        update: { name, description: `${name} for Grades 8 to 10.`, isActive: true },
      }),
    );
  }

  const classSubjects = [];
  for (const classSection of classSections) {
    for (const [sortOrder, subject] of subjects.entries()) {
      classSubjects.push(
        await prisma.classSubject.upsert({
          where: {
            classSectionId_subjectId: {
              classSectionId: classSection.id,
              subjectId: subject.id,
            },
          },
          create: {
            classSectionId: classSection.id,
            subjectId: subject.id,
            isCore: !['CSC', 'PED'].includes(subject.code),
            sortOrder: sortOrder + 1,
          },
          update: {
            isCore: !['CSC', 'PED'].includes(subject.code),
            sortOrder: sortOrder + 1,
          },
        }),
      );
    }
  }

  return { academicYear, classSections, subjects, classSubjects };
};

const seedTenantUser = async ({ schoolId, role, kind, account, passwordHash }) => {
  const normalizedEmail = normalizeEmail(account.email);
  const normalizedUsername = account.username?.trim().toLowerCase();
  const user = await prisma.user.upsert({
    where: { normalizedEmail },
    create: {
      schoolId,
      kind,
      email: account.email,
      normalizedEmail,
      ...(account.username ? { username: account.username, normalizedUsername } : {}),
      fullName: account.fullName,
      passwordHash,
      status: 'ACTIVE',
      mustChangePassword: false,
    },
    update: {
      schoolId,
      kind,
      email: account.email,
      fullName: account.fullName,
      ...(account.username ? { username: account.username, normalizedUsername } : {}),
      passwordHash,
      status: 'ACTIVE',
      mustChangePassword: false,
      archivedAt: null,
    },
  });
  await ensureActiveRole(user.id, role.id);
  return user;
};

const seedPeople = async (school, academic, passwordHash) => {
  const roles = await prisma.role.findMany({
    where: {
      schoolId: school.id,
      slug: { in: ['principal', 'school-admin', 'teacher', 'student'] },
    },
  });
  const roleBySlug = new Map(roles.map((role) => [role.slug, role]));
  for (const slug of ['principal', 'school-admin', 'teacher', 'student']) {
    if (!roleBySlug.has(slug)) throw new Error(`Missing tenant role: ${slug}`);
  }

  let activeSchoolAdminCount = await prisma.user.count({
    where: { schoolId: school.id, kind: 'SCHOOL_ADMIN', status: 'ACTIVE' },
  });
  for (const schoolAdmin of SCHOOL_ADMINS) {
    const existing = await prisma.user.findUnique({
      where: { normalizedEmail: normalizeEmail(schoolAdmin.email) },
      select: { status: true, schoolId: true, kind: true },
    });
    if (!existing && activeSchoolAdminCount >= 2) continue;
    if (existing && (existing.schoolId !== school.id || existing.kind !== 'SCHOOL_ADMIN')) {
      throw new Error(`Seed email is already owned by another identity: ${schoolAdmin.email}`);
    }
    const wasActive = existing?.status === 'ACTIVE';
    const user = await seedTenantUser({
      schoolId: school.id,
      role: roleBySlug.get('school-admin'),
      kind: 'SCHOOL_ADMIN',
      account: schoolAdmin,
      passwordHash,
    });
    await prisma.adminProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        schoolId: school.id,
        employeeNo: schoolAdmin.employeeNo,
        kind: 'SCHOOL_ADMIN',
      },
      update: {
        schoolId: school.id,
        employeeNo: schoolAdmin.employeeNo,
        kind: 'SCHOOL_ADMIN',
      },
    });
    if (!wasActive) activeSchoolAdminCount += 1;
  }

  for (const principal of PRINCIPALS) {
    const user = await seedTenantUser({
      schoolId: school.id,
      role: roleBySlug.get('principal'),
      kind: 'PRINCIPAL',
      account: principal,
      passwordHash,
    });
    await prisma.adminProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        schoolId: school.id,
        employeeNo: principal.employeeNo,
        kind: 'PRINCIPAL',
      },
      update: {
        schoolId: school.id,
        employeeNo: principal.employeeNo,
        kind: 'PRINCIPAL',
      },
    });
  }

  const teacherProfiles = [];
  for (const teacher of TEACHERS) {
    const user = await seedTenantUser({
      schoolId: school.id,
      role: roleBySlug.get('teacher'),
      kind: 'TEACHER',
      account: teacher,
      passwordHash,
    });
    teacherProfiles.push(
      await prisma.teacherProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          schoolId: school.id,
          employeeNo: teacher.employeeNo,
          title: teacher.title,
          joinedOn: ACADEMIC_YEAR.startsOn,
        },
        update: {
          schoolId: school.id,
          employeeNo: teacher.employeeNo,
          title: teacher.title,
          joinedOn: ACADEMIC_YEAR.startsOn,
        },
      }),
    );
  }

  for (const [index, classSection] of academic.classSections.entries()) {
    const teacher = teacherProfiles[index % teacherProfiles.length];
    await prisma.teacherAssignment.upsert({
      where: {
        teacherId_classSectionId_role: {
          teacherId: teacher.id,
          classSectionId: classSection.id,
          role: 'CLASS_TEACHER',
        },
      },
      create: {
        teacherId: teacher.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        startsOn: ACADEMIC_YEAR.startsOn,
        endsOn: ACADEMIC_YEAR.endsOn,
        isPrimary: true,
      },
      update: {
        startsOn: ACADEMIC_YEAR.startsOn,
        endsOn: ACADEMIC_YEAR.endsOn,
        isPrimary: true,
      },
    });
  }

  const subjectById = new Map(academic.subjects.map((subject) => [subject.id, subject]));
  for (const classSubject of academic.classSubjects) {
    const subject = subjectById.get(classSubject.subjectId);
    const teacher = teacherProfiles[SUBJECT_TEACHER_INDEX[subject.code]];
    await prisma.subjectTeacherMapping.upsert({
      where: {
        teacherId_classSubjectId: {
          teacherId: teacher.id,
          classSubjectId: classSubject.id,
        },
      },
      create: {
        teacherId: teacher.id,
        classSubjectId: classSubject.id,
        startsOn: ACADEMIC_YEAR.startsOn,
        endsOn: ACADEMIC_YEAR.endsOn,
        isPrimary: true,
      },
      update: {
        startsOn: ACADEMIC_YEAR.startsOn,
        endsOn: ACADEMIC_YEAR.endsOn,
        isPrimary: true,
      },
    });
  }

  const rollCountByClass = new Map();
  for (const [index, [fullName, email, username, gender]] of STUDENTS.entries()) {
    const classSection = academic.classSections[index % academic.classSections.length];
    const classRoll = (rollCountByClass.get(classSection.id) ?? 0) + 1;
    rollCountByClass.set(classSection.id, classRoll);
    const serial = String(index + 1).padStart(3, '0');
    const user = await seedTenantUser({
      schoolId: school.id,
      role: roleBySlug.get('student'),
      kind: 'STUDENT',
      account: { fullName, email, username },
      passwordHash,
    });
    const profile = await prisma.studentProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        schoolId: school.id,
        studentCode: `BPS-STU-${serial}`,
        admissionNo: `BPS-2026-${serial}`,
        rollNo: String(classRoll),
        gender,
        guardianName: `Guardian of ${fullName}`,
        guardianPhone: `+91900000${String(index + 1).padStart(4, '0')}`,
      },
      update: {
        schoolId: school.id,
        studentCode: `BPS-STU-${serial}`,
        admissionNo: `BPS-2026-${serial}`,
        rollNo: String(classRoll),
        gender,
        guardianName: `Guardian of ${fullName}`,
        guardianPhone: `+91900000${String(index + 1).padStart(4, '0')}`,
      },
    });
    await prisma.studentEnrollment.upsert({
      where: {
        studentId_academicYearId: {
          studentId: profile.id,
          academicYearId: academic.academicYear.id,
        },
      },
      create: {
        studentId: profile.id,
        academicYearId: academic.academicYear.id,
        classSectionId: classSection.id,
        rollNo: String(classRoll),
        joinedOn: ACADEMIC_YEAR.startsOn,
        isCurrent: true,
      },
      update: {
        classSectionId: classSection.id,
        rollNo: String(classRoll),
        joinedOn: ACADEMIC_YEAR.startsOn,
        leftOn: null,
        isCurrent: true,
      },
    });
  }
};

const enableSchoolFeatures = async (schoolId) => {
  await prisma.featureFlag.updateMany({
    where: {
      schoolId,
      key: {
        in: [
          'growth.enabled',
          'spark.enabled',
          'echo.enabled',
          'drop.enabled',
          'quiz.enabled',
          'classWall.enabled',
          'schoolWall.enabled',
        ],
      },
    },
    data: { enabled: true },
  });
};

const printSummary = async (school) => {
  const schoolId = school.id;
  const [systemAdmins, schoolAdmins, principals, teachers, students, classSections, subjects] =
    await Promise.all([
      prisma.user.count({ where: { schoolId: null, kind: 'SYSTEM_ADMIN', status: 'ACTIVE' } }),
      prisma.user.count({ where: { schoolId, kind: 'SCHOOL_ADMIN', status: 'ACTIVE' } }),
      prisma.user.count({ where: { schoolId, kind: 'PRINCIPAL', status: 'ACTIVE' } }),
      prisma.user.count({ where: { schoolId, kind: 'TEACHER', status: 'ACTIVE' } }),
      prisma.user.count({ where: { schoolId, kind: 'STUDENT', status: 'ACTIVE' } }),
      prisma.classSection.count({
        where: { schoolId, academicYear: { name: ACADEMIC_YEAR.name }, isActive: true },
      }),
      prisma.subject.count({ where: { schoolId, isActive: true } }),
    ]);

  console.log('Ballarpur Public School seed complete.');
  console.table({
    systemAdmins,
    schoolAdmins,
    principals,
    teachers,
    students,
    classSections,
    subjects,
  });
  console.log(`School slug: ${school.slug}`);
  console.log('All account passwords are sourced from SEED_SHARED_PASSWORD.');
  console.log('School Admin seed emails:', SCHOOL_ADMINS.map(({ email }) => email).join(', '));
  console.log('Principal emails:', PRINCIPALS.map(({ email }) => email).join(', '));
  console.log('Teacher emails:', TEACHERS.map(({ email }) => email).join(', '));
  console.log('Student usernames:', STUDENTS.map(([, , username]) => username).join(', '));
};

async function main() {
  if (!SHARED_PASSWORD) throw new Error('SEED_SHARED_PASSWORD is required');
  const passwordHash = bcrypt.hashSync(SHARED_PASSWORD, 10);
  const school = await seedSchool();
  const academic = await seedAcademicStructure(school.id);
  await seedPeople(school, academic, passwordHash);
  await enableSchoolFeatures(school.id);
  await printSummary(school);
}

main()
  .catch((error) => {
    console.error('Ballarpur seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
