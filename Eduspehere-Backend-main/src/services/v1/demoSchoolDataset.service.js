import crypto from 'node:crypto';
import {
  DEMO_CLASS_BLUEPRINTS,
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  buildDemoTimeline,
  getDemoStudentName,
  hashDemoRecord,
} from '@/domain/demo/demoSchoolDataset.js';

const id = () => crypto.randomUUID();
const addHours = (date, hours) => new Date(date.getTime() + hours * 60 * 60 * 1000);
const clamp = (value) => Math.max(1, Math.min(5, Math.round(value * 100) / 100));

const requireRole = (roles, slug) => {
  const role = roles.find((item) => item.slug === slug);
  if (!role) throw new Error(`Demo dataset requires the ${slug} role`);
  return role;
};

const growthStateFor = (states, score) =>
  states.find((state) => score >= Number(state.minScore) && score <= Number(state.maxScore)) ??
  states.at(-1);

const buildUsers = ({
  schoolId,
  schoolSlug,
  principalEmail,
  principalPasswordHash,
  roles,
  now,
}) => {
  const principalRole = requireRole(roles, 'principal');
  const teacherRole = requireRole(roles, 'teacher');
  const studentRole = requireRole(roles, 'student');
  const principal = {
    id: id(),
    schoolId,
    kind: 'PRINCIPAL',
    email: principalEmail,
    normalizedEmail: principalEmail,
    passwordHash: principalPasswordHash,
    fullName: 'Dr. Meera Sharma (Demo Principal)',
    status: 'INVITED',
    mustChangePassword: true,
    invitedAt: now,
    metadata: { demoDatasetVersion: DEMO_DATASET_VERSION, synthetic: false },
  };
  const teachers = DEMO_CLASS_BLUEPRINTS.map((blueprint, index) => ({
    id: id(),
    profileId: id(),
    schoolId,
    kind: 'TEACHER',
    email: `teacher${index + 1}@${schoolSlug}.demo.edusphere.local`,
    normalizedEmail: `teacher${index + 1}@${schoolSlug}.demo.edusphere.local`,
    passwordHash: null,
    fullName: `${blueprint.teacherName} (Demo)`,
    status: 'ACTIVE',
    mustChangePassword: false,
    metadata: { demoDatasetVersion: DEMO_DATASET_VERSION, synthetic: true },
    blueprint,
  }));
  const students = Array.from({ length: DEMO_DATASET_SUMMARY.students }, (_, index) => ({
    id: id(),
    profileId: id(),
    schoolId,
    kind: 'STUDENT',
    email: null,
    normalizedEmail: null,
    passwordHash: null,
    fullName: getDemoStudentName(index),
    status: 'ACTIVE',
    mustChangePassword: false,
    metadata: { demoDatasetVersion: DEMO_DATASET_VERSION, synthetic: true },
    classIndex: Math.floor(index / 20),
    classRollNo: String((index % 20) + 1).padStart(2, '0'),
    roleId: studentRole.id,
  }));
  return {
    principal,
    teachers,
    students,
    roleRows: [
      { userId: principal.id, roleId: principalRole.id },
      ...teachers.map((teacher) => ({ userId: teacher.id, roleId: teacherRole.id })),
      ...students.map((student) => ({ userId: student.id, roleId: student.roleId })),
    ],
  };
};

