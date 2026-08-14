import {
  handleGetRequest,
  handleGetResponse,
  handlePatchRequest,
} from "@/api/common.api";
import {
  buildOwnStudentProfileUrl,
  normalizeOwnStudentProfileResponse,
  normalizeOwnStudentProfileUpdateResponse,
} from "@/utils/student-profile";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildStudentResumeRequest,
  normalizeStudentResumeResponse,
} from "@/utils/student-resume";

export const getOwnStudentProfile = async ({ activityLimit = 50 } = {}) =>
  normalizeOwnStudentProfileResponse(
    await handleGetRequest(buildOwnStudentProfileUrl(activityLimit)),
  );

export const getOwnStudentResume = async () => {
  const request = buildStudentResumeRequest();
  try {
    return await normalizeStudentResumeResponse(
      await handleGetResponse(request.url, request.config),
    );
  } catch {
    throw new Error("Your resume could not be downloaded");
  }
};

export const updateOwnStudentProfile = async (body) =>
  normalizeOwnStudentProfileUpdateResponse(
    await handlePatchRequest(API_ENDPOINTS.SCHOOL.STUDENT_PROFILE.ME, body),
  );
