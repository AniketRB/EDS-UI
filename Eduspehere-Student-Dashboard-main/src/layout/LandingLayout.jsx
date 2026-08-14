import { Button } from "@/components/ui/button";
import { useViewingAs } from "@/hooks/useViewingAs";
import { routes } from "@/utils/app.constants";
import { ArrowRight, GraduationCap } from "lucide-react";
import { Link, Navigate, Outlet } from "react-router-dom";

const LandingLayout = () => {
  const viewingAs = useViewingAs();

  if (viewingAs.status !== "inactive") {
    return (
      <Navigate to={routes.DASHBOARD.routes.home.path} replace />
    );
  }

  return (
    <main className="student-canvas min-h-screen z-10 relative">
      <nav className="fixed top-0 w-full z-50 border-b border-[#dfd3c7] bg-[#fffaf4]/90 backdrop-blur-sm">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 h-16">
            <Link to={routes.CORE.path}>
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-[#f8d9d6] text-[#ad3a55]">
                  <GraduationCap className="size-5" aria-hidden="true" />
                </span>
                <span className="text-xl font-bold">EduSphere</span>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Link to={routes.AUTH.LOGIN}>
                <Button size="sm" className="gap-1">
                  Student sign in
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <Outlet />
      <footer className="mt-12 border-t border-[#dfd3c7] bg-[#fffaf4]">
        <div className="container mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="size-6 text-primary" aria-hidden="true" />
              <span className="font-semibold text-lg">EduSphere</span>
            </div>

            <div className="flex gap-6 text-sm text-muted-foreground">
              <Link
                to={routes.CORE.path}
                className="hover:text-foreground transition-colors"
              >
                Home
              </Link>
              <Link
                to={routes.AUTH.LOGIN}
                className="hover:text-foreground transition-colors"
              >
                Sign In
              </Link>
            </div>

            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} EduSphere. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
};

export default LandingLayout;
