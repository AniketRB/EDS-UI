/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { BookOpen, CalendarDays, GraduationCap, UsersRound } from "lucide-react";
import { formatAcademicDate } from "../utils/academicSetup.utils";

const EmptySummary = ({ children }) => (
  <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
    {children}
  </div>
);

export const AcademicYearSummary = ({ academicYears, renderActions }) => {
  if (!academicYears.length) {
    return <EmptySummary>No academic years have been configured yet.</EmptySummary>;
  }

  return (
    <div className="space-y-3">
      {academicYears.map((year) => (
        <div key={year.id} className="rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{year.name}</span>
            </div>
            <div className="flex gap-2">
              {year.isCurrent ? <Badge>Current</Badge> : null}
              {year.isLocked ? <Badge variant="secondary">Locked</Badge> : null}
              {renderActions?.(year)}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {formatAcademicDate(year.startsOn)} – {formatAcademicDate(year.endsOn)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(year.terms ?? []).length ? (
              year.terms.map((term) => (
                <Badge key={term.id} variant="outline">
                  {term.name}: {formatAcademicDate(term.startsOn)} – {formatAcademicDate(term.endsOn)}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No terms configured</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const CollectionSummary = ({ icon: Icon, label, items, getLabel, emptyLabel }) => (
  <div className="space-y-2 rounded-md border bg-muted/20 p-3">
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <p className="text-sm font-medium">
        {label} <span className="text-muted-foreground">({items.length})</span>
      </p>
    </div>
    {items.length ? (
      <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
        {items.map((item) => (
          <Badge key={item.id} variant="outline">
            {getLabel(item)}
          </Badge>
        ))}
      </div>
    ) : (
      <p className="text-xs text-muted-foreground">{emptyLabel}</p>
    )}
  </div>
);

export const MasterDataSummary = ({ setup }) => (
  <div className="grid gap-3 md:grid-cols-3">
    <CollectionSummary
      icon={GraduationCap}
      label="Grade levels"
      items={setup.gradeLevels ?? []}
      getLabel={(grade) => `${grade.name} · ${grade.gradeNumber}`}
      emptyLabel="No grade levels yet"
    />
    <CollectionSummary
      icon={UsersRound}
      label="Sections"
      items={setup.sections ?? []}
      getLabel={(section) => section.name}
      emptyLabel="No sections yet"
    />
    <CollectionSummary
      icon={BookOpen}
      label="Subjects"
      items={setup.subjects ?? []}
      getLabel={(subject) =>
        subject.code ? `${subject.name} · ${subject.code}` : subject.name
      }
      emptyLabel="No subjects yet"
    />
  </div>
);

export const ClassSectionsSummary = ({ classSections }) => {
  if (!classSections.length) {
    return <EmptySummary>No class sections have been created yet.</EmptySummary>;
  }

  return (
    <div className="grid max-h-[28rem] gap-3 overflow-y-auto md:grid-cols-2">
      {classSections.map((classSection) => (
        <div key={classSection.id} className="rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{classSection.displayName}</p>
            <Badge variant="secondary">{classSection.academicYear?.name}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {classSection.roomNo ? `Room ${classSection.roomNo}` : "Room not set"}
            {classSection.capacity ? ` · Capacity ${classSection.capacity}` : ""}
            {classSection._count?.enrollments !== undefined
              ? ` · ${classSection._count.enrollments} enrolled`
              : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(classSection.classSubjects ?? []).length ? (
              classSection.classSubjects.map((mapping) => (
                <Badge key={mapping.id} variant="outline">
                  {mapping.subject?.name}
                  {mapping.isCore ? " · Core" : ""}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No subjects assigned</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
