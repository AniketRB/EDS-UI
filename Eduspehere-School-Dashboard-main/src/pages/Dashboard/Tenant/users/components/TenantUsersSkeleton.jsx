import { Skeleton } from "@/components/ui/skeleton";

const TenantUsersSkeleton = () => (
  <div className="space-y-3" role="status" aria-label="Loading school users">
    {[1, 2, 3, 4, 5].map((row) => (
      <div key={row} className="grid grid-cols-4 gap-4 rounded-lg border p-4">
        <Skeleton className="col-span-2 h-10 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    ))}
    <span className="sr-only">Loading school users</span>
  </div>
);

export default TenantUsersSkeleton;
