import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const HonourBoardSkeleton = () => (
  <div className="space-y-4" aria-label="Loading Honour Board">
    <Card>
      <CardHeader className="space-y-2">
        <Skeleton className="h-5 w-52" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-36 rounded-xl" />
        ))}
      </CardContent>
    </Card>
    <Skeleton className="h-72 rounded-xl" />
    <Skeleton className="h-80 rounded-xl" />
  </div>
);

export default HonourBoardSkeleton;
