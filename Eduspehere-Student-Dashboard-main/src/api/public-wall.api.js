import { environmentVariables } from "@/utils/app.constants";
import {
  buildPublicWallTransport,
  normalizePublicWallResponse,
} from "@/utils/public-wall";
import axios from "axios";

const publicWallClient = axios.create({
  baseURL:
    environmentVariables.ENV === "development"
      ? environmentVariables.BASE_DEV_API_URL
      : environmentVariables.BASE_PROD_API_URL,
  withCredentials: false,
});

export const getPublicSchoolWall = async (request, { signal } = {}) => {
  const transport = buildPublicWallTransport(request);
  try {
    const response = await publicWallClient.get(transport.url, {
      params: transport.params,
      signal,
    });
    return normalizePublicWallResponse(response.data, request);
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    throw new Error("School Wall is unavailable");
  }
};
