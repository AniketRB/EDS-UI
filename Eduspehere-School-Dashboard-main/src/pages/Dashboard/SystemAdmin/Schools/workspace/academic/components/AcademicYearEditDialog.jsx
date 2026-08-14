/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import { useState } from "react";
import AcademicYearForm from "../forms/AcademicYearForm";

const AcademicYearEditDialog = ({ academicYear, schoolId, tenantMode = false, disabled }) => {
  const [open, setOpen] = useState(false);
  const locked = academicYear.isLocked === true;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 rounded-full"
          disabled={disabled || locked}
          title={locked ? "Locked academic years cannot be edited" : `Edit ${academicYear.name}`}
        >
          <Pencil className="size-3.5" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit {academicYear.name}</DialogTitle>
          <DialogDescription>
            Update this unlocked year and its terms. Existing linked records remain protected.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 rounded-2xl bg-muted/30 p-4">
          <AcademicYearForm
            schoolId={schoolId}
            tenantMode={tenantMode}
            disabled={disabled || locked}
            academicYear={academicYear}
            onSuccess={() => setOpen(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AcademicYearEditDialog;
