import assert from "node:assert/strict";
import test from "node:test";
import {
  STUDENT_RESUME_FALLBACK_FILE_NAME,
  buildStudentResumeRequest,
  isStudentResumeEligible,
  normalizeStudentResumeResponse,
  safeResumeFileName,
  triggerStudentResumeDownload,
} from "./student-resume.js";

const enrollmentFor = (gradeNumber) => ({
  classSection: { gradeLevel: { gradeNumber } },
});

const pdfBlob = () =>
  new Blob(["%PDF-1.7\nEduSphere resume"], { type: "application/pdf" });

test("shows resume eligibility only for strict current Class 10 or 12 enrollment", () => {
  assert.equal(isStudentResumeEligible(enrollmentFor(10)), true);
  assert.equal(isStudentResumeEligible(enrollmentFor(12)), true);
  assert.equal(isStudentResumeEligible(enrollmentFor(9)), false);
  assert.equal(isStudentResumeEligible(enrollmentFor("10")), false);
  assert.equal(isStudentResumeEligible(null), false);
  assert.equal(
    isStudentResumeEligible({ classSection: { gradeLevel: {} } }),
    false,
  );
});

test("builds only the authenticated PDF blob request", () => {
  assert.deepEqual(buildStudentResumeRequest(), {
    url: "/school/student-profile/me/resume",
    config: {
      responseType: "blob",
      headers: { Accept: "application/pdf" },
    },
  });
});

test("derives bounded PDF filenames from standard and encoded attachment headers", () => {
  assert.equal(
    safeResumeFileName('attachment; filename="asha-student-resume.pdf"'),
    "asha-student-resume.pdf",
  );
  assert.equal(
    safeResumeFileName("attachment; filename*=UTF-8''Asha%20Student%20Resume.pdf"),
    "Asha Student Resume.pdf",
  );
  assert.equal(
    safeResumeFileName('attachment; filename="../../unsafe.exe"'),
    "unsafe.pdf",
  );
  assert.equal(safeResumeFileName(null), STUDENT_RESUME_FALLBACK_FILE_NAME);
  assert.equal(
    safeResumeFileName('attachment; filename="💥.pdf"'),
    STUDENT_RESUME_FALLBACK_FILE_NAME,
  );
});

test("accepts only a real PDF attachment and uses a safe response filename", async () => {
  const result = await normalizeStudentResumeResponse({
    data: pdfBlob(),
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="class-10-resume.pdf"',
    },
  });
  assert.equal(result.fileName, "class-10-resume.pdf");
  assert.equal(result.blob.size, pdfBlob().size);

  const fallback = await normalizeStudentResumeResponse({
    data: pdfBlob(),
    headers: { get: (name) => (name === "content-type" ? "application/pdf" : null) },
  });
  assert.equal(fallback.fileName, STUDENT_RESUME_FALLBACK_FILE_NAME);
});

test("rejects non-PDF, inline, malformed, and non-blob resume responses", async () => {
  await assert.rejects(() =>
    normalizeStudentResumeResponse({
      data: pdfBlob(),
      headers: { "content-type": "text/html" },
    }),
  );
  await assert.rejects(() =>
    normalizeStudentResumeResponse({
      data: pdfBlob(),
      headers: {
        "content-type": "application/pdf",
        "content-disposition": "inline",
      },
    }),
  );
  await assert.rejects(() =>
    normalizeStudentResumeResponse({
      data: new Blob(["<html>not a PDF</html>"], { type: "application/pdf" }),
      headers: { "content-type": "application/pdf" },
    }),
  );
  await assert.rejects(() =>
    normalizeStudentResumeResponse({
      data: "%PDF-1.7",
      headers: { "content-type": "application/pdf" },
    }),
  );
});

test("downloads through a temporary object URL and always schedules revocation", () => {
  const events = [];
  let scheduled;
  const anchor = {
    href: "",
    download: "",
    rel: "",
    hidden: false,
    click: () => events.push("click"),
    remove: () => events.push("remove"),
  };
  const urlApi = {
    createObjectURL: (blob) => {
      assert.equal(blob instanceof Blob, true);
      events.push("create");
      return "blob:resume";
    },
    revokeObjectURL: (value) => events.push(`revoke:${value}`),
  };
  const documentRef = {
    createElement: (name) => {
      assert.equal(name, "a");
      return anchor;
    },
    body: { appendChild: () => events.push("append") },
  };

  triggerStudentResumeDownload(
    { blob: pdfBlob(), fileName: "student.pdf" },
    {
      urlApi,
      documentRef,
      schedule: (callback) => {
        scheduled = callback;
      },
    },
  );
  assert.equal(anchor.href, "blob:resume");
  assert.equal(anchor.download, "student.pdf");
  assert.deepEqual(events, ["create", "append", "click", "remove"]);
  scheduled();
  assert.deepEqual(events, [
    "create",
    "append",
    "click",
    "remove",
    "revoke:blob:resume",
  ]);
});

test("still removes the link and revokes its object URL when clicking fails", () => {
  const events = [];
  let scheduled;
  const urlApi = {
    createObjectURL: () => "blob:failed-resume",
    revokeObjectURL: (value) => events.push(`revoke:${value}`),
  };
  const anchor = {
    click: () => {
      throw new Error("blocked");
    },
    remove: () => events.push("remove"),
  };
  assert.throws(() =>
    triggerStudentResumeDownload(
      { blob: pdfBlob(), fileName: "student.pdf" },
      {
        urlApi,
        documentRef: {
          createElement: () => anchor,
          body: { appendChild: () => events.push("append") },
        },
        schedule: (callback) => {
          scheduled = callback;
        },
      },
    ),
  );
  assert.deepEqual(events, ["append", "remove"]);
  scheduled();
  assert.deepEqual(events, ["append", "remove", "revoke:blob:failed-resume"]);
});

test("revokes the object URL when link creation or cleanup scheduling fails", () => {
  const events = [];
  let scheduled;
  const urlApi = {
    createObjectURL: () => "blob:cleanup-resume",
    revokeObjectURL: (value) => events.push(`revoke:${value}`),
  };
  assert.throws(() =>
    triggerStudentResumeDownload(
      { blob: pdfBlob(), fileName: "student.pdf" },
      {
        urlApi,
        documentRef: {
          createElement: () => {
            throw new Error("no link");
          },
          body: {},
        },
        schedule: (callback) => {
          scheduled = callback;
        },
      },
    ),
  );
  scheduled();
  assert.deepEqual(events, ["revoke:blob:cleanup-resume"]);

  events.length = 0;
  triggerStudentResumeDownload(
    { blob: pdfBlob(), fileName: "student.pdf" },
    {
      urlApi,
      documentRef: {
        createElement: () => ({ click: () => undefined, remove: () => undefined }),
        body: { appendChild: () => undefined },
      },
      schedule: () => {
        throw new Error("scheduler unavailable");
      },
    },
  );
  assert.deepEqual(events, ["revoke:blob:cleanup-resume"]);
});
