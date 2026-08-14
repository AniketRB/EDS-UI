import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { routes } from "@/utils/nav.constant";
import { Info, Lock, LogIn, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

const ForbiddenPage = () => (
  <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background p-4">
    <Card className="relative z-10 w-full max-w-lg text-center shadow-sm">
      <CardContent className="p-7 sm:p-9">
        <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-2xl border border-primary/10 bg-primary/5">
          <div className="relative">
            <Lock className="size-9 text-primary" aria-hidden="true" />
            <ShieldAlert
              className="absolute -right-2 -top-2 size-5 text-destructive"
              aria-hidden="true"
            />
          </div>
        </div>
        <p className="text-sm font-bold uppercase tracking-widest text-primary">
          Error 403
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">
          Access forbidden
        </h1>
        <p className="mx-auto mt-4 max-w-md leading-6 text-muted-foreground">
          This account is not authorized to view the requested resource. Sign in
          again to establish a verified student session.
        </p>
        <div className="mt-6 flex items-start gap-3 rounded-xl border bg-muted/50 p-4 text-left">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm leading-6 text-muted-foreground">
            The session may have expired, or the school may no longer grant the
            required permission.
          </p>
        </div>
        <Button asChild size="lg" className="mt-7">
          <Link to={routes.AUTH.LOGIN}>
            <LogIn aria-hidden="true" />
            Sign in again
          </Link>
        </Button>
      </CardContent>
    </Card>
  </main>
);

export default ForbiddenPage;
