/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Printer, ShieldAlert } from "lucide-react";

export default function OneTimeCredentialsDialog({ credentials, schoolName, onClose }) {
  const open = Boolean(credentials?.length);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <div className="no-print">
          <DialogHeader>
            <DialogTitle>Print credentials now</DialogTitle>
            <DialogDescription>These temporary passwords are shown once and are not stored in readable form. Closing this dialog permanently removes them from view.</DialogDescription>
          </DialogHeader>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> Give each slip privately to the named student. Do not save the batch as an unprotected shared file.</div>
          <Button className="mt-4 w-full" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print individual slips</Button>
        </div>
        <div className="credential-print mt-4 grid max-h-[55vh] gap-4 overflow-y-auto sm:grid-cols-2">
          {(credentials || []).map((credential) => (
            <article key={credential.studentUserId} className="credential-slip break-inside-avoid rounded-xl border-2 border-dashed p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{schoolName} · EduSphere</p>
              <h2 className="mt-3 text-lg font-semibold">{credential.fullName}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-muted-foreground">Username</dt><dd className="font-mono text-base font-semibold">{credential.username}</dd></div>
                <div><dt className="text-muted-foreground">Temporary password</dt><dd className="break-all font-mono text-base font-semibold">{credential.temporaryPassword}</dd></div>
              </dl>
              <p className="mt-4 border-t pt-3 text-xs leading-5 text-muted-foreground">Sign in privately and create a new password immediately. Do not share this slip.</p>
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
