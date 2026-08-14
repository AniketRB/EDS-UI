import { Skeleton } from "@/components/ui/skeleton";

const TenantNotificationsSkeleton = () => (
  <div className="space-y-3" aria-label="Loading notifications">
    {[0, 1, 2].map((item) => (
      <div key={item} className="space-y-3 rounded-lg border p-4">
        <div className="flex justify-between gap-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-9 w-40" />
      </div>
    ))}
  </div>
);

export default TenantNotificationsSkeleton;
