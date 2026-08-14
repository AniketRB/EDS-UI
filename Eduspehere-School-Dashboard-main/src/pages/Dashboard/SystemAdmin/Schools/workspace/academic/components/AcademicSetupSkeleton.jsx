import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const AcademicSetupSkeleton = () => (
  <div className="space-y-5" aria-label="Loading academic setup" role="status">
    <div className="space-y-2">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-full max-w-xl" />
    </div>
    {[1, 2, 3, 4].map((item) => (
      <Card key={item}>
        <CardHeader>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </CardContent>
      </Card>
    ))}
    <span className="sr-only">Loading academic setup</span>
  </div>
);

export default AcademicSetupSkeleton;
