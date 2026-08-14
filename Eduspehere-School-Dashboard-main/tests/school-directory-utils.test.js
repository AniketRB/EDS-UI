import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDirectoryUrl,
  facultyDirectoryDefaults,
  getDirectoryInitials,
  normalizeDirectoryPagination,
  studentDirectoryDefaults,
} from "../src/pages/Dashboard/Tenant/people/utils/schoolDirectory.utils.js";

test("directory queries contain only bounded UI filters and no tenant scope", () => {
  const studentUrl = new URL(
    buildDirectoryUrl("/school/directory/students", {
      ...studentDirectoryDefaults,
      page: 2,
      search: " Ananya ",
      classSectionId: "cd811f89-9d23-4863-b753-62357cdff472",
      gender: "FEMALE",
      sortBy: "GROWTH",
      sortDirection: "desc",
    }),
    "https://school.example.test",
  );
  assert.equal(studentUrl.pathname, "/school/directory/students");
  assert.equal(studentUrl.searchParams.get("search"), "Ananya");
  assert.equal(studentUrl.searchParams.get("page"), "2");
  assert.equal(studentUrl.searchParams.get("gender"), "FEMALE");
  assert.equal(studentUrl.searchParams.get("schoolId"), null);
  assert.equal(studentUrl.searchParams.get("teacherUserId"), null);

  const facultyUrl = buildDirectoryUrl(
    "/school/directory/faculty",
    facultyDirectoryDefaults,
  );
  assert.match(facultyUrl, /status=ACTIVE/);
  assert.doesNotMatch(facultyUrl, /classSectionId=ALL/);
});

test("directory display helpers are defensive", () => {
  assert.equal(getDirectoryInitials("  Ananya Singh "), "AS");
  assert.equal(getDirectoryInitials(""), "?");
  assert.deepEqual(
    normalizeDirectoryPagination(
      {
        page: 2,
        limit: 20,
        total: 21,
        totalPages: 2,
        hasNext: false,
        hasPrevious: true,
      },
      studentDirectoryDefaults,
    ),
    {
      page: 2,
      limit: 20,
      total: 21,
      totalPages: 2,
      hasNext: false,
      hasPrevious: true,
    },
  );
});
