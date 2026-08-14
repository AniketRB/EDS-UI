/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Loader2, Plus } from "lucide-react";

const AcademicSubmitButton = ({ disabled, isPending, label, pendingLabel }) => (
  <Button type="submit" size="sm" disabled={disabled || isPending} className="gap-2">
    {isPending ? (
      <Loader2 className="h-4 w-4 animate-spin" />
    ) : (
      <Plus className="h-4 w-4" />
    )}
    {isPending ? pendingLabel : label}
  </Button>
);

export default AcademicSubmitButton;
