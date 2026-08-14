/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { AlertCircle, Globe2, Loader2, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useToggleTenantWallPublicFeed } from "../hooks/useTenantWall";
import {
  buildTenantWallPublicTogglePayload,
  getTenantWallErrorMessage,
  getTenantWallPublicPath,
} from "../utils/tenantWall.utils";

const TenantWallPublicControls = ({ tenantContext, onNotice }) => {
  const mutation = useToggleTenantWallPublicFeed();
  const [pendingEnabled, setPendingEnabled] = useState(null);
  const enabled = tenantContext.school.publicWallEnabled === true;
  const canToggle = tenantContext.permissions.includes(
    PERMISSIONS.MANAGE_TENANT_SCHOOL_PROFILE,
  );
  const publicPath = getTenantWallPublicPath(tenantContext.school.slug);

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync(
        buildTenantWallPublicTogglePayload(pendingEnabled),
      );
      onNotice({
        title: result.publicWallEnabled
          ? "Public School Wall feed enabled"
          : "Public School Wall feed disabled",
        message: result.publicWallEnabled
          ? "The canonical public endpoint can return consent-backed published posts."
          : "The canonical public endpoint is unavailable while this school-level toggle is off.",
      });
      setPendingEnabled(null);
    } catch {
      // Keep the explicit school-profile toggle confirmation open for retry.
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Public feed policy</CardTitle>
            <CardDescription>
              This controls the backend feed only. Public and student interfaces
              are outside this staff workspace.
            </CardDescription>
          </div>
          <Badge variant={enabled ? "default" : "outline"}>
            {enabled ? "Feed enabled" : "Feed disabled"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
          <div>
            <p className="font-medium">Enable the public School Wall feed</p>
            <p className="text-sm text-muted-foreground">
              Updates `school.publicWallEnabled` through the canonical profile
              endpoint.
            </p>
          </div>
          <Switch
            checked={enabled}
            disabled={!canToggle || mutation.isPending}
            onCheckedChange={(value) => setPendingEnabled(value)}
            aria-label="Enable public School Wall feed"
          />
        </div>
        <div className="rounded-lg bg-muted/30 p-4 text-sm">
          <p className="font-medium">Canonical feed path</p>
          <code className="mt-1 block break-all text-xs text-muted-foreground">
            {publicPath}
          </code>
        </div>
        {!canToggle ? (
          <Alert>
            <LockKeyhole className="h-4 w-4" />
            <AlertTitle>You cannot change public access</AlertTitle>
            <AlertDescription>
              You can continue managing Wall posts. Ask a school administrator
              if public access needs to be changed.
            </AlertDescription>
          </Alert>
        ) : null}

        <Dialog
          open={pendingEnabled !== null}
          onOpenChange={(open) => {
            if (mutation.isPending) return;
            if (!open) {
              setPendingEnabled(null);
              mutation.reset();
            }
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {pendingEnabled
                  ? "Enable the public feed?"
                  : "Disable the public feed?"}
              </DialogTitle>
              <DialogDescription>
                {pendingEnabled
                  ? "Only published, unexpired posts with active consent can be returned."
                  : "Published records remain in the staff ledger, but the public endpoint becomes unavailable."}
              </DialogDescription>
            </DialogHeader>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Public feed policy was not updated</AlertTitle>
                <AlertDescription>
                  {getTenantWallErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => {
                  setPendingEnabled(null);
                  mutation.reset();
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={mutation.isPending}
                onClick={confirm}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe2 className="h-4 w-4" />
                )}
                {mutation.isPending ? "Updating..." : "Confirm policy change"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default TenantWallPublicControls;
