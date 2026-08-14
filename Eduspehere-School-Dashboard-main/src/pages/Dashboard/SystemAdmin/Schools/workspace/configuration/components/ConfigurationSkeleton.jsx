import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const ConfigurationSkeleton = () => (
  <div className="space-y-5" aria-label="Loading school configuration" role="status">
    <div className="space-y-2">
      <Skeleton className="h-7 w-52" />
      <Skeleton className="h-4 w-full max-w-2xl" />
    </div>
    {[1, 2, 3, 4].map((item) => (
      <Card key={item}>
        <CardHeader>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    ))}
    <span className="sr-only">Loading school configuration</span>
  </div>
);

export default ConfigurationSkeleton;
