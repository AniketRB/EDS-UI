export const STUDENT_API_FAILURE_KIND = Object.freeze({
  AUTHENTICATION: "AUTHENTICATION",
  REQUEST: "REQUEST",
});

export const classifyStudentApiFailure = (status) =>
  Number(status) === 401
    ? STUDENT_API_FAILURE_KIND.AUTHENTICATION
    : STUDENT_API_FAILURE_KIND.REQUEST;
