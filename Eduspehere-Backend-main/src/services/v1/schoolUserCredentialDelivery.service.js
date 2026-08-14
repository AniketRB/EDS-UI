import { EMAIL_TYPES, QUEUE_KEYS, USER_TYPES } from '@/utils/constants/app.constant.js';

export const getSchoolUserCredentialRecipientType = (kind) =>
  kind === 'STUDENT' ? USER_TYPES.STUDENT : USER_TYPES.USER;

export const queueSchoolUserCredentialDelivery = async ({
  deliveryId,
  email,
  recipientEmail = email,
  fullName,
  kind,
  temporaryPassword,
}) => {
  // Queue infrastructure is loaded only when the production adapter is invoked.
  // Tests inject an adapter through Express app.locals and never initialize Redis.
  const { emailQueue } = await import('@/config/queue.config.js');
  await emailQueue.add(
    QUEUE_KEYS.EMAIL,
    {
      type: EMAIL_TYPES.WELCOME,
      payload: {
        email: recipientEmail,
        accountEmail: email,
        fullName,
        password: temporaryPassword,
      },
      userType: getSchoolUserCredentialRecipientType(kind),
    },
    {
      jobId: `school-user-invitation-${deliveryId}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { age: 3600, count: 100 },
      removeOnFail: { age: 24 * 3600 },
    },
  );

  return { state: 'QUEUED' };
};
