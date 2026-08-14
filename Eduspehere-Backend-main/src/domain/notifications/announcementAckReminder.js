export const ANNOUNCEMENT_SOURCE_TYPE = 'Announcement';

export const ANNOUNCEMENT_ACK_REMINDER_STAGES = Object.freeze({
  1: Object.freeze({
    stage: 1,
    previousReminderCount: 0,
    thresholdHours: 24,
    sourceType: 'ANNOUNCEMENT_ACK_REMINDER_24H',
  }),
  2: Object.freeze({
    stage: 2,
    previousReminderCount: 1,
    thresholdHours: 48,
    sourceType: 'ANNOUNCEMENT_ACK_REMINDER_48H',
  }),
});

export const ANNOUNCEMENT_ACK_REMINDER_SOURCE_TYPES = Object.freeze(
  Object.values(ANNOUNCEMENT_ACK_REMINDER_STAGES).map(({ sourceType }) => sourceType),
);

export const announcementAckReminderStage = (stage) =>
  ANNOUNCEMENT_ACK_REMINDER_STAGES[Number(stage)] ?? null;

export const announcementAckReminderLockKey = (announcementId, stage) => {
  const definition = announcementAckReminderStage(stage);
  return announcementId && definition
    ? `announcement-ack:${announcementId}:${definition.stage}`
    : null;
};

export const isAnnouncementAckReminderDue = (stage, publishedAt, now) => {
  const definition = announcementAckReminderStage(stage);
  if (!definition || !publishedAt || !now) return false;
  return now.getTime() >= publishedAt.getTime() + definition.thresholdHours * 60 * 60 * 1000;
};
