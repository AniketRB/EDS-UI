/* eslint-disable react/prop-types */
import { useSelector } from "react-redux";
import { selectUser } from "@/store/slices/auth.slice";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Shield, ArrowLeft, Home } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { routes } from "@/utils/app.constants";
import { hasPermission } from "@/utils/app.utils";

const ProtectedLayout = ({ children, requiredPermission }) => {
  const user = useSelector(selectUser);
  const navigate = useNavigate();

  if (!hasPermission(user, requiredPermission)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="p-8 text-center">
            <div className="mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <Shield className="w-8 h-8 text-red-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Access Denied
              </h1>
              <p className="text-gray-600 mb-4">
                You don&apos;t have permission to access this page.
              </p>
              {requiredPermission && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
                  <p className="text-sm text-red-800">
                    <strong>Required Permission:</strong>
                  </p>
                  <code className="text-xs bg-red-100 px-2 py-1 rounded mt-1 inline-block">
                    {requiredPermission}
                  </code>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <Button
                onClick={() => navigate(-1)}
                variant="outline"
                className="w-full"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Go Back
              </Button>
              <Button
                onClick={() => navigate(routes.DASHBOARD.path)}
                className="w-full"
              >
                <Home className="w-4 h-4 mr-2" />
                Dashboard
              </Button>
            </div>

            <p className="text-xs text-gray-500 mt-6">
              Contact your administrator if you believe this is an error.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return children;
};

export default ProtectedLayout;
