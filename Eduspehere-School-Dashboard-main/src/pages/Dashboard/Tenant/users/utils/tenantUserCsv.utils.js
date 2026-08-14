import { tenantInvitationFormSchema } from "../schemas/tenantUsers.schemas.js";
import { buildTenantInvitationPayload } from "./tenantUsers.utils.js";

const MAX_ROWS = 250;

const csvColumnsByKind = Object.freeze({
  TEACHER: Object.freeze(["full_name", "email", "employee_no", "title"]),
  STUDENT: Object.freeze([
    "full_name",
    "email",
    "admission_no",
    "roll_no",
    "guardian_name",
    "guardian_phone",
  ]),
});

const requiredColumns = Object.freeze(["full_name", "email"]);

const normalizeHeader = (value) =>
  String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const isBlankRow = (row) => row.every((value) => !String(value ?? "").trim());

const parseCsvMatrix = (text) => {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.length > 0) {
        throw new Error(
          "A quoted CSV value must begin at the start of its cell.",
        );
      }
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (!isBlankRow(row)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted value.");
  row.push(field.replace(/\r$/, ""));
  if (!isBlankRow(row)) rows.push(row);
  return rows;
};

const assertHeaders = (kind, rawHeaders) => {
  const allowed = csvColumnsByKind[kind];
  if (!allowed)
    throw new Error("Choose Teachers or Students before selecting a CSV.");
  const headers = rawHeaders.map(normalizeHeader);
  if (headers.some((header) => !header)) {
    throw new Error("Every CSV column must have a header.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV headers must not be repeated.");
  }
  const unknown = headers.filter((header) => !allowed.includes(header));
  if (unknown.length) {
    throw new Error(
      `Unsupported CSV ${unknown.length === 1 ? "column" : "columns"}: ${unknown.join(", ")}.`,
    );
  }
  const missing = requiredColumns.filter((header) => !headers.includes(header));
  if (missing.length) {
    throw new Error(
      `Missing required CSV ${missing.length === 1 ? "column" : "columns"}: ${missing.join(", ")}.`,
    );
  }
  return headers;
};

const optionalProfile = (entries) => {
  const profile = Object.fromEntries(
    entries.filter(([, value]) => value !== undefined && value !== ""),
  );
  return Object.keys(profile).length ? profile : undefined;
};

const toCandidate = (kind, record) => ({
  kind,
  fullName: record.full_name,
  email: record.email,
  ...(kind === "TEACHER"
    ? {
        profile: optionalProfile([
          ["employeeNo", record.employee_no],
          ["title", record.title],
        ]),
      }
    : {
        profile: optionalProfile([
          ["admissionNo", record.admission_no],
          ["rollNo", record.roll_no],
          ["guardianName", record.guardian_name],
          ["guardianPhone", record.guardian_phone],
        ]),
      }),
});

const toBulkRow = (row) => ({
  fullName: row.fullName,
  email: row.email,
  ...(row.profile ? { profile: row.profile } : {}),
});

export const getTenantCsvColumns = (kind) => csvColumnsByKind[kind] ?? [];

export const getTenantCsvTemplate = (kind) =>
  `${getTenantCsvColumns(kind).join(",")}\n`;

export const getTenantCsvTemplateHref = (kind) =>
  `data:text/csv;charset=utf-8,${encodeURIComponent(getTenantCsvTemplate(kind))}`;

export const parseTenantUsersCsv = (text, kind) => {
  if (typeof text !== "string" || !text.trim())
    throw new Error("The CSV file is empty.");
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2)
    throw new Error("Add at least one user row below the CSV header.");
  const headers = assertHeaders(kind, matrix[0]);
  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`A single import supports at most ${MAX_ROWS} users.`);
  }

  const users = dataRows.map((values, index) => {
    if (
      values.length > headers.length &&
      values.slice(headers.length).some((value) => value.trim())
    ) {
      throw new Error(`CSV row ${index + 2} has more values than headers.`);
    }
    const record = Object.fromEntries(
      headers.map((header, columnIndex) => [
        header,
        String(values[columnIndex] ?? "").trim(),
      ]),
    );
    const parsed = tenantInvitationFormSchema.safeParse(
      toCandidate(kind, record),
    );
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "The row is invalid.";
      throw new Error(`CSV row ${index + 2}: ${message}`);
    }
    return toBulkRow(buildTenantInvitationPayload(parsed.data).user);
  });

  return { kind, headers, users };
};

export const buildTenantBulkInvitationPayload = ({ kind, users }) => ({
  import: { kind, users },
});