const createIdentityRows = async (tx, context) => {
  const { schoolId, timeline, users, growthStates } = context;
  await tx.user.createMany({
    data: [users.principal, ...users.teachers, ...users.students].map(
      ({
        profileId: _profileId,
        blueprint: _blueprint,
        classIndex: _classIndex,
        classRollNo: _classRollNo,
        roleId: _roleId,
        ...user
      }) => user,
    ),
  });
  await tx.userRole.createMany({ data: users.roleRows });
  await tx.adminProfile.create({
    data: {
      schoolId,
      userId: users.principal.id,
      employeeNo: 'DEMO-P01',
      kind: 'PRINCIPAL',
      years: 12,
      bio: 'Demo Principal profile for guided EduSphere evaluation.',
    },
  });
  await tx.teacherProfile.createMany({
    data: users.teachers.map((teacher) => ({
      id: teacher.profileId,
      userId: teacher.id,
      schoolId,
      employeeNo: teacher.blueprint.employeeNo,
      title: teacher.blueprint.teacherTitle,
      experience: `${6 + users.teachers.indexOf(teacher)} years`,
      joinedOn: timeline.academicStartsOn,
    })),
  });
  await tx.studentProfile.createMany({
    data: users.students.map((student, index) => {
      const score = 3.05 + (index % 16) * 0.11;
      const state = growthStateFor(growthStates, score);
      return {
        id: student.profileId,
        userId: student.id,
        schoolId,
        admissionNo: `DEMO-${String(index + 1).padStart(3, '0')}`,
        rollNo: `D-${String(index + 1).padStart(3, '0')}`,
        gender: index % 2 === 0 ? 'FEMALE' : 'MALE',
        guardianName: `Demo Guardian ${String(index + 1).padStart(2, '0')}`,
        guardianPhone: `+91900000${String(index + 1).padStart(4, '0')}`,
        aspiration: ['Engineer', 'Scientist', 'Designer', 'Educator'][index % 4],
        interests: [['Robotics'], ['Reading'], ['Sports'], ['Music']][index % 4],
        currentGrowthScore: score,
        currentGrowthState: state?.label ?? 'Steady',
        personalBestScore: clamp(score + 0.15),
      };
    }),
  });
};

const createAcademicRows = async (tx, context) => {
  const { schoolId, timeline, users } = context;
  const academicYear = { id: id(), schoolId, name: timeline.academicYearName };
  const section = { id: id(), schoolId, name: 'A' };
  const classes = DEMO_CLASS_BLUEPRINTS.map((blueprint, index) => ({
    id: id(),
    gradeId: id(),
    subjectId: id(),
    classSubjectId: id(),
    blueprint,
    teacher: users.teachers[index],
  }));
  await tx.academicYear.create({
    data: {
      ...academicYear,
      startsOn: timeline.academicStartsOn,
      endsOn: timeline.academicEndsOn,
      isCurrent: true,
    },
  });
  await tx.academicTerm.create({
    data: {
      academicYearId: academicYear.id,
      name: 'Term 1',
      startsOn: timeline.termStartsOn,
      endsOn: timeline.termEndsOn,
      sortOrder: 1,
    },
  });
  await tx.section.create({ data: section });
  await tx.gradeLevel.createMany({
    data: classes.map((item, index) => ({
      id: item.gradeId,
      schoolId,
      name: item.blueprint.gradeName,
      gradeNumber: item.blueprint.gradeNumber,
      sortOrder: index + 1,
    })),
  });
  await tx.subject.createMany({
    data: classes.map((item) => ({
      id: item.subjectId,
      schoolId,
      name: item.blueprint.subjectName,
      code: item.blueprint.subjectCode,
      description: `Demo ${item.blueprint.subjectName} curriculum`,
    })),
  });
  await tx.classSection.createMany({
    data: classes.map((item) => ({
      id: item.id,
      schoolId,
      academicYearId: academicYear.id,
      gradeLevelId: item.gradeId,
      sectionId: section.id,
      displayName: item.blueprint.displayName,
      roomNo: item.blueprint.roomNo,
      capacity: 20,
    })),
  });
  await tx.classSubject.createMany({
    data: classes.map((item) => ({
      id: item.classSubjectId,
      classSectionId: item.id,
      subjectId: item.subjectId,
      isCore: true,
      sortOrder: 1,
    })),
  });
  await tx.teacherAssignment.createMany({
    data: classes.map((item) => ({
      teacherId: item.teacher.profileId,
      classSectionId: item.id,
      role: 'CLASS_TEACHER',
      startsOn: timeline.academicStartsOn,
      isPrimary: true,
    })),
  });
  await tx.subjectTeacherMapping.createMany({
    data: classes.map((item) => ({
      teacherId: item.teacher.profileId,
      classSubjectId: item.classSubjectId,
      startsOn: timeline.academicStartsOn,
      isPrimary: true,
    })),
  });
  context.academicYear = academicYear;
  context.classes = classes;
};

