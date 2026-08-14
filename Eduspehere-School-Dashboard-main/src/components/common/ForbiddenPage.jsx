import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { routes } from "@/utils/app.constants";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

const ForbiddenPage = () => (
  <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
    <Card className="w-full max-w-lg">
      <CardContent className="space-y-6 p-8 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border bg-primary/5">
          <div className="relative">
            <Lock className="h-9 w-9 text-primary" />
            <ShieldAlert className="absolute -right-2 -top-2 h-5 w-5 text-destructive" />
          </div>
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-primary">403</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Access forbidden</h1>
          <p className="mt-3 text-muted-foreground">
            Your current EduSphere permissions do not allow this operation. Sign in
            again if your role or access was recently changed.
          </p>
        </div>
        <Button asChild size="lg" className="gap-2">
          <Link to={routes.AUTH.LOGIN}><LogIn className="h-4 w-4" /> Return to sign in</Link>
        </Button>
      </CardContent>
    </Card>
  </main>
);

export default ForbiddenPage;
