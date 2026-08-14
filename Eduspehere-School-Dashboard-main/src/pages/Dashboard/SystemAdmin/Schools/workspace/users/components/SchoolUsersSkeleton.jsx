import { Skeleton } from "@/components/ui/skeleton";

const SchoolUsersSkeleton = () => (
  <div className="space-y-3" aria-label="Loading school users" role="status">
    {[0, 1, 2, 3].map((item) => (
      <div key={item} className="grid grid-cols-4 gap-4 rounded-lg border p-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-52" />
        </div>
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-32" />
      </div>
    ))}
    <span className="sr-only">Loading school users</span>
  </div>
);

export default SchoolUsersSkeleton;
