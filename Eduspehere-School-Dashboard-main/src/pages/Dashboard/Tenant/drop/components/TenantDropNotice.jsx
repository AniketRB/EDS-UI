/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckCircle2, X } from "lucide-react";

const TenantDropNotice = ({ notice, onDismiss }) => {
  if (!notice) return null;
  return (
    <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
      <CheckCircle2 className="h-4 w-4" />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription className="pr-8">{notice.message}</AlertDescription>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2 h-8 w-8"
        onClick={onDismiss}
        aria-label="Dismiss Drop update notice"
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  );
};

export default TenantDropNotice;
