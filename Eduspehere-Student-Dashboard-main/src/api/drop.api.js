import { environmentVariables } from "@/utils/app.constants";
import {
  buildDropSubmissionTransport,
  normalizeDropCategoriesResponse,
  normalizeDropReceiptListResponse,
  normalizeDropReceiptResponse,
  normalizeDropSubmissionResponse,
} from "@/utils/drop";
import { API_ENDPOINTS } from "@/utils/api.constants";
import axiosInstance from "@/core/axios";
import axios from "axios";

const publicDropClient = axios.create({
  baseURL:
    environmentVariables.ENV === "development"
      ? environmentVariables.BASE_DEV_API_URL
      : environmentVariables.BASE_PROD_API_URL,
  withCredentials: false,
});

const responseData = async (request) => {
  try {
    return (await request).data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getDropCategories = async (schoolSlug) =>
  normalizeDropCategoriesResponse(
    await responseData(
      publicDropClient.get(API_ENDPOINTS.PUBLIC.DROP.CATEGORIES(schoolSlug)),
    ),
    schoolSlug,
  );

export const submitDrop = async ({ schoolSlug, body, deviceToken }) => {
  const transport = buildDropSubmissionTransport({
    schoolSlug,
    body,
    deviceToken,
  });
  return normalizeDropSubmissionResponse(
    await responseData(
      publicDropClient.post(transport.url, transport.body, {
        headers: transport.headers,
      }),
    ),
    schoolSlug,
  );
};

export const submitStudentDrop = async ({ schoolSlug, body }) =>
  normalizeDropSubmissionResponse(
    await responseData(
      axiosInstance.post(API_ENDPOINTS.STUDENT.DROP.SUBMISSIONS, body),
    ),
    schoolSlug,
  );

export const getDropReceipt = async (schoolSlug, submissionId) =>
  normalizeDropReceiptResponse(
    await responseData(
      publicDropClient.get(
        API_ENDPOINTS.PUBLIC.DROP.RECEIPT(schoolSlug, submissionId),
      ),
    ),
  );

export const getDropReceiptFeed = async (schoolSlug, page = 1) =>
  normalizeDropReceiptListResponse(
    await responseData(
      publicDropClient.get(API_ENDPOINTS.PUBLIC.DROP.RECEIPTS(schoolSlug), {
        params: { page, limit: 10 },
      }),
    ),
  );
