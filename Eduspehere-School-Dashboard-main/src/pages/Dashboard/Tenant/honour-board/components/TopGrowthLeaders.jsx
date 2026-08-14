/* eslint-disable react/prop-types */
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { Crown, LockKeyhole, Sparkles, TrendingUp } from "lucide-react";
import {
  formatHonourBoardDate,
  formatHonourBoardScore,
  honourBoardRecognitionLabels,
} from "../utils/tenantHonourBoard.utils";

const recognitionVariant = (state) => {
  if (state === "PUBLISHED") return "default";
  if (["DECLINED", "ARCHIVED"].includes(state)) return "destructive";
  if (state === "AVAILABLE") return "outline";
  return "secondary";
};

const TopGrowthLeaders = ({ cycle, leaders, canFeature, onFeature }) => (
  <Card>
    <CardHeader>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-primary" />
            <CardTitle>Top Growth leaders</CardTitle>
          </div>
          <CardDescription className="mt-1 max-w-2xl">
            Administrator-only current-cycle ranking. Scores and ranks are never
            exposed through student routes or copied to the public School Wall.
          </CardDescription>
        </div>
        {cycle ? (
          <div className="text-left text-sm sm:text-right">
            <p className="font-medium">Cycle {cycle.cycleNumber}</p>
            <p className="text-muted-foreground">
              {formatHonourBoardDate(cycle.startsOn)} –{" "}
              {formatHonourBoardDate(cycle.endsOn)}
            </p>
          </div>
        ) : null}
      </div>
    </CardHeader>
    <CardContent>
      {!cycle ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <TrendingUp className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No current Growth leaderboard</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Leaders appear after a Growth cycle has current score snapshots.
          </p>
        </div>
      ) : leaders.length ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            <LockKeyhole className="h-4 w-4 shrink-0" />
            Last recalculated {formatHonourBoardDate(cycle.lastRecalculatedAt)}.
            This table is visible only to authorized administrators.
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Rank</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Growth state</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead>Recognition</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaders.map((leader) => {
                const state = leader.recognition.state;
                const available = state === "AVAILABLE";
                return (
                  <TableRow key={leader.studentId}>
                    <TableCell>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border bg-background font-semibold">
                        {leader.rank}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">
                        <ActorIdentityLink
                          actor={{ userId: leader.userId, kind: "STUDENT", fullName: leader.fullName }}
                          tenantScoped
                        />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {leader.rollNo
                          ? `Roll ${leader.rollNo}`
                          : leader.admissionNo
                            ? `Admission ${leader.admissionNo}`
                            : "Canonical student profile"}
                      </p>
                    </TableCell>
                    <TableCell>
                      {leader.class?.displayName || "Not assigned"}
                    </TableCell>
                    <TableCell>
                      {leader.state?.label ? (
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                leader.state.color || "hsl(var(--primary))",
                            }}
                          />
                          {leader.state.label}
                        </span>
                      ) : (
                        "Not assigned"
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatHonourBoardScore(leader.score)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={recognitionVariant(state)}>
                        {honourBoardRecognitionLabels[state] || state}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canFeature && available ? (
                        <Button
                          type="button"
                          size="sm"
                          className="gap-2"
                          onClick={() => onFeature(leader)}
                        >
                          <Sparkles className="h-4 w-4" /> Feature
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {available
                            ? "Permission required"
                            : "Lifecycle active"}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="font-medium">No eligible leaders in this cycle</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Active students with a current Growth snapshot will appear here.
          </p>
        </div>
      )}
    </CardContent>
  </Card>
);

export default TopGrowthLeaders;
