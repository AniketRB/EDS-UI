/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { ArrowLeft, Home } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

const NotFoundPage = ({ homePath = routes.CORE.path }) => {
  const navigate = useNavigate();
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-xl space-y-6 rounded-2xl border bg-background p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">404</p>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">EduSphere page not found</h1>
          <p className="mt-3 text-muted-foreground">
            This address is not part of the current EduSphere staff application. It
            may have been retired or moved behind a different workspace.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button type="button" variant="outline" className="gap-2" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" /> Go back
          </Button>
          <Button asChild className="gap-2">
            <Link to={homePath}><Home className="h-4 w-4" /> EduSphere home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
};

export default NotFoundPage;