const createEnrollmentAndGrowthRows = async (tx, context) => {
  const { schoolId, timeline, users, classes, academicYear, houses, dimensions, growthStates } =
    context;
  await tx.studentEnrollment.createMany({
    data: users.students.map((student) => ({
      studentId: student.profileId,
      academicYearId: academicYear.id,
      classSectionId: classes[student.classIndex].id,
      rollNo: student.classRollNo,
      joinedOn: timeline.academicStartsOn,
      isCurrent: true,
    })),
  });
  await tx.studentHouseMembership.createMany({
    data: users.students.map((student, index) => ({
      studentId: student.profileId,
      houseId: houses[index % houses.length].id,
      startsOn: timeline.academicStartsOn,
    })),
  });
  const cycleId = id();
  await tx.growthCycle.create({
    data: {
      id: cycleId,
      schoolId,
      academicYearId: academicYear.id,
      cycleNumber: 1,
      startsOn: timeline.growthStartsOn,
      endsOn: timeline.growthEndsOn,
      status: 'COMPUTED',
      lastRecalculatedAt: timeline.today,
    },
  });
  const snapshots = users.students.map((student, index) => {
    const overallScore = 3.05 + (index % 16) * 0.11;
    return {
      id: id(),
      studentId: student.profileId,
      cycleId,
      version: 1,
      isCurrent: true,
      growthStateId: growthStateFor(growthStates, overallScore)?.id ?? null,
      overallScore,
      direction: index % 5 === 0 ? 'UP' : index % 7 === 0 ? 'NEEDS_ATTENTION' : 'STEADY',
      computedAt: timeline.today,
      summary: 'Representative demo Growth snapshot',
      metadata: { demoDatasetVersion: DEMO_DATASET_VERSION },
    };
  });
  await tx.growthScoreSnapshot.createMany({ data: snapshots });
  await tx.dimensionScore.createMany({
    data: snapshots.flatMap((snapshot, studentIndex) =>
      dimensions.map((dimension, dimensionIndex) => ({
        snapshotId: snapshot.id,
        dimensionId: dimension.id,
        value: clamp(Number(snapshot.overallScore) + (dimensionIndex - 1.5) * 0.08),
        weight: dimension.defaultWeight,
        insight: 'Representative demo evidence',
        actionableTip: 'Continue the current learning habit.',
        inputs: { demoDatasetVersion: DEMO_DATASET_VERSION, studentIndex },
      })),
    ),
  });
  context.cycleId = cycleId;
};

