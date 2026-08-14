/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const isSafeTenantPath = (value) =>
  typeof value === "string" && value.startsWith("/dashboard/tenant/");

const TenantBackButton = ({ fallbackPath, children = "Back" }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const goBack = () => {
    if (location.key !== "default") {
      navigate(-1);
      return;
    }
    const returnTo = location.state?.returnTo;
    if (isSafeTenantPath(returnTo)) {
      navigate(returnTo, { replace: true });
      return;
    }
    navigate(fallbackPath, { replace: true });
  };

  return (
    <Button
      type="button"
      variant="ghost"
      className="-ml-3 gap-2"
      onClick={goBack}
    >
      <ArrowLeft className="h-4 w-4" /> {children}
    </Button>
  );
};

export default TenantBackButton;
