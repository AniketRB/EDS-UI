/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle2, Clock3, X } from "lucide-react";
import { getCredentialDeliveryNotice } from "../utils/schoolUsers.utils";

const CredentialDeliveryNotice = ({ payload, onDismiss }) => {
  if (!payload) return null;
  const notice = getCredentialDeliveryNotice(payload);
  const Icon =
    notice.variant === "success"
      ? CheckCircle2
      : notice.variant === "destructive"
        ? AlertCircle
        : Clock3;

  return (
    <Alert
      variant={notice.variant === "destructive" ? "destructive" : "default"}
      className={
        notice.variant === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : notice.variant === "pending"
            ? "border-amber-200 bg-amber-50 text-amber-900"
            : ""
      }
    >
      <Icon className="h-4 w-4" />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription className="pr-8">{notice.message}</AlertDescription>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2 h-8 w-8"
        onClick={onDismiss}
        aria-label="Dismiss credential delivery notice"
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  );
};

export default CredentialDeliveryNotice;
