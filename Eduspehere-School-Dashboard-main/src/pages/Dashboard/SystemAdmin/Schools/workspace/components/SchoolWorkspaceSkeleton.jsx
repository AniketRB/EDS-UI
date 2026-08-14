import { Skeleton } from "@/components/ui/skeleton";

const SchoolWorkspaceSkeleton = () => (
  <div className="space-y-5" aria-label="Loading school workspace" role="status">
    <div className="flex items-center gap-4">
      <Skeleton className="h-10 w-10" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-44" />
      </div>
    </div>
    <Skeleton className="h-11 w-full" />
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
    <span className="sr-only">Loading school workspace</span>
  </div>
);

export default SchoolWorkspaceSkeleton;
