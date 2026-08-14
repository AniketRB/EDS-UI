import { CustomError } from '@/services/core/CustomResponse.js';

export const AUTHENTICATABLE_USER_STATUSES = Object.freeze(['ACTIVE', 'INVITED']);
export const ACCESSIBLE_SCHOOL_STATUSES = Object.freeze(['ACTIVE', 'TRIAL']);

export const isSchoolAccessible = (school) =>
  !school || ACCESSIBLE_SCHOOL_STATUSES.includes(school.status);

export const getAccountAccessFailure = (user) => {
  if (!user) return { message: 'Invalid email or password', statusCode: 401 };
  if (!AUTHENTICATABLE_USER_STATUSES.includes(user.status)) {
    return { message: 'User account is not active', statusCode: 403 };
  }
  if (user.status === 'INVITED' && !user.mustChangePassword) {
    return { message: 'User account is not active', statusCode: 403 };
  }
  if (!isSchoolAccessible(user.school)) {
    return { message: 'School access is unavailable', statusCode: 403 };
  }
  return null;
};

export const assertAccountCanAuthenticate = (user) => {
  const failure = getAccountAccessFailure(user);
  if (failure) throw new CustomError(failure.message, failure.statusCode);
  return user;
};
