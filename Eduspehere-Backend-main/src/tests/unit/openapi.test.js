import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import YAML from 'yaml';

const document = YAML.parse(fs.readFileSync('docs/api/edusphere-openapi.yaml', 'utf8'));

const collectRefs = (value, refs = []) => {
  if (Array.isArray(value)) value.forEach((item) => collectRefs(item, refs));
  else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      if (key === '$ref') refs.push(item);
      collectRefs(item, refs);
    });
  }
  return refs;
};

test('OpenAPI is parseable, local references resolve, and quarantined routes are absent', () => {
  assert.equal(document.openapi, '3.1.0');
  assert.equal(document.paths['/auth/register'], undefined);
  assert.equal(
    Object.keys(document.paths).some((path) => path.startsWith('/master-data')),
    false,
  );
  assert.equal(
    Object.keys(document.paths).some((path) => path.startsWith('/features')),
    false,
  );

  for (const ref of collectRefs(document)) {
    assert.match(ref, /^#\//, `Only local OpenAPI references are supported: ${ref}`);
    const resolved = ref
      .slice(2)
      .split('/')
      .reduce((value, segment) => value?.[segment], document);
    assert.notEqual(resolved, undefined, `Missing OpenAPI reference: ${ref}`);
  }
});

test('OpenAPI documents cookie-only refresh and idempotent provisioning', () => {
  assert.equal(document.paths['/auth/refresh-token'].post.requestBody, undefined);
  const createSchoolParameters = document.paths['/onboarding/schools'].post.parameters;
  assert.equal(
    createSchoolParameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  const inviteParameters = document.paths['/onboarding/schools/{schoolId}/users'].post.parameters;
  assert.equal(
    inviteParameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  assert.equal(
    document.paths['/school/users'].post.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
});

test('OpenAPI documents the offline-first student identity and recovery lifecycle', () => {
  assert.ok(document.paths['/school/students/import'].post);
  assert.ok(document.paths['/school/students/credentials/issue'].post);
  assert.ok(document.paths['/school/students/{studentUserId}/credentials/rotate'].post);
  assert.ok(document.paths['/auth/recovery-email'].post);
  assert.ok(document.paths['/auth/forgot-password'].post);
  assert.equal(document.paths['/auth/forgot-password'].post.security.length, 0);
  assert.equal(
    document.components.schemas.StudentRosterImportRequest.properties.students.maxItems,
    500,
  );
  assert.equal(
    document.components.schemas.ChangePasswordRequest.properties.newPassword.minLength,
    8,
  );
  assert.equal(
    document.components.schemas.ResetStudentPasswordRequest.properties.newPassword.minLength,
    8,
  );
});

test('OpenAPI keeps The Drop anonymous, ephemeral, and source-text free', () => {
  const submission = document.paths['/public/drop/{schoolSlug}/submissions'].post;
  const studentSubmission = document.paths['/student/drop/submissions'].post;
  assert.deepEqual(submission.security, []);
  assert.equal(
    submission.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/DropDeviceToken',
    ),
    true,
  );
  assert.equal(document.components.schemas.PublicDropReceipt.properties.text, undefined);
  assert.equal(document.components.schemas.PublicDropReceipt.properties.internalNotes, undefined);
  assert.equal(studentSubmission.security, undefined);
  assert.match(studentSubmission.description, /identifier is not stored/i);
  assert.equal(document.paths['/school/drop/submissions'].get.security, undefined);
});

test('OpenAPI documents a recipient-owned notification inbox with no deletion surface', () => {
  const realtime = document.paths['/school/events/stream'].get;
  assert.ok(realtime);
  assert.match(realtime.description, /Last-Event-ID/);
  assert.match(realtime.description, /no domain content or learner identity/i);
  assert.ok(document.paths['/school/notifications'].get);
  const compose = document.paths['/school/notifications/notices'].post;
  const sent = document.paths['/school/notifications/notices/sent'].get;
  assert.ok(compose);
  assert.ok(sent);
  assert.match(
    sent.description,
    /assigning the school-wide permission to a Teacher does not broaden/i,
  );
  assert.equal(
    compose.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  assert.ok(document.paths['/school/notifications/read-all'].patch);
  assert.ok(document.paths['/school/notifications/{recipientId}/read'].patch);
  assert.ok(document.paths['/school/notifications/{recipientId}/acknowledge'].patch);
  assert.match(
    document.paths['/school/notifications/{recipientId}/acknowledge'].patch.description,
    /related original and reminder inbox deliveries/i,
  );
  assert.equal(document.paths['/school/notifications'].delete, undefined);
  assert.equal(document.paths['/school/notifications/{recipientId}'], undefined);
  const safeNotification = document.components.schemas.SafeNotification;
  assert.equal(safeNotification.properties.schoolId, undefined);
  assert.equal(safeNotification.properties.studentId, undefined);
  assert.equal(safeNotification.properties.userId, undefined);
  assert.equal(safeNotification.properties.reminderCount, undefined);
  assert.ok(safeNotification.required.includes('actor'));
  assert.ok(safeNotification.required.includes('requiresAcknowledgement'));
  assert.equal(document.components.schemas.NotificationActor.properties.userId, undefined);
  const requestNotice = document.components.schemas.CreateTeacherNoticeRequest.properties.notice;
  assert.equal(requestNotice.additionalProperties, false);
  assert.equal(requestNotice.properties.schoolId, undefined);
  assert.equal(requestNotice.properties.teacherUserId, undefined);
  const safeTeacherNotice = document.components.schemas.SafeTeacherNotice;
  assert.equal(safeTeacherNotice.properties.schoolId, undefined);
  assert.equal(safeTeacherNotice.properties.teacherUserId, undefined);
  assert.equal(safeTeacherNotice.properties.notificationId, undefined);
  assert.equal(safeTeacherNotice.properties.requestHash, undefined);
  const safeSentTeacherNotice = document.components.schemas.SafeSentTeacherNotice;
  assert.equal(safeSentTeacherNotice.properties.students, undefined);
  assert.equal(safeSentTeacherNotice.properties.schoolId, undefined);
  assert.equal(safeSentTeacherNotice.properties.notificationId, undefined);
});

test('OpenAPI exposes relationship-scoped academics without tenant-controlled school ids', () => {
  assert.ok(
    document.paths['/school/academic-setup/class-sections/{classSectionId}/relationships'].get,
  );
  assert.ok(document.paths['/school/academic-setup/teacher-assignments'].post);
  assert.ok(document.paths['/school/academic-setup/subject-teacher-mappings'].post);
  assert.ok(document.paths['/school/academic-setup/enrollments'].post);
  assert.ok(document.paths['/school/academic-setup/enrollment-movements'].post);
  assert.equal(
    document.components.schemas.CreateTeacherAssignmentRequest.properties.assignment.properties
      .schoolId,
    undefined,
  );
  assert.equal(
    document.components.schemas.CreateStudentEnrollmentRequest.properties.enrollment.properties
      .academicYearId,
    undefined,
  );
});

test('OpenAPI documents role-scoped people directories and managed faculty profiles', () => {
  const students = document.paths['/school/directory/students'].get;
  const faculty = document.paths['/school/directory/faculty'].get;
  const facultyProfile = document.paths['/school/staff-profile/teachers/{staffUserId}'].get;

  assert.ok(students);
  assert.ok(faculty);
  assert.ok(facultyProfile);
  assert.match(students.description, /Teachers see only students/i);
  assert.match(faculty.description, /Principals and School Admins/i);
  assert.match(facultyProfile.description, /school:users:manage/i);
  assert.equal(
    students.parameters.some((parameter) => parameter.name === 'schoolId'),
    false,
  );
  assert.equal(
    faculty.parameters.some((parameter) => parameter.name === 'schoolId'),
    false,
  );
  assert.deepEqual(document.components.schemas.StudentDirectoryEnvelope.properties, undefined);
  assert.equal(document.components.schemas.StudentDirectoryItem.properties.schoolId, undefined);
  assert.equal(document.components.schemas.FacultyDirectoryItem.properties.schoolId, undefined);
});

test('OpenAPI keeps teacher work updates private-by-default and has no delete surface', () => {
  assert.ok(document.paths['/school/work-updates'].get);
  assert.ok(document.paths['/school/work-updates'].post);
  assert.ok(document.paths['/school/work-updates/{workUpdateId}'].patch);
  assert.equal(document.paths['/school/work-updates/{workUpdateId}'].delete, undefined);
  assert.equal(
    document.components.schemas.CreateWorkUpdateRequest.properties.workUpdate.properties
      .sharedWithAdmin.default,
    false,
  );
  assert.equal(
    document.paths['/school/work-updates'].get.parameters.some(
      (parameter) => parameter.name === 'search',
    ),
    false,
  );
});

test('OpenAPI documents immediate retry-safe announcements without schedule or delete APIs', () => {
  const publication = document.paths['/school/announcements'].post;
  assert.ok(publication);
  assert.match(publication.description, /24 and 48 hours/i);
  assert.equal(
    publication.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  assert.equal(
    document.components.schemas.CreateAnnouncementRequest.properties.announcement.properties
      .scheduledAt,
    undefined,
  );
  assert.equal(document.paths['/school/announcements'].delete, undefined);
  assert.equal(document.paths['/school/announcements/{announcementId}'], undefined);
});

test('OpenAPI exposes no parent-facing or contact-integrity endpoints in the five-actor scope', () => {
  assert.equal(document.paths['/public/parent/{token}'], undefined);
  assert.equal(document.paths['/school/parent-links'], undefined);
  assert.equal(document.paths['/school/parent-links/{parentLinkId}/revoke'], undefined);
  assert.equal(document.paths['/school/dashboard/admin/contact-integrity'], undefined);
});

test('OpenAPI separates Class Teacher Echo approval from Principal school publication', () => {
  assert.ok(document.paths['/school/echo'].post);
  assert.ok(document.paths['/school/echo/mine'].get);
  assert.ok(document.paths['/school/echo/feed'].get);
  assert.ok(document.paths['/school/echo/class-feed'].get);
  assert.ok(document.paths['/school/echo/moderation'].get);
  assert.ok(document.paths['/school/echo/school-moderation'].get);
  assert.ok(document.paths['/school/echo/{echoId}/moderate'].patch);
  assert.ok(document.paths['/school/echo/{echoId}/publish-school'].patch);
  assert.ok(document.paths['/school/echo/overdue-scan'].post);
  assert.equal(document.paths['/public/echo'], undefined);
  assert.equal(document.paths['/school/echo'].delete, undefined);
  assert.equal(document.paths['/school/echo/{echoId}'], undefined);
  assert.equal(
    document.paths['/school/echo'].post.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  const input = document.components.schemas.CreateEchoRequest.properties.echo.properties;
  assert.ok(input.category);
  assert.equal(input.studentId, undefined);
  assert.equal(input.classSectionId, undefined);
  assert.equal(input.anonymous, undefined);
  assert.equal(document.components.schemas.OwnEcho.properties.archiveReason, undefined);
  assert.deepEqual(document.components.schemas.OwnEcho.properties.displayStatus.enum, [
    'UNDER_REVIEW',
    'NOT_FEATURED',
    'ACKNOWLEDGED',
    'PUBLISHED',
  ]);
  assert.equal(document.components.schemas.OwnEcho.properties.moderationRemark, undefined);
  const moderationOutcomes =
    document.components.schemas.ModerateEchoRequest.properties.moderation.oneOf.map(
      (outcome) => outcome.properties.action.const,
    );
  assert.deepEqual(moderationOutcomes, ['PROMOTE_TO_WALL', 'ARCHIVE']);
  assert.deepEqual(
    document.components.schemas.ModerateEchoRequest.properties.moderation.oneOf[1].required,
    ['action', 'reason', 'remark'],
  );
});

test('OpenAPI keeps Spark participation-only and weekly selection blind until lock', () => {
  for (const path of [
    '/school/spark/today',
    '/school/spark/prompts',
    '/school/spark/prompts/{promptId}/activity',
    '/school/spark/prompts/{promptId}/responses',
    '/school/spark/moderation',
    '/school/spark/responses/{responseId}/moderate',
    '/school/spark/wall-selection',
    '/school/spark/wall-selection/{selectionId}/lock',
    '/school/spark/fallback-scan',
  ]) {
    assert.ok(document.paths[path], `missing ${path}`);
  }
  assert.equal(document.paths['/school/spark/media'], undefined);
  assert.equal(document.paths['/public/spark'], undefined);
  assert.equal(document.paths['/school/spark/prompts'].delete, undefined);
  assert.equal(document.paths['/school/spark/responses/{responseId}'], undefined);
  const submissionVariants =
    document.components.schemas.SubmitSparkResponseRequest.properties.response.oneOf;
  const submission = Object.assign({}, ...submissionVariants.map((variant) => variant.properties));
  assert.equal(submission.correct, undefined);
  assert.equal(submission.points, undefined);
  assert.equal(submission.studentId, undefined);
  assert.ok(submission.text);
  assert.ok(submission.selectedOptionId);
  const promptInput =
    document.components.schemas.CreateSparkPromptRequest.properties.prompt.properties;
  assert.ok(promptInput.imageAssetId);
  assert.equal(promptInput.imageUrl, undefined);
  const ownPrompt = document.components.schemas.OwnSparkPrompt.properties;
  assert.equal(ownPrompt.status, undefined);
  assert.equal(ownPrompt.creator, undefined);
  assert.equal(ownPrompt._count, undefined);
  assert.equal(ownPrompt.createdAt, undefined);
  assert.equal(ownPrompt.updatedAt, undefined);
  const ownStreak = document.components.schemas.SparkStreak.properties;
  assert.equal(ownStreak.id, undefined);
  assert.equal(ownStreak.studentId, undefined);
  assert.equal(ownStreak.updatedAt, undefined);
  const participationCalendar = document.components.schemas.SparkParticipationCalendar.properties;
  assert.ok(participationCalendar.dates);
  assert.equal(participationCalendar.studentId, undefined);
  assert.equal(participationCalendar.responseIds, undefined);
  const staffPrompt = document.components.schemas.SparkPrompt.properties;
  const creator = staffPrompt.creator.oneOf[0].properties;
  assert.equal(creator.id, undefined);
  assert.equal(creator.kind, undefined);
  assert.equal(staffPrompt.updatedAt, undefined);
  const moderation = document.components.schemas.SparkModerationResponse.properties;
  assert.equal(moderation.student.properties.id, undefined);
  assert.equal(moderation.student.properties.userId, undefined);
  assert.equal(moderation.student.properties.user.properties.avatarUrl, undefined);
  assert.equal(moderation.prompt.properties.id, undefined);
  const revealed =
    document.components.schemas.SparkRevealedSelection.properties.responses.items.properties;
  assert.equal(revealed.responseId, undefined);
  assert.equal(revealed.student.properties.avatarUrl, undefined);
  const blind = document.components.schemas.SparkBlindCandidate.properties;
  assert.ok(blind.selectionToken);
  assert.equal(blind.responseId, undefined);
  assert.equal(blind.studentId, undefined);
  assert.equal(blind.student, undefined);
  assert.equal(blind.fullName, undefined);
  assert.equal(blind.avatarUrl, undefined);
  const save =
    document.components.schemas.SaveSparkWallSelectionRequest.properties.selection.properties;
  assert.ok(save.selectionTokens);
  assert.equal(save.responseIds, undefined);
  assert.match(
    document.paths['/school/spark/wall-selection'].get.description,
    /no response ID, student ID, name, avatar, admission number, or roll number/i,
  );
  assert.match(
    document.paths['/school/spark/prompts/{promptId}/responses'].post.description,
    /Participation creates one activity event regardless of text or moderation/i,
  );
});

test('OpenAPI exposes one reusable tenant Media Vault outside feature namespaces', () => {
  const path = document.paths['/school/media-vault'];
  assert.ok(path?.get);
  assert.ok(path?.post);
  assert.equal(path.get.tags.includes('Media Vault'), true);
  assert.equal(path.post.tags.includes('Media Vault'), true);
  assert.ok(document.components.schemas.MediaVaultItem);
  assert.equal(document.components.schemas.SparkMediaItem, undefined);
});

test('OpenAPI keeps the School Wall consent-gated, independently reviewed, and public-safe', () => {
  for (const path of [
    '/school/wall',
    '/school/wall/class-feed',
    '/school/wall/{postId}',
    '/school/wall/{postId}/review',
    '/school/wall/{postId}/promote-school',
    '/school/wall/consents',
    '/school/wall/consents/{consentId}/revoke',
    '/school/wall/overdue-scan',
    '/public/wall/{schoolSlug}',
  ]) {
    assert.ok(document.paths[path], `missing ${path}`);
  }
  assert.deepEqual(document.paths['/public/wall/{schoolSlug}'].get.security, []);
  assert.equal(document.paths['/public/wall/{schoolSlug}'].post, undefined);
  assert.equal(document.paths['/school/wall'].delete, undefined);
  assert.equal(document.paths['/school/wall/{postId}'].delete, undefined);
  assert.equal(document.paths['/school/wall/{postId}/reactions'], undefined);
  assert.equal(document.paths['/school/wall/{postId}/comments'], undefined);
  assert.equal(
    document.paths['/school/wall'].post.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );

  const input = document.components.schemas.CreateWallPostRequest.properties.post.properties;
  assert.ok(input.scope);
  assert.ok(input.classSectionId);
  assert.ok(document.components.schemas.WallMediaInput.properties.assetId);
  for (const serverOwned of [
    'schoolId',
    'authorUserId',
    'status',
    'public',
    'consentFlag',
    'publishedAt',
  ]) {
    assert.equal(input[serverOwned], undefined, `${serverOwned} must stay server owned`);
  }
  const publicPost = document.components.schemas.PublicWallPost.properties;
  for (const protectedField of [
    'authorUserId',
    'sourceType',
    'sourceId',
    'status',
    'consentFlag',
    'reviews',
    'reviewDeadlineAt',
  ]) {
    assert.equal(publicPost[protectedField], undefined, `${protectedField} leaked publicly`);
  }
  const publicStudent = publicPost.students.items.properties;
  assert.deepEqual(Object.keys(publicStudent).sort(), ['avatarUrl', 'fullName']);
  assert.ok(
    document.components.schemas.SchoolProfilePatch.properties.school.properties.publicWallEnabled,
  );
});

test('OpenAPI documents score-neutral response experience feedback and anonymous analytics', () => {
  assert.ok(document.paths['/school/response-feedback/mine'].get);
  assert.ok(document.paths['/school/response-feedback'].post);
  assert.ok(document.paths['/school/response-feedback/analytics'].get);
  const input =
    document.components.schemas.SaveResponseFeedbackRequest.properties.feedback.properties;
  assert.equal(input.tags.maxItems, 3);
  assert.equal(input.score, undefined);
  assert.equal(input.studentId, undefined);
});

test('OpenAPI documents administrator-bound Viewing As as expiring and read-only', () => {
  for (const path of [
    '/school/viewing-as/targets',
    '/school/viewing-as/sessions',
    '/school/viewing-as/sessions/{sessionId}/end',
  ]) {
    assert.ok(document.paths[path], `missing ${path}`);
  }
  const start = document.paths['/school/viewing-as/sessions'].post;
  assert.match(start.description, /GET, HEAD, or OPTIONS/);
  assert.match(start.description, /rejected before the target identity is projected/i);
  assert.equal(document.paths['/school/viewing-as/sessions'].get, undefined);
  assert.equal(document.paths['/school/viewing-as/sessions/{sessionId}/end'].delete, undefined);
  assert.equal(
    document.paths['/auth/me'].get.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/ViewingAsSessionHeader',
    ),
    true,
  );
  const target = document.components.schemas.ViewingAsTarget.properties;
  assert.equal(target.email, undefined);
  assert.equal(target.phone, undefined);
  assert.equal(target.guardianName, undefined);
  assert.equal(target.currentGrowthScore, undefined);
  assert.equal(document.components.schemas.ViewingAsSession.properties.reason, undefined);
  assert.equal(document.components.schemas.ViewingAsSession.properties.adminUserId, undefined);
});

test('OpenAPI keeps achievements retry-safe, non-deletable, and co-sign protected', () => {
  assert.ok(document.paths['/school/achievements'].post);
  assert.ok(document.paths['/school/achievements/mine'].get);
  assert.ok(document.paths['/school/achievements/verification'].get);
  assert.ok(document.paths['/school/achievements/{achievementId}/review'].patch);
  assert.equal(document.paths['/school/achievements'].delete, undefined);
  assert.equal(document.paths['/school/achievements/{achievementId}'], undefined);
  assert.equal(
    document.paths['/school/achievements'].post.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  const input =
    document.components.schemas.CreateAchievementRequest.properties.achievement.properties;
  assert.equal(input.schoolId, undefined);
  assert.equal(input.studentId, undefined);
  assert.equal(input.verifiedByTeacherId, undefined);
  assert.equal(input.status, undefined);
  const own = document.components.schemas.OwnAchievement.properties;
  assert.equal(own.status, undefined);
  assert.equal(own.student, undefined);
  assert.equal(own.verifiedBy, undefined);
  assert.equal(own.secondApprover, undefined);
  assert.deepEqual(document.components.schemas.AchievementDisplayStatus.enum, [
    'UNDER_REVIEW',
    'ADDITIONAL_REVIEW',
    'NOT_VERIFIED',
    'VERIFIED',
  ]);
  assert.match(
    document.paths['/school/achievements/{achievementId}/review'].patch.description,
    /four consecutive/i,
  );
});

test('OpenAPI documents mapping-scoped resources, idempotent participation, and no delete surface', () => {
  assert.ok(document.paths['/school/resources'].get);
  assert.ok(document.paths['/school/resources'].post);
  assert.ok(document.paths['/school/resources/{resourceId}/archive'].patch);
  assert.ok(document.paths['/school/resources/{resourceId}/acknowledge'].post);
  assert.ok(document.paths['/school/resources/{resourceId}/homework-submission'].post);
  assert.ok(document.paths['/school/resources/{resourceId}/homework-submissions'].get);
  assert.ok(
    document.paths['/school/resources/{resourceId}/homework-submissions/{submissionId}/review']
      .patch,
  );
  assert.ok(document.paths['/school/resources/{resourceId}/reminder'].post);
  assert.equal(document.paths['/school/resources'].delete, undefined);
  assert.equal(document.paths['/school/resources/{resourceId}'], undefined);

  const resourceInput =
    document.components.schemas.CreateResourceRequest.properties.resource.properties;
  assert.equal(resourceInput.schoolId, undefined);
  assert.equal(resourceInput.teacherUserId, undefined);
  assert.equal(resourceInput.studentIds, undefined);
  assert.deepEqual(
    document.components.schemas.ResourceListEnvelope.allOf[1].properties.data.properties.visibility
      .enum,
    ['OWN_CREATED', 'OWN_ASSIGNED'],
  );
});

test('OpenAPI exposes a safe mapped-teacher context instead of tenant-controlled selectors', () => {
  assert.ok(document.paths['/school/teaching-context'].get);
  assert.ok(document.paths['/school/teaching-context/classes/{classSectionId}/students'].get);
  assert.equal(document.paths['/school/teaching-context'].post, undefined);
  assert.equal(document.components.schemas.TeachingStudent.properties.email, undefined);
  assert.equal(document.components.schemas.TeachingStudent.properties.phone, undefined);
  assert.equal(document.components.schemas.TeachingStudent.properties.schoolId, undefined);
  assert.equal(
    document.components.schemas.TeachingStudent.properties.currentGrowthScore,
    undefined,
  );
});

test('OpenAPI own student profile excludes peers and protected behavior evidence', () => {
  const endpoint = document.paths['/school/student-profile/me'].get;
  assert.ok(endpoint);
  assert.equal(document.paths['/school/student-profile/{studentId}'], undefined);
  const schema = document.components.schemas.OwnStudentProfileEnvelope;
  const serialized = JSON.stringify(schema);
  assert.doesNotMatch(
    serialized,
    /peer|rank|classAverage|concern|incident|observation|manualAdjustment|reversal|sourceId|schoolId|studentId/i,
  );
  const timeline =
    schema.allOf[1].properties.data.properties.activityTimeline.items.properties.type.enum;
  assert.equal(timeline.includes('OBSERVATION_LOGGED'), false);
  assert.equal(timeline.includes('MANUAL_ADJUSTMENT'), false);
  assert.equal(timeline.includes('REVERSAL'), false);
  assert.match(endpoint.description, /verified achievements only/i);
  const resume = document.paths['/school/student-profile/me/resume'].get;
  assert.ok(resume);
  assert.ok(resume.responses['200'].content['application/pdf']);
  assert.match(resume.description, /Class 10 or 12/i);
  assert.doesNotMatch(
    resume.description,
    /peer rank|class ranking|unverified achievement data is included/i,
  );
});

test('OpenAPI documents a retry-safe own-teacher planner with no mutation beyond creation', () => {
  const planner = document.paths['/school/planner'];
  assert.ok(planner.get);
  assert.ok(planner.post);
  assert.equal(
    planner.post.parameters.some(
      (parameter) => parameter.$ref === '#/components/parameters/IdempotencyKey',
    ),
    true,
  );
  assert.equal(planner.patch, undefined);
  assert.equal(planner.delete, undefined);
  const input = document.components.schemas.CreatePlannerEventRequest.properties.event.properties;
  assert.equal(input.schoolId, undefined);
  assert.equal(input.teacherUserId, undefined);
  assert.equal(input.studentIds, undefined);
  const timetable = document.paths['/school/planner/timetable'];
  assert.ok(timetable.get);
  assert.equal(timetable.post, undefined);
  assert.equal(timetable.patch, undefined);
  assert.equal(timetable.delete, undefined);
  const ownPeriod = document.components.schemas.TeacherTimetablePeriod;
  assert.equal(ownPeriod.properties.schoolId, undefined);
  assert.equal(ownPeriod.properties.teacherUserId, undefined);
  assert.equal(ownPeriod.properties.teacher, undefined);

  const administration = document.paths['/school/academic-setup/timetable-periods'];
  assert.ok(administration.get);
  assert.ok(administration.post);
  assert.equal(administration.delete, undefined);
  const archive = document.paths['/school/academic-setup/timetable-periods/{periodId}/archive'];
  assert.ok(archive.patch);
  assert.equal(archive.delete, undefined);
  const regularInput =
    document.components.schemas.CreateTeacherTimetablePeriodRequest.properties.period.properties;
  assert.equal(regularInput.schoolId, undefined);
  assert.equal(regularInput.academicYearId, undefined);
});
