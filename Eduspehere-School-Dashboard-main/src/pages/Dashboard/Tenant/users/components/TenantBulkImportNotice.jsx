/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

const TenantBulkImportNotice = ({ payload, onDismiss }) => {
  if (!payload?.summary) return null;
  const { requested, created, queued, failed, pending } = payload.summary;
  const isRosterImport = queued === undefined;
  const deliveryWarning = failed > 0 || pending > 0;
  return (
    <Alert
      variant="default"
      className={
        deliveryWarning
          ? "border-amber-200 bg-amber-50"
          : "border-emerald-200 bg-emerald-50"
      }
    >
      {deliveryWarning ? (
        <AlertTriangle className="h-4 w-4" />
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      )}
      <AlertTitle>
        {isRosterImport
          ? `${created} students added to the roster`
          : payload.idempotentReplay
          ? "These users were already imported"
          : `${created} users imported`}
      </AlertTitle>
      <AlertDescription className="pr-10">
        {isRosterImport ? (
          <>{requested} student records checked. Sign-in details have not been created yet.</>
        ) : (
          <>{requested} users checked · {queued} sign-in emails ready to send
          {failed ? ` · ${failed} emails need another try` : ""}
          {pending ? ` · ${pending} emails waiting to send` : ""}. Passwords were kept private.</>
        )}
      </AlertDescription>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2"
        onClick={onDismiss}
        aria-label="Dismiss import result"
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  );
};

export default TenantBulkImportNotice;