const createQuizRows = async (tx, context) => {
  const { schoolId, timeline, users, classes, cycleId } = context;
  const quizzes = [];
  const questions = [];
  const options = [];
  const attempts = [];
  const answers = [];
  const activityEvents = [];
  const weeks = [
    { key: 'previous', label: 'Week 1', ...timeline.previousWeek, status: 'CLOSED' },
    { key: 'current', label: 'Week 2', ...timeline.currentWeek, status: 'PUBLISHED' },
  ];
  classes.forEach((classItem, classIndex) => {
    const classStudents = users.students.filter((student) => student.classIndex === classIndex);
    weeks.forEach((week) => {
      const quizId = id();
      const questionOneId = id();
      const questionTwoId = id();
      const questionOneOptions = [0, 1, 2, 3].map((sortOrder) => ({
        id: id(),
        questionId: questionOneId,
        text: ['Option A', 'Option B', 'Option C', 'Option D'][sortOrder],
        isCorrect: sortOrder === 0,
        sortOrder,
      }));
      const questionTwoOptions = [0, 1].map((sortOrder) => ({
        id: id(),
        questionId: questionTwoId,
        text: sortOrder === 0 ? 'True' : 'False',
        isCorrect: sortOrder === 0,
        sortOrder,
      }));
      quizzes.push({
        id: quizId,
        schoolId,
        classSectionId: classItem.id,
        classSubjectId: classItem.classSubjectId,
        teacherUserId: classItem.teacher.id,
        title: `${classItem.blueprint.subjectName} ${week.label} check-in`,
        description: 'Representative two-week demo quiz.',
        instructions: 'Choose the best answer for each question.',
        deadline: week.deadline,
        answerKeyUnlockAt: week.deadline,
        status: week.status,
        totalMarks: 2,
        createdAt: week.createdAt,
      });
      questions.push(
        {
          id: questionOneId,
          quizId,
          subjectId: classItem.subjectId,
          type: 'MULTIPLE_CHOICE',
          text: `Which option best demonstrates this week's ${classItem.blueprint.subjectName} concept?`,
          explanation: 'Option A represents the demonstrated concept.',
          points: 1,
          sortOrder: 1,
          metadata: { demoDatasetVersion: DEMO_DATASET_VERSION },
        },
        {
          id: questionTwoId,
          quizId,
          subjectId: classItem.subjectId,
          type: 'TRUE_FALSE',
          text: 'Consistent practice supports steady learning growth.',
          explanation: 'Regular practice supports durable learning.',
          points: 1,
          sortOrder: 2,
          metadata: { demoDatasetVersion: DEMO_DATASET_VERSION },
        },
      );
      options.push(...questionOneOptions, ...questionTwoOptions);
      if (week.key === 'previous') {
        classStudents.slice(0, 15).forEach((student, attemptIndex) => {
          const attemptId = id();
          const perfect = attemptIndex % 3 !== 0;
          const submittedAt = addHours(week.deadline, -2);
          attempts.push({
            id: attemptId,
            quizId,
            studentId: student.profileId,
            status: 'AUTO_SCORED',
            score: perfect ? 2 : 1,
            maxScore: 2,
            startedAt: addHours(submittedAt, -1),
            submittedAt,
            metadata: { demoDatasetVersion: DEMO_DATASET_VERSION },
          });
          answers.push(
            {
              attemptId,
              questionId: questionOneId,
              selectedOptionId: perfect ? questionOneOptions[0].id : questionOneOptions[1].id,
              isCorrect: perfect,
              score: perfect ? 1 : 0,
            },
            {
              attemptId,
              questionId: questionTwoId,
              selectedOptionId: questionTwoOptions[0].id,
              isCorrect: true,
              score: 1,
            },
          );
          activityEvents.push(
            {
              schoolId,
              studentId: student.profileId,
              cycleId,
              type: 'QUIZ_ATTEMPTED',
              sourceType: 'QUIZ_ATTEMPT',
              sourceId: attemptId,
              participationUnits: 1,
              createdAt: submittedAt,
            },
            {
              schoolId,
              studentId: student.profileId,
              cycleId,
              type: 'QUIZ_SCORE',
              sourceType: 'QUIZ_ATTEMPT',
              sourceId: attemptId,
              points: perfect ? 2 : 1,
              outcomeUnits: 1,
              createdAt: submittedAt,
            },
          );
        });
      }
    });
  });
  await tx.quiz.createMany({ data: quizzes });
  await tx.quizQuestion.createMany({ data: questions });
  await tx.quizOption.createMany({ data: options });
  await tx.quizAttempt.createMany({ data: attempts });
  await tx.quizAnswer.createMany({ data: answers });
  await tx.activityEvent.createMany({ data: activityEvents });
  context.quizzes = quizzes;
};

