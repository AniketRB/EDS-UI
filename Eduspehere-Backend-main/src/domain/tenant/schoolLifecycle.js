import { CustomError } from '@/services/core/CustomResponse.js';

export const SCHOOL_STATUS_TRANSITIONS = Object.freeze({
  TRIAL: Object.freeze(['ACTIVE', 'SUSPENDED']),
  ACTIVE: Object.freeze(['SUSPENDED']),
  SUSPENDED: Object.freeze(['ACTIVE']),
  ARCHIVED: Object.freeze([]),
});

export const assertSchoolStatusTransition = (currentStatus, targetStatus) => {
  if (currentStatus === targetStatus) {
    throw new CustomError(`School is already ${targetStatus.toLowerCase()}`, 409);
  }
  if (!SCHOOL_STATUS_TRANSITIONS[currentStatus]?.includes(targetStatus)) {
    throw new CustomError(
      `Cannot change school status from ${currentStatus} to ${targetStatus}`,
      409,
    );
  }
  return true;
};
