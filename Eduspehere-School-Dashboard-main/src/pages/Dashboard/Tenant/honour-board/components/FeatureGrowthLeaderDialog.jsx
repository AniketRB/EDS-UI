/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { useFeatureTenantGrowthLeader } from "../hooks/useTenantHonourBoard";
import {
  buildTenantGrowthLeaderFeaturePayload,
  formatHonourBoardScore,
  getGrowthLeaderFeatureNotice,
  getTenantHonourBoardErrorMessage,
} from "../utils/tenantHonourBoard.utils";

const FeatureGrowthLeaderDialog = ({
  leader,
  cycle,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useFeatureTenantGrowthLeader();
  const resetMutation = mutation.reset;

  useEffect(() => {
    resetMutation();
  }, [leader?.studentId, resetMutation]);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      mutation.reset();
      onOpenChange(false);
    }
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync({
        studentId: leader.studentId,
        payload: buildTenantGrowthLeaderFeaturePayload(cycle.id),
      });
      onCompleted(getGrowthLeaderFeatureNotice(result));
      changeOpen(false);
    } catch {
      // Keep the same deliberate request open for an idempotent retry.
    }
  };

  return (
    <Dialog open={Boolean(leader && cycle)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Feature this Growth leader?</DialogTitle>
          <DialogDescription>
            This is a deliberate administrator recognition action. Top leaders
            are never published automatically.
          </DialogDescription>
        </DialogHeader>

        {leader ? (
          <div className="rounded-lg border bg-muted/30 p-4">
            <p className="font-semibold">{leader.fullName}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Rank {leader.rank} · Growth score{" "}
              {formatHonourBoardScore(leader.score)}
              {leader.class?.displayName
                ? ` · ${leader.class.displayName}`
                : ""}
            </p>
          </div>
        ) : null}

        <Alert className="bg-muted/30">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>Before this recognition is published</AlertTitle>
          <AlertDescription>
            The student must have active consent. Recognition submitted by a
            School Admin also needs Principal approval. The student&apos;s score
            and rank are never shown publicly.
          </AlertDescription>
        </Alert>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Recognition was not submitted</AlertTitle>
            <AlertDescription>
              {getTenantHonourBoardErrorMessage(mutation.error)} If consent is
              missing, record it in the School Wall workspace before retrying.
            </AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => changeOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="gap-2"
            disabled={mutation.isPending || !leader || !cycle}
            onClick={confirm}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {mutation.isPending ? "Submitting..." : "Confirm recognition"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default FeatureGrowthLeaderDialog;
