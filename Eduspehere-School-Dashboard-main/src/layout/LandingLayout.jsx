import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { ArrowRight, GraduationCap } from "lucide-react";
import { Link, Outlet } from "react-router-dom";

const LandingLayout = () => {
  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <nav className="fixed top-0 z-50 w-full border-b border-white/70 bg-white/85 backdrop-blur-xl">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to={routes.CORE.path}>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <span className="text-xl font-bold tracking-tight">EduSphere</span>
              </div>
            </Link>
            <Link to={routes.AUTH.LOGIN}>
              <Button size="sm" className="gap-1">
                Sign In
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <Outlet />
      <footer className="border-t bg-white">
        <div className="container mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="h-4 w-4" />
              </div>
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
