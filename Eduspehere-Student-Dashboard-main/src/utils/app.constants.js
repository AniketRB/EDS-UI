export { routes, getMainNavigation } from "./nav.constant";

export const environmentVariables = {
  BASE_DEV_API_URL:
    import.meta.env.VITE_BASE_DEV_API_URL || "http://localhost:5000/api/v1",
  BASE_PROD_API_URL:
    import.meta.env.VITE_BASE_PROD_API_URL || "https://api.example.com/api/v1",
  ENV: import.meta.env.VITE_ENV || "development",
  SCHOOL_APP_URL: import.meta.env.VITE_SCHOOL_APP_URL || "",
};
