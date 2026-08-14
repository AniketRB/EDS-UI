import { Skeleton } from "@/components/ui/skeleton";

const TenantAuditSkeleton = () => (
  <div className="space-y-3" aria-label="Loading audit activity">
    {[0, 1, 2, 3].map((item) => (
      <div key={item} className="grid grid-cols-5 gap-4 rounded-lg border p-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-20" />
      </div>
    ))}
  </div>
);

export default TenantAuditSkeleton;
