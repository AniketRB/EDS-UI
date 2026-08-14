/* eslint-disable react/prop-types */
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useRotateStudentCredential } from "../hooks/useTenantUsers";

export default function RotateStudentCredentialDialog({ student, onClose, onRotated }) {
  const [reason, setReason] = useState("");
  const mutation = useRotateStudentCredential();
  const rotate = async (event) => {
    event.preventDefault();
    try {
      const response = await mutation.mutateAsync({ studentUserId: student.id, reason: reason.trim() });
      onRotated(response?.data?.credential ? [response.data.credential] : response?.credential ? [response.credential] : []);
      onClose();
    } catch {
      // The mutation state keeps the dialog open and shows the server message.
    }
  };
  return (
    <Dialog open={Boolean(student)} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Rotate {student?.fullName}’s password</DialogTitle><DialogDescription>This immediately revokes active sessions and email reset links. The permanent username remains unchanged.</DialogDescription></DialogHeader>
        <form onSubmit={rotate} className="space-y-4">
          <div><label htmlFor="rotation-reason" className="text-sm font-medium">Reason</label><Input id="rotation-reason" className="mt-1.5" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Student reported a forgotten password" minLength={5} maxLength={240} required /></div>
          {mutation.isError ? <Alert variant="destructive"><AlertDescription>{mutation.error?.message || "Credentials could not be rotated"}</AlertDescription></Alert> : null}
          <Button type="submit" className="w-full" disabled={mutation.isPending || reason.trim().length < 5}>{mutation.isPending ? "Rotating..." : "Rotate and show temporary password"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
