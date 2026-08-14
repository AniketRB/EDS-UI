const uniqueIds = (values = []) => [...new Set(values.filter(Boolean))];

export const STUDENT_NOTIFICATION_EVENTS = Object.freeze({
  ANNOUNCEMENT: 'Announcement',
  CLASS_WALL_PUBLISHED: 'CLASS_WALL_PUBLISHED',
  ECHO_CLASS_WALL: 'ECHO_MODERATION',
  ECHO_SCHOOL_WALL: 'ECHO_SCHOOL_PUBLISH',
  GROWTH_OBSERVATION: 'GROWTH_OBSERVATION',
  PLANNER_EVENT: 'PLANNER_EVENT',
  QUIZ_PUBLISHED: 'QUIZ_PUBLISHED',
  RESOURCE_ASSIGNED: 'RESOURCE_ASSIGNED',
  SCHOOL_WALL_PUBLISHED: 'SCHOOL_WALL_PUBLISHED',
  SPARK_SCHEDULED: 'SPARK_SCHEDULED',
  SPARK_WALL_FEATURED: 'SPARK_WALL_PUBLICATION',
  TEACHER_NOTICE: 'TEACHER_NOTICE',
});

export const buildNotificationAudience = ({
  allStudents = false,
  classSectionIds = [],
  studentIds = [],
  userIds = [],
} = {}) => {
  const classes = uniqueIds(classSectionIds);
  const students = uniqueIds(studentIds);
  const users = uniqueIds(userIds);
  return {
    allStudents: Boolean(allStudents),
    ...(classes.length > 0
      ? { classAudiences: { create: classes.map((classSectionId) => ({ classSectionId })) } }
      : {}),
    ...(students.length > 0 || users.length > 0
      ? {
          recipients: {
            create: [
              ...students.map((studentId) => ({ studentId })),
              ...users.map((userId) => ({ userId })),
            ],
          },
        }
      : {}),
  };
};
