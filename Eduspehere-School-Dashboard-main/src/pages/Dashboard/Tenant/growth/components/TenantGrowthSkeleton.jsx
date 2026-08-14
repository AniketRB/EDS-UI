import { Skeleton } from "@/components/ui/skeleton";

const TenantGrowthSkeleton = () => (
  <div
    className="space-y-5"
    role="status"
    aria-label="Loading Growth analytics"
  >
    <div className="space-y-2">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-full max-w-2xl" />
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((item) => (
        <Skeleton key={item} className="h-28 rounded-xl" />
      ))}
    </div>
    <Skeleton className="h-96 rounded-xl" />
    <span className="sr-only">Loading mapped Growth information</span>
  </div>
);

export default TenantGrowthSkeleton;
