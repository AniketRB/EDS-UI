import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const TenantContextSkeleton = () => (
  <div className="min-h-screen bg-muted/30 p-4 sm:p-6" role="status" aria-label="Loading school context">
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <Card key={item}>
            <CardHeader><Skeleton className="h-5 w-32" /></CardHeader>
            <CardContent><Skeleton className="h-28 w-full" /></CardContent>
          </Card>
        ))}
      </div>
    </div>
    <span className="sr-only">Loading canonical school context</span>
  </div>
);

export default TenantContextSkeleton;
