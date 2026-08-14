import { API_ENDPOINTS } from "./api.constants.js";

const PDF_CONTENT_TYPE_PATTERN = /^application\/pdf(?:\s*;|$)/i;
const PDF_MAGIC = "%PDF-";
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const FALLBACK_FILE_NAME = "edusphere-student-resume.pdf";

const headerValue = (headers, name) => {
  if (!headers) return null;
  if (typeof headers.get === "function") {
    const value = headers.get(name);
    return typeof value === "string" ? value : null;
  }
  const expected = name.toLowerCase();
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === expected);
  return typeof entry?.[1] === "string" ? entry[1] : null;
};

const decodeFileName = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const stripControlCharacters = (value) =>
  [...value]
    .filter((character) => {
      const code = character.codePointAt(0);
      return code > 31 && code !== 127;
    })
    .join("");

const contentDispositionFileName = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;
  const encoded = value.match(/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i)?.[1];
  if (encoded) {
    return decodeFileName(encoded.trim().replace(/^"|"$/g, ""));
  }
  const plain = value.match(/filename\s*=\s*(?:"([^"]*)"|([^;]*))/i);
  return plain ? (plain[1] ?? plain[2] ?? "").trim() : null;
};

export const safeResumeFileName = (
  contentDisposition,
  fallback = FALLBACK_FILE_NAME,
) => {
  const supplied = contentDispositionFileName(contentDisposition);
  const candidate = stripControlCharacters(
    (supplied || fallback || FALLBACK_FILE_NAME).normalize("NFKC"),
  )
    .split(/[\\/]/)
    .pop()
    .replace(/[^a-zA-Z0-9._() -]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .replace(/^\.+|\.+$/g, "")
    .trim();
  const withoutPdf = candidate.replace(/\.pdf(?:\..*)?$/i, "");
  const stem = withoutPdf
    .replace(/\.[a-zA-Z0-9]{1,8}$/i, "")
    .replace(/[ .-]+$/g, "")
    .slice(0, 100);
  return `${stem || "edusphere-student-resume"}.pdf`;
};

export const isStudentResumeEligible = (enrollment) => {
  const gradeNumber = enrollment?.classSection?.gradeLevel?.gradeNumber;
  return Number.isInteger(gradeNumber) && [10, 12].includes(gradeNumber);
};

export const buildStudentResumeRequest = () => ({
  url: API_ENDPOINTS.SCHOOL.STUDENT_PROFILE.RESUME,
  config: {
    responseType: "blob",
    headers: { Accept: "application/pdf" },
  },
});

export const normalizeStudentResumeResponse = async (response) => {
  const contentType = headerValue(response?.headers, "content-type");
  const contentDisposition = headerValue(response?.headers, "content-disposition");
  if (
    !PDF_CONTENT_TYPE_PATTERN.test(contentType || "") ||
    (contentDisposition && !/^attachment(?:\s*;|$)/i.test(contentDisposition)) ||
    !(response?.data instanceof Blob) ||
    response.data.size < PDF_MAGIC.length ||
    response.data.size > MAX_PDF_BYTES
  ) {
    throw new Error("Student resume response is invalid");
  }
  const magic = await response.data.slice(0, PDF_MAGIC.length).text();
  if (magic !== PDF_MAGIC) throw new Error("Student resume response is not a PDF");
  return {
    blob: response.data,
    fileName: safeResumeFileName(contentDisposition),
  };
};

export const triggerStudentResumeDownload = (
  { blob, fileName },
  {
    urlApi = globalThis.URL,
    documentRef = globalThis.document,
    schedule = (callback) => globalThis.setTimeout(callback, 0),
  } = {},
) => {
  if (
    !(blob instanceof Blob) ||
    !fileName ||
    typeof urlApi?.createObjectURL !== "function" ||
    typeof urlApi?.revokeObjectURL !== "function" ||
    typeof documentRef?.createElement !== "function" ||
    !documentRef.body ||
    typeof schedule !== "function"
  ) {
    throw new Error("Resume download is unavailable in this browser");
  }
  const objectUrl = urlApi.createObjectURL(blob);
  let anchor = null;
  let revoked = false;
  const revoke = () => {
    if (revoked) return;
    revoked = true;
    urlApi.revokeObjectURL(objectUrl);
  };
  try {
    anchor = documentRef.createElement("a");
    anchor.href = objectUrl;
    anchor.download = safeResumeFileName(null, fileName);
    anchor.rel = "noopener";
    anchor.hidden = true;
    documentRef.body.appendChild(anchor);
    anchor.click();
  } finally {
    try {
      anchor?.remove();
    } finally {
      try {
        schedule(revoke);
      } catch {
        revoke();
      }
    }
  }
};

export { FALLBACK_FILE_NAME as STUDENT_RESUME_FALLBACK_FILE_NAME };
