/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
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
import { Clock3, Trophy } from "lucide-react";
import AddHousePointsDialog from "./AddHousePointsDialog";
import { formatHonourBoardDate } from "../utils/tenantHonourBoard.utils";

const RankBadge = ({ rank }) => (
  <div className="flex h-9 w-9 items-center justify-center rounded-full border bg-background text-sm font-semibold">
    {rank}
  </div>
);

const HouseCupStandings = ({
  houses,
  recentPointEntries,
  canManage,
  onNotice,
}) => (
  <div className="space-y-4">
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          <CardTitle>House Cup standings</CardTitle>
        </div>
        <CardDescription>
          Culture-only totals. House points are fully separate from Growth
          evidence, scores, states, and leader ranking.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {houses.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {houses.map((house) => (
              <div
                key={house.id}
                className="relative overflow-hidden rounded-xl border bg-card p-4"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1"
                  style={{
                    backgroundColor: house.color || "hsl(var(--primary))",
                  }}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <RankBadge rank={house.rank} />
                    <div>
                      <p className="font-semibold">{house.name}</p>
                      <p className="text-2xl font-semibold tracking-tight">
                        {house.points.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        House points
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline">No Growth impact</Badge>
                </div>
                {canManage ? (
                  <div className="mt-4">
                    <AddHousePointsDialog
                      house={house}
                      onCompleted={onNotice}
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">No active Houses are configured</p>
            <p className="mt-1 text-sm text-muted-foreground">
              House standings will appear after the school has active House
              records.
            </p>
          </div>
        )}
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Clock3 className="h-5 w-5 text-primary" />
          <CardTitle>Recent point actions</CardTitle>
        </div>
        <CardDescription>
          The latest 20 administrator actions in this school tenant.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {recentPointEntries.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>House</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Recorded by</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Points</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPointEntries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            entry.house?.color || "hsl(var(--primary))",
                        }}
                      />
                      {entry.house?.name || "House"}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-md whitespace-normal">
                    {entry.reason}
                  </TableCell>
                  <TableCell>
                    <ActorIdentityLink actor={entry.actor} tenantScoped>
                      {entry.actor?.fullName || "Administrator"}
                    </ActorIdentityLink>
                  </TableCell>
                  <TableCell>
                    {formatHonourBoardDate(entry.createdAt)}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-emerald-700">
                    +{entry.points.toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">No House point actions yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The first culture contribution will appear here with its reason
              and administrator.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  </div>
);

export default HouseCupStandings;
