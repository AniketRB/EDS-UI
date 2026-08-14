/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import FeatureGrowthLeaderDialog from "./components/FeatureGrowthLeaderDialog";
import HonourBoardSkeleton from "./components/HonourBoardSkeleton";
import HouseCupStandings from "./components/HouseCupStandings";
import TopGrowthLeaders from "./components/TopGrowthLeaders";
import {
  TENANT_HONOUR_BOARD_QUERY_KEY,
  useTenantHonourBoard,
} from "./hooks/useTenantHonourBoard";
import {
  canFeatureTenantGrowthLeader,
  canManageTenantHonourBoard,
  getTenantHonourBoardErrorMessage,
  hasTenantHonourBoardAuthority,
} from "./utils/tenantHonourBoard.utils";

const TenantHonourBoardContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const query = useTenantHonourBoard();
  const [notice, setNotice] = useState(null);
  const [selectedLeader, setSelectedLeader] = useState(null);
  const canManage = canManageTenantHonourBoard(tenantContext);
  const canFeature = canFeatureTenantGrowthLeader(tenantContext);

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: TENANT_HONOUR_BOARD_QUERY_KEY });
    },
    [queryClient],
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">
          Culture and deliberate recognition
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Honour Board &amp; House Cup
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Review culture-only House standings and the current Growth leaders for{" "}
          {tenantContext.school.name}. Only administrators can access this
          workspace.
        </p>
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>House points and Growth stay separate</AlertTitle>
        <AlertDescription>
          House points celebrate school life and never affect Growth. A Growth
          leader appears on the School Wall only after an administrator starts
          recognition and consent is confirmed. Scores and ranks stay private.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      {query.isLoading ? <HonourBoardSkeleton /> : null}

      {query.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Honour Board could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{getTenantHonourBoardErrorMessage(query.error)}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {query.isSuccess ? (
        <>
          {query.data.cultureOnly &&
          query.data.growthImpact === "NONE" ? null : (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Culture boundary could not be confirmed</AlertTitle>
              <AlertDescription>
                House point controls remain hidden because the server did not
                confirm that Growth impact is NONE.
              </AlertDescription>
            </Alert>
          )}
          <HouseCupStandings
            houses={query.data.houses}
            recentPointEntries={query.data.recentPointEntries}
            canManage={
              canManage &&
              query.data.cultureOnly &&
              query.data.growthImpact === "NONE"
            }
            onNotice={setNotice}
          />
          <TopGrowthLeaders
            cycle={query.data.topGrowthLeaders.cycle}
            leaders={query.data.topGrowthLeaders.leaders}
            canFeature={canFeature}
            onFeature={setSelectedLeader}
          />
        </>
      ) : null}

      <FeatureGrowthLeaderDialog
        leader={selectedLeader}
        cycle={query.data?.topGrowthLeaders?.cycle ?? null}
        onOpenChange={(open) => {
          if (!open) setSelectedLeader(null);
        }}
        onCompleted={(nextNotice) => {
          setNotice(nextNotice);
          setSelectedLeader(null);
        }}
      />
    </div>
  );
};

const TenantHonourBoard = () => {
  const { tenantContext } = useOutletContext();
  if (!hasTenantHonourBoardAuthority(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantHonourBoardContent tenantContext={tenantContext} />;
};

export default TenantHonourBoard;
