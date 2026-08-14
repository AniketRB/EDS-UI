/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import ActorIdentityLink from "../../components/ActorIdentityLink";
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Loader2,
  Paperclip,
  ShieldX,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  useCreateTenantWallConsent,
  useRevokeTenantWallConsent,
  useTenantWallConsents,
} from "../hooks/useTenantWall";
import { tenantWallConsentSchema } from "../schemas/tenantWall.schemas";
import {
  buildTenantWallConsentPayload,
  formatTenantWallDateTime,
  getTenantWallConsentNotice,
  getTenantWallErrorMessage,
  normalizeTenantWallPagination,
  toTenantWallLocalDateTime,
} from "../utils/tenantWall.utils";
import TenantWallStudentPicker from "./TenantWallStudentPicker";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";

const consentDefaults = () => ({
  studentUserId: "",
  guardianName: "",
  evidenceAssetId: "",
  grantedAt: toTenantWallLocalDateTime(),
  expiresAt: "",
});

const TenantWallConsents = ({ onNotice }) => {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    currentOnly: true,
    studentUserId: "",
  });
  const [pendingConsent, setPendingConsent] = useState(null);
  const [pendingRevoke, setPendingRevoke] = useState(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const query = useTenantWallConsents(filters, true);
  const createMutation = useCreateTenantWallConsent();
  const revokeMutation = useRevokeTenantWallConsent();
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantWallPagination(
    query.data?.pagination,
    filters,
  );
  const form = useForm({
    resolver: zodResolver(tenantWallConsentSchema),
    defaultValues: consentDefaults(),
  });

  const confirmCreate = async () => {
    try {
      const result = await createMutation.mutateAsync(
        buildTenantWallConsentPayload(pendingConsent),
      );
      onNotice(getTenantWallConsentNotice(result));
      form.reset(consentDefaults());
      setSelectedEvidence(null);
      setPendingConsent(null);
    } catch {
      // Keep the evidence-backed consent fields for retry.
    }
  };

  const confirmRevoke = async () => {
    try {
      const result = await revokeMutation.mutateAsync(pendingRevoke.id);
      onNotice(getTenantWallConsentNotice(result));
      setPendingRevoke(null);
    } catch {
      // Keep the explicit revocation confirmation open for retry.
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Record publication consent</CardTitle>
          <CardDescription>
            Record a guardian grant for one active student. A newer grant
            replaces the previous current record server-side.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              className="space-y-4"
              noValidate
              onSubmit={form.handleSubmit(setPendingConsent)}
            >
              <FormField
                control={form.control}
                name="studentUserId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Active student</FormLabel>
                    <TenantWallStudentPicker
                      admin
                      maxStudents={1}
                      selectedIds={field.value ? [field.value] : []}
                      onChange={(values) => {
                        field.onChange(values.at(-1) ?? "");
                        form.trigger("studentUserId");
                      }}
                      disabled={createMutation.isPending}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="guardianName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Guardian name</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={160} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="evidenceAssetId"
                  render={() => (
                    <FormItem>
                      <FormLabel>Evidence file (optional)</FormLabel>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-start gap-2"
                        onClick={() => setVaultOpen(true)}
                      >
                        <Paperclip className="h-4 w-4" />
                        {selectedEvidence?.label ||
                          selectedEvidence?.originalName ||
                          "Choose from Media Vault"}
                      </Button>
                      <FormDescription>
                        Stored in the school Media Vault; video is not accepted.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="grantedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Granted at</FormLabel>
                      <FormControl>
                        <Input {...field} type="datetime-local" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="expiresAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expires at (optional)</FormLabel>
                      <FormControl>
                        <Input {...field} type="datetime-local" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  className="gap-2"
                  disabled={createMutation.isPending}
                >
                  <FileCheck2 className="h-4 w-4" /> Review consent grant
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
      <TenantMediaVaultDialog
        open={vaultOpen}
        onOpenChange={setVaultOpen}
        allowedKinds={["IMAGE", "DOCUMENT"]}
        selectedAssetId={form.getValues("evidenceAssetId")}
        onSelect={(item) => {
          form.setValue("evidenceAssetId", item.id, {
            shouldDirty: true,
            shouldValidate: true,
          });
          setSelectedEvidence(item);
          setVaultOpen(false);
        }}
      />

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Consent ledger</CardTitle>
            <CardDescription>
              Revocation immediately archives linked published posts and removes
              them from the public feed.
            </CardDescription>
          </div>
          <Select
            value={filters.currentOnly ? "CURRENT" : "ALL"}
            disabled={query.isFetching}
            onValueChange={(value) =>
              setFilters((current) => ({
                ...current,
                page: 1,
                currentOnly: value === "CURRENT",
              }))
            }
          >
            <SelectTrigger className="max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CURRENT">Current consents only</SelectItem>
              <SelectItem value="ALL">Full consent history</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? (
            <div className="h-48 animate-pulse rounded-lg bg-muted" />
          ) : null}
          {query.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Consent ledger could not be loaded</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{getTenantWallErrorMessage(query.error)}</p>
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
          {!query.isLoading && !query.isError && !items.length ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No consent records match this view.
            </div>
          ) : null}
          {!query.isLoading && !query.isError ? (
            <div className="space-y-3">
              {items.map((consent) => (
                <article
                  key={consent.id}
                  className="space-y-3 rounded-lg border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        <ActorIdentityLink actor={consent.student} tenantScoped />
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {consent.student.admissionNo || "No admission number"} ·
                        guardian {consent.guardianName}
                      </p>
                    </div>
                    <Badge variant={consent.isCurrent ? "default" : "outline"}>
                      {consent.isCurrent ? "Current" : "Historical"}
                    </Badge>
                  </div>
                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                    <p>Granted {formatTenantWallDateTime(consent.grantedAt)}</p>
                    <p>
                      Expires{" "}
                      {formatTenantWallDateTime(consent.expiresAt, "No expiry")}
                    </p>
                    <p>
                      Recorded by{" "}
                      <ActorIdentityLink actor={consent.recordedBy} tenantScoped>
                        {consent.recordedBy?.fullName || "Administrator"}
                      </ActorIdentityLink>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {consent.evidenceUrl ? (
                      <a
                        href={consent.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        Open evidence{" "}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        No evidence recorded
                      </span>
                    )}
                    {consent.isCurrent ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="gap-2"
                        onClick={() => setPendingRevoke(consent)}
                      >
                        <ShieldX className="h-4 w-4" /> Revoke consent
                      </Button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
            <span className="text-muted-foreground">
              {pagination.total} records
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={query.isFetching || !pagination.hasPrevious}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: Math.max(1, current.page - 1),
                  }))
                }
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={query.isFetching || !pagination.hasNext}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(pendingConsent)}
        onOpenChange={(open) => {
          if (createMutation.isPending) return;
          if (!open) {
            setPendingConsent(null);
            createMutation.reset();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record this publication consent?</DialogTitle>
            <DialogDescription>
              Confirm the selected student, guardian, grant time, expiry, and
              evidence metadata.
            </DialogDescription>
          </DialogHeader>
          {createMutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Consent was not recorded</AlertTitle>
              <AlertDescription>
                {getTenantWallErrorMessage(createMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={createMutation.isPending}
              onClick={() => {
                setPendingConsent(null);
                createMutation.reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="gap-2"
              disabled={createMutation.isPending}
              onClick={confirmCreate}
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileCheck2 className="h-4 w-4" />
              )}
              {createMutation.isPending ? "Recording..." : "Confirm consent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(pendingRevoke)}
        onOpenChange={(open) => {
          if (revokeMutation.isPending) return;
          if (!open) {
            setPendingRevoke(null);
            revokeMutation.reset();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Revoke this publication consent?</DialogTitle>
            <DialogDescription>
              This is immediate. Every linked published post is archived
              server-side.
            </DialogDescription>
          </DialogHeader>
          {pendingRevoke ? (
            <div className="rounded-lg border bg-muted/30 p-4 text-sm">
              {pendingRevoke.student.fullName} · guardian{" "}
              {pendingRevoke.guardianName}
            </div>
          ) : null}
          {revokeMutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Consent was not revoked</AlertTitle>
              <AlertDescription>
                {getTenantWallErrorMessage(revokeMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={revokeMutation.isPending}
              onClick={() => {
                setPendingRevoke(null);
                revokeMutation.reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="gap-2"
              disabled={revokeMutation.isPending}
              onClick={confirmRevoke}
            >
              {revokeMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldX className="h-4 w-4" />
              )}
              {revokeMutation.isPending ? "Revoking..." : "Confirm revocation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TenantWallConsents;
