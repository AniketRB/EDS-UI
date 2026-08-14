import { getPublicSchoolWall } from "@/api/public-wall.api";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PublicWallPostCard from "@/pages/Wall/components/PublicWallPostCard";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import {
  PUBLIC_WALL_CONTENT_LABELS,
  PUBLIC_WALL_CONTENT_TYPES,
  isValidPublicWallSchoolSlug,
} from "@/utils/public-wall";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  GalleryVerticalEnd,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

const PAGE_SIZE = 12;
const DEFAULT_PRIMARY = "#1D4ED8";
const DEFAULT_SECONDARY = "#6D28D9";
const filterOptions = ["ALL", ...PUBLIC_WALL_CONTENT_TYPES];

const PublicSchoolWallPage = () => {
  const { schoolSlug = "" } = useParams();
  const validSchoolSlug = isValidPublicWallSchoolSlug(schoolSlug);
  const [page, setPage] = useState(1);
  const [contentType, setContentType] = useState("ALL");

  const wallQuery = useQuery({
    queryKey: [QUERY_KEYS.PUBLIC.WALL, schoolSlug, page, PAGE_SIZE, contentType],
    queryFn: ({ signal }) =>
      getPublicSchoolWall(
        { schoolSlug, page, limit: PAGE_SIZE, contentType },
        { signal },
      ),
    enabled: validSchoolSlug,
    retry: false,
  });

  if (!validSchoolSlug) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>School Wall route not found</CardTitle>
            <CardDescription>The school link is invalid.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to={routes.CORE.path}>Return to EduSphere</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (wallQuery.isLoading) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-slate-50 p-4"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-3 rounded-xl border bg-white p-5 shadow-sm">
          <LoadingSpinner /> Loading the public School Wall...
        </div>
      </main>
    );
  }

  if (wallQuery.isError && !wallQuery.data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="p-8 text-center sm:p-10">
            <CircleAlert className="mx-auto size-10 text-amber-600" aria-hidden="true" />
            <h1 className="mt-4 text-2xl font-semibold">School Wall unavailable</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground" role="alert">
              This school link is unavailable, or its public School Wall is not enabled.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button type="button" onClick={() => wallQuery.refetch()}>
                <RefreshCw aria-hidden="true" /> Retry
              </Button>
              <Button asChild variant="outline">
                <Link to={routes.CORE.path}>EduSphere home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { school, items, pagination } = wallQuery.data;
  const primaryColor = school.primaryColor || DEFAULT_PRIMARY;
  const secondaryColor = school.secondaryColor || DEFAULT_SECONDARY;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-11 rounded-xl border bg-white object-contain p-1"
              />
            ) : (
              <span
                className="flex size-11 items-center justify-center rounded-xl text-white"
                style={{
                  backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.38), rgba(15, 23, 42, 0.38)), linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                }}
              >
                <GraduationCap className="size-6" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{school.name}</p>
              <p className="text-xs text-muted-foreground">Public School Wall</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-emerald-700 sm:flex">
              <ShieldCheck className="size-4" aria-hidden="true" /> Read-only
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link to={routes.CORE.path}>EduSphere home</Link>
            </Button>
          </div>
        </div>
      </header>

      <section
        className="px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8"
        style={{
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.48), rgba(15, 23, 42, 0.48)), linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
        }}
      >
        <div className="mx-auto max-w-4xl text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-white/20 bg-white/15 shadow-sm backdrop-blur">
            <GalleryVerticalEnd className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-5 text-sm font-semibold uppercase tracking-[0.18em] text-white/80">
            {school.name}
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">School Wall</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-white/90">
            School-approved stories, achievements, reflections, and galleries published for the
            community. This public view is read-only.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
        <section aria-labelledby="wall-filter-title" className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 id="wall-filter-title" className="font-semibold">
                Browse published posts
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Filter by the type of school-approved content.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => wallQuery.refetch()}
              disabled={wallQuery.isFetching}
            >
              <RefreshCw aria-hidden="true" />
              {wallQuery.isFetching ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Wall content type">
            {filterOptions.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={contentType === option ? "default" : "outline"}
                aria-pressed={contentType === option}
                onClick={() => {
                  setContentType(option);
                  setPage(1);
                }}
              >
                {PUBLIC_WALL_CONTENT_LABELS[option]}
              </Button>
            ))}
          </div>
        </section>

        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <p className="text-sm font-medium">
            {pagination.total} published post{pagination.total === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-muted-foreground">
            Showing {PUBLIC_WALL_CONTENT_LABELS[contentType].toLowerCase()} · Page {pagination.page}
            {pagination.totalPages > 1 ? ` of ${pagination.totalPages}` : ""}
          </p>
        </div>

        {items.length ? (
          <section className="grid gap-6 lg:grid-cols-2" aria-label="Published School Wall posts">
            {items.map((post) => (
              <PublicWallPostCard key={post.id} post={post} />
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed bg-white p-10 text-center">
            <GalleryVerticalEnd className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold">No published posts in this view</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              {contentType === "ALL"
                ? "This school has not published any public Wall posts yet."
                : `No ${PUBLIC_WALL_CONTENT_LABELS[contentType].toLowerCase()} are currently published.`}
            </p>
            {contentType !== "ALL" ? (
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setContentType("ALL");
                  setPage(1);
                }}
              >
                View all posts
              </Button>
            ) : null}
          </section>
        )}

        {pagination.hasPrevious || pagination.hasNext ? (
          <nav
            className="flex items-center justify-between gap-3 rounded-xl border bg-white p-4"
            aria-label="School Wall pages"
          >
            <Button
              type="button"
              variant="outline"
              disabled={!pagination.hasPrevious || wallQuery.isFetching}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              <ArrowLeft aria-hidden="true" /> Previous
            </Button>
            <span className="text-xs font-medium text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={!pagination.hasNext || wallQuery.isFetching}
              onClick={() => setPage((value) => value + 1)}
            >
              Next <ArrowRight aria-hidden="true" />
            </Button>
          </nav>
        ) : null}
      </div>
    </main>
  );
};

export default PublicSchoolWallPage;
