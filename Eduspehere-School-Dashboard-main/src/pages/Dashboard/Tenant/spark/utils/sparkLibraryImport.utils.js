import readXlsxFile from "read-excel-file";

const COMMON_HEADERS = [
  "row_id",
  "prompt_text",
  "category",
  "grade_band",
  "notes",
];
const MCQ_HEADERS = [
  ...COMMON_HEADERS,
  "option_1",
  "option_2",
  "option_3",
  "option_4",
  "option_5",
  "option_6",
  "option_7",
  "option_8",
];
const MAX_ROWS = 500;

const normalize = (value) => String(value ?? "").trim();
const headerKey = (value) =>
  normalize(value)
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

export const getSparkImportTemplateUrl = (type) =>
  type === "MCQ"
    ? "/templates/spark-mcq-import-template.xlsx"
    : "/templates/spark-text-import-template.xlsx";

export const parseSparkLibraryFile = async (file, type) => {
  if (!file?.name?.toLowerCase().endsWith(".xlsx")) {
    throw new Error("Choose an Excel .xlsx file.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("The Excel file must be 5 MB or smaller.");
  }
  const matrix = await readXlsxFile(file);
  if (!Array.isArray(matrix) || matrix.length < 2) {
    throw new Error("Add at least one Spark below the header row.");
  }
  const headers = matrix[0].map(headerKey);
  const required = type === "MCQ" ? MCQ_HEADERS : COMMON_HEADERS;
  const missing = required.filter((header) => !headers.includes(header));
  if (missing.length) {
    throw new Error(`Missing columns: ${missing.join(", ")}.`);
  }
  const dataRows = matrix
    .slice(1)
    .filter((row) => row.some((cell) => normalize(cell)));
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`A single import supports at most ${MAX_ROWS} Sparks.`);
  }
  return dataRows.map((row, index) => {
    const record = Object.fromEntries(
      headers.map((header, column) => [header, normalize(row[column])]),
    );
    return {
      rowId: record.row_id || String(index + 1),
      promptText: record.prompt_text,
      category: record.category,
      gradeBand: record.grade_band,
      notes: record.notes,
      options:
        type === "MCQ"
          ? Array.from({ length: 8 }, (_, optionIndex) =>
              normalize(record[`option_${optionIndex + 1}`]),
            ).filter(Boolean)
          : [],
    };
  });
};