const createNoticeRows = async (tx, context) => {
  const { schoolId, timeline, users, classes } = context;
  const notifications = [];
  const notices = [];
  const classTargets = [];
  const studentTargets = [];
  const recipients = [];
  const weeks = [
    { label: 'Week 1', createdAt: timeline.previousWeek.createdAt },
    { label: 'Week 2', createdAt: timeline.currentWeek.createdAt },
  ];
  classes.forEach((classItem, classIndex) => {
    const classStudents = users.students.filter((student) => student.classIndex === classIndex);
    weeks.forEach((week, weekIndex) => {
      const noticeId = id();
      const notificationId = id();
      const subject = `${week.label} learning update`;
      const body = `A representative ${classItem.blueprint.displayName} notice for the managed demo dataset.`;
      notifications.push({
        id: notificationId,
        schoolId,
        category: 'TEACHER_UPDATE',
        title: subject,
        body,
        urgent: weekIndex === 1,
        sourceType: 'TEACHER_NOTICE',
        sourceId: noticeId,
        createdAt: week.createdAt,
      });
      notices.push({
        id: noticeId,
        schoolId,
        teacherUserId: classItem.teacher.id,
        notificationId,
        idempotencyKey: `demo:${DEMO_DATASET_VERSION}:notice:${classIndex + 1}:${weekIndex + 1}`,
        requestHash: hashDemoRecord({ classIndex, weekIndex, subject, body }),
        targetType: 'WHOLE_CLASS',
        subject,
        body,
        urgent: weekIndex === 1,
        recipientCount: classStudents.length,
        createdAt: week.createdAt,
      });
      classTargets.push({
        teacherNoticeId: noticeId,
        classSectionId: classItem.id,
        displayNameSnapshot: classItem.blueprint.displayName,
      });
      classStudents.forEach((student) => {
        recipients.push({ notificationId, studentId: student.profileId });
        studentTargets.push({
          teacherNoticeId: noticeId,
          studentId: student.profileId,
          fullNameSnapshot: student.fullName,
          rollNoSnapshot: student.classRollNo,
        });
      });
    });
  });
  await tx.notification.createMany({ data: notifications });
  await tx.notificationRecipient.createMany({ data: recipients });
  await tx.teacherNotice.createMany({ data: notices });
  await tx.teacherNoticeClass.createMany({ data: classTargets });
  await tx.teacherNoticeStudent.createMany({ data: studentTargets });
  context.notices = notices;
};

export const seedDemoSchoolDataset = async (
  tx,
  { schoolId, schoolSlug, principalEmail, principalPasswordHash, now = new Date() },
) => {
  const [roles, houses, dimensions, growthStates] = await Promise.all([
    tx.role.findMany({ where: { schoolId }, select: { id: true, slug: true } }),
    tx.house.findMany({ where: { schoolId, isActive: true }, orderBy: { name: 'asc' } }),
    tx.growthDimension.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    tx.growthState.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);
  if (houses.length !== 4 || dimensions.length !== 4 || growthStates.length < 5) {
    throw new Error('Demo dataset defaults are incomplete');
  }
  const timeline = buildDemoTimeline(now);
  const users = buildUsers({
    schoolId,
    schoolSlug,
    principalEmail,
    principalPasswordHash,
    roles,
    now,
  });
  const context = { schoolId, timeline, users, houses, dimensions, growthStates };
  await createIdentityRows(tx, context);
  await createAcademicRows(tx, context);
  await createEnrollmentAndGrowthRows(tx, context);
  await createQuizRows(tx, context);
  await createNoticeRows(tx, context);
  await tx.featureFlag.updateMany({
    where: { schoolId, key: 'houseCup.enabled' },
    data: { enabled: true },
  });
  return {
    summary: { ...DEMO_DATASET_SUMMARY },
    principal: {
      id: users.principal.id,
      fullName: users.principal.fullName,
      email: users.principal.email,
      status: users.principal.status,
      mustChangePassword: users.principal.mustChangePassword,
    },
  };
};
