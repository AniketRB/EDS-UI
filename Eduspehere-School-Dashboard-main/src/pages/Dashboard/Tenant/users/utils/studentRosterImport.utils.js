import readXlsxFile from "read-excel-file";
import writeXlsxFile from "write-excel-file/browser";

const HEADERS = ["student_name", "admission_number", "roll_number", "class_section_id"];
const MAX_ROWS = 500;

const normalize = (value) => String(value ?? "").trim();

export const getEligibleRosterClassSections = (setup = {}) =>
  (Array.isArray(setup.classSections) ? setup.classSections : []).filter(
    (item) =>
      item?.isActive === true &&
      item.academicYear?.isCurrent === true &&
      item.academicYear?.isLocked !== true,
  );

export const getRosterClassAvailabilityMessage = (setup = {}) => {
  const sections = Array.isArray(setup.classSections) ? setup.classSections : [];
  if (!sections.length) return "Create at least one class section before adding students.";
  if (!sections.some((item) => item.academicYear?.isCurrent === true)) {
    return "Mark an academic year as current so its classes can receive students.";
  }
  if (sections.some((item) => item.academicYear?.isCurrent && item.academicYear?.isLocked)) {
    return "The current academic year is locked. Unlock it before adding students.";
  }
  return "Activate a class section in the current academic year before adding students.";
};

const csvMatrix = (text) => {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else value += character;
    } else if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(value);
      value = "";
    } else if (character === "\n") {
      row.push(value.replace(/\r$/, ""));
      if (row.some((cell) => normalize(cell))) rows.push(row);
      row = [];
      value = "";
    } else value += character;
  }
  if (quoted) throw new Error("The CSV contains an unclosed quoted value");
  row.push(value.replace(/\r$/, ""));
  if (row.some((cell) => normalize(cell))) rows.push(row);
  return rows;
};

const parseMatrix = (matrix) => {
  if (!Array.isArray(matrix) || matrix.length < 2) throw new Error("Add at least one student below the header row");
  const headers = matrix[0].map((value) => normalize(value).toLowerCase().replace(/[\s-]+/g, "_"));
  const missing = HEADERS.filter((header) => !headers.includes(header));
  if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}`);
  const rows = matrix.slice(1).filter((row) => row.some((cell) => normalize(cell)));
  if (rows.length > MAX_ROWS) throw new Error(`A single import supports at most ${MAX_ROWS} students`);
  const students = rows.map((row, index) => {
    const record = Object.fromEntries(headers.map((header, column) => [header, normalize(row[column])]));
    if (record.student_name.length < 2) throw new Error(`Row ${index + 2}: student name is required`);
    if (!record.class_section_id) throw new Error(`Row ${index + 2}: class section is required`);
    return {
      fullName: record.student_name.replace(/\s+/g, " "),
      ...(record.admission_number ? { admissionNo: record.admission_number } : {}),
      ...(record.roll_number ? { rollNo: record.roll_number } : {}),
      classSectionId: record.class_section_id,
    };
  });
  const admissionNumbers = students.map((student) => student.admissionNo).filter(Boolean);
  if (new Set(admissionNumbers).size !== admissionNumbers.length) throw new Error("Admission numbers must not repeat in the file");
  return students;
};

export const parseStudentRosterFile = async (file) => {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) return parseMatrix(await readXlsxFile(file));
  if (name.endsWith(".csv")) return parseMatrix(csvMatrix(await file.text()));
  throw new Error("Choose an .xlsx or .csv file");
};

export const parseStudentRosterCsvText = (text) => parseMatrix(csvMatrix(text));

export const downloadStudentRosterTemplate = async ({ classSection, count }) => {
  const headerStyle = { fontWeight: "bold", backgroundColor: "F3E8FF" };
  const rows = [
    HEADERS.map((value) => ({ value, type: String, ...headerStyle })),
    ...Array.from({ length: count }, () => [
      { value: "", type: String },
      { value: "", type: String },
      { value: "", type: String },
      { value: classSection.id, type: String },
    ]),
  ];
  await writeXlsxFile(rows, {
    fileName: `${classSection.displayName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-student-roster.xlsx`,
    columns: [{ width: 28 }, { width: 20 }, { width: 16 }, { width: 40 }],
  });
};
