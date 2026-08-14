import { Skeleton } from "@/components/ui/skeleton";

const TenantDropSkeleton = () => (
  <div className="space-y-3" aria-label="Loading Drop submissions">
    {[0, 1, 2, 3].map((item) => (
      <div key={item} className="grid grid-cols-5 gap-4 rounded-lg border p-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-36" />
        <Skeleton className="ml-auto h-9 w-24" />
      </div>
    ))}
  </div>
);

export default TenantDropSkeleton;
