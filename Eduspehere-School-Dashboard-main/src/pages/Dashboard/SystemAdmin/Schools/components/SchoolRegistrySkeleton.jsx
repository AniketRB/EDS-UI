import { Skeleton } from "@/components/ui/skeleton";

const SchoolRegistrySkeleton = () => (
  <div className="space-y-3" aria-label="Loading schools" role="status">
    {[0, 1, 2, 3].map((item) => (
      <div key={item} className="grid grid-cols-4 gap-4 rounded-lg border p-4">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="ml-auto h-5 w-20" />
      </div>
    ))}
    <span className="sr-only">Loading school registry</span>
  </div>
);

export default SchoolRegistrySkeleton;
