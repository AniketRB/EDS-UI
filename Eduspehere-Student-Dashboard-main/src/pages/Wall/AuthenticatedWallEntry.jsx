import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { EmptyState } from "@/components/layout/PageScaffold";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { handleGetRequest } from "@/api/common.api";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ExternalLink, Images } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

const AuthenticatedWallEntry = () => {
  const { context, capability } = useSchoolContext();
  const wall = capability("walls");
  const [page, setPage] = useState(1);
  const classWallQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.WALLS, "class", page],
    queryFn: async () => {
      const response = await handleGetRequest(
        `${API_ENDPOINTS.SCHOOL.CLASS_WALL}?page=${page}&limit=20`,
      );
      return response?.data ?? response;
    },
    enabled: wall.available,
    retry: false,
  });

  if (!wall.available) {
    return <FeatureUnavailable capabilityKey="walls" title="School Wall" />;
  }

  const items = classWallQuery.data?.items ?? [];
  const pagination = classWallQuery.data?.pagination ?? {
    page,
    totalPages: 1,
    hasPrevious: false,
    hasNext: false,
  };

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-200">
          {context.school.name}
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Class Wall</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">
          Thoughts, images, and celebrations shared with your current class.
        </p>
        {context.features?.["schoolWall.enabled"]?.enabled ? (
          <Button asChild variant="secondary" className="mt-5">
            <Link to={routes.PUBLIC_WALL.getPath(context.school.slug)}>
              View School Wall <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
      </section>

      {classWallQuery.isLoading ? (
        <div className="flex min-h-48 items-center justify-center gap-3">
          <LoadingSpinner /> Loading your Class Wall...
        </div>
      ) : null}
      {classWallQuery.isError ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-semibold">Class Wall could not be loaded</p>
            <Button className="mt-4" onClick={() => classWallQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {!classWallQuery.isLoading && !classWallQuery.isError && !items.length ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={Images}
              title="Your Class Wall is ready"
              description="Thoughts, images, and celebrations from your teachers will appear here."
            />
          </CardContent>
        </Card>
      ) : null}
      {items.length ? (
        <section
          className="grid gap-5 lg:grid-cols-2"
          aria-label="Class Wall posts"
        >
          {items.map((post) => (
            <Card key={post.id} className="overflow-hidden">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{post.title || "Class thought"}</CardTitle>
                    <CardDescription className="mt-1">
                      {post.author?.fullName || "School staff"} ·{" "}
                      {post.classSection?.displayName || "Your class"}
                    </CardDescription>
                  </div>
                  <Badge variant="secondary">Class Wall</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {post.body ? (
                  <p className="whitespace-pre-wrap text-sm leading-6">
                    {post.body}
                  </p>
                ) : null}
                {Array.isArray(post.media) && post.media.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {post.media.map((item) => (
                      <img
                        key={item.assetId || item.url}
                        src={item.url}
                        alt={item.alt || "Class Wall image"}
                        className="aspect-video w-full rounded-lg border bg-muted object-cover"
                      />
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}
      <nav className="flex items-center justify-between border-t pt-4">
        <Button
          variant="outline"
          disabled={!pagination.hasPrevious || classWallQuery.isFetching}
          onClick={() => setPage((value) => Math.max(1, value - 1))}
        >
          <ChevronLeft aria-hidden="true" /> Previous
        </Button>
        <span className="text-sm text-muted-foreground">
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <Button
          variant="outline"
          disabled={!pagination.hasNext || classWallQuery.isFetching}
          onClick={() => setPage((value) => value + 1)}
        >
          Next <ChevronRight aria-hidden="true" />
        </Button>
      </nav>
    </main>
  );
};

export default AuthenticatedWallEntry;
