/* eslint-disable react/prop-types */
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useAchievementCategoryConfiguration,
  useCreateAchievementCategoryConfiguration,
  useUpdateAchievementCategoryConfiguration,
} from "@/pages/Dashboard/Tenant/configuration/hooks/useAchievementCategoryConfiguration";
import { Award, ChevronDown, Pencil, Plus, Save, X } from "lucide-react";
import { useState } from "react";
import { tenantAchievementCategorySchema } from "../schemas/tenantAchievements.schemas";
import { getTenantAchievementErrorMessage } from "../utils/tenantAchievements.utils";

const emptyCategory = {
  name: "",
  minPoints: 1,
  maxPoints: 20,
  growthWeight: 20,
  sortOrder: 0,
};

const NumberField = ({ label, value, min, max, disabled, onChange }) => (
  <label className="space-y-1 text-sm">
    <span className="font-medium">{label}</span>
    <Input
      type="number"
      min={min}
      max={max}
      step={label === "Growth weight %" ? "0.01" : "1"}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  </label>
);

const CategoryRow = ({ category, schoolId, tenantMode, readOnly }) => {
  const mutation = useUpdateAchievementCategoryConfiguration(schoolId, {
    tenantMode,
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => ({
    name: category.name,
    minPoints: category.minPoints,
    maxPoints: category.maxPoints,
    growthWeight: category.growthWeight,
    sortOrder: category.sortOrder,
  }));
  const editorId = `achievement-category-editor-${category.id}`;
  const valid = tenantAchievementCategorySchema.safeParse(draft).success;

  const cancel = () => {
    setDraft({
      name: category.name,
      minPoints: category.minPoints,
      maxPoints: category.maxPoints,
      growthWeight: category.growthWeight,
      sortOrder: category.sortOrder,
    });
    setEditing(false);
  };

  const save = () => {
    const parsed = tenantAchievementCategorySchema.safeParse(draft);
    if (!parsed.success) return;
    mutation.mutate(
      { categoryId: category.id, category: parsed.data },
      { onSuccess: () => setEditing(false) },
    );
  };

  return (
    <article className="rounded-xl border bg-card">
      <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate font-medium">{category.name}</h4>
            <Badge variant={category.isActive ? "outline" : "secondary"}>
              {category.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {category.minPoints}–{category.maxPoints} points ·{" "}
            {category.growthWeight}% Growth weight
          </p>
        </div>
        {!readOnly ? (
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  categoryId: category.id,
                  category: { isActive: !category.isActive },
                })
              }
            >
              {category.isActive ? "Disable" : "Enable"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-2"
              aria-expanded={editing}
              aria-controls={editorId}
              onClick={() => (editing ? cancel() : setEditing(true))}
            >
              {editing ? (
                <X className="h-4 w-4" />
              ) : (
                <Pencil className="h-4 w-4" />
              )}
              {editing ? "Cancel" : "Edit"}
            </Button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div id={editorId} className="border-t bg-muted/15 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">Category name</span>
              <Input
                value={draft.name}
                maxLength={120}
                disabled={mutation.isPending}
                onChange={(event) =>
                  setDraft((value) => ({ ...value, name: event.target.value }))
                }
              />
            </label>
            <NumberField
              label="Minimum points"
              value={draft.minPoints}
              min={0}
              max={10000}
              disabled={mutation.isPending}
              onChange={(minPoints) =>
                setDraft((value) => ({ ...value, minPoints }))
              }
            />
            <NumberField
              label="Maximum points"
              value={draft.maxPoints}
              min={1}
              max={10000}
              disabled={mutation.isPending}
              onChange={(maxPoints) =>
                setDraft((value) => ({ ...value, maxPoints }))
              }
            />
            <NumberField
              label="Growth weight %"
              value={draft.growthWeight}
              min={0.01}
              max={100}
              disabled={mutation.isPending}
              onChange={(growthWeight) =>
                setDraft((value) => ({ ...value, growthWeight }))
              }
            />
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              size="sm"
              className="gap-2"
              disabled={mutation.isPending || !valid}
              onClick={save}
            >
              <Save className="h-4 w-4" /> Save category
            </Button>
          </div>
        </div>
      ) : null}
      {mutation.isError ? (
        <Alert variant="destructive" className="m-3 mt-0">
          <AlertDescription>
            {getTenantAchievementErrorMessage(mutation.error)}
          </AlertDescription>
        </Alert>
      ) : null}
    </article>
  );
};

const TenantAchievementCategoryManager = ({
  schoolId,
  tenantMode = false,
  readOnly = false,
}) => {
  const query = useAchievementCategoryConfiguration(schoolId, { tenantMode });
  const mutation = useCreateAchievementCategoryConfiguration(schoolId, {
    tenantMode,
  });
  const [expanded, setExpanded] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState(emptyCategory);
  const categories = query.data ?? [];
  const activeCount = categories.filter((category) => category.isActive).length;
  const contentId = `achievement-categories-${schoolId ?? "tenant"}`;
  const valid = tenantAchievementCategorySchema.safeParse(draft).success;

  const create = () => {
    const parsed = tenantAchievementCategorySchema.safeParse(draft);
    if (!parsed.success) return;
    mutation.mutate(parsed.data, {
      onSuccess: () => {
        setDraft(emptyCategory);
        setCreating(false);
      },
    });
  };

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="rounded-lg border bg-muted/30 p-2 text-primary">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <CardTitle>Achievement categories and point policy</CardTitle>
              <CardDescription className="mt-1">
                School-owned categories, eligible point ranges, and Growth
                contribution weights.
              </CardDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="shrink-0 justify-between gap-2 sm:justify-center"
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded
              ? "Hide categories"
              : readOnly
                ? "View categories"
                : "Manage categories"}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {query.isLoading ? <Badge variant="secondary">Loading…</Badge> : null}
          {query.isSuccess ? (
            <>
              <Badge variant="secondary">{categories.length} configured</Badge>
              <Badge variant="outline">{activeCount} active</Badge>
            </>
          ) : null}
          {query.isError ? (
            <Badge variant="destructive">Could not load</Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent
        id={contentId}
        hidden={!expanded}
        className="space-y-4 border-t pt-5"
      >
        <div className="flex flex-col gap-3 rounded-xl bg-muted/25 p-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">
            Category policy is snapshotted when an achievement is submitted, so
            later changes never rewrite history.
          </p>
          {!readOnly && !creating ? (
            <Button
              type="button"
              size="sm"
              className="shrink-0 gap-2"
              onClick={() => setCreating(true)}
            >
              <Plus className="h-4 w-4" /> Add category
            </Button>
          ) : null}
        </div>

        {!readOnly && creating ? (
          <section className="space-y-4 rounded-xl border bg-muted/20 p-4">
            <div>
              <h3 className="font-semibold">Add achievement category</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Set the verifier’s allowed point range and its Growth
                contribution weight.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="space-y-1 text-sm sm:col-span-2">
                <span className="font-medium">Category name</span>
                <Input
                  value={draft.name}
                  maxLength={120}
                  placeholder="Innovation"
                  disabled={mutation.isPending}
                  onChange={(event) =>
                    setDraft((value) => ({
                      ...value,
                      name: event.target.value,
                    }))
                  }
                />
              </label>
              <NumberField
                label="Minimum points"
                value={draft.minPoints}
                min={0}
                max={10000}
                disabled={mutation.isPending}
                onChange={(minPoints) =>
                  setDraft((value) => ({ ...value, minPoints }))
                }
              />
              <NumberField
                label="Maximum points"
                value={draft.maxPoints}
                min={1}
                max={10000}
                disabled={mutation.isPending}
                onChange={(maxPoints) =>
                  setDraft((value) => ({ ...value, maxPoints }))
                }
              />
              <NumberField
                label="Growth weight %"
                value={draft.growthWeight}
                min={0.01}
                max={100}
                disabled={mutation.isPending}
                onChange={(growthWeight) =>
                  setDraft((value) => ({ ...value, growthWeight }))
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={mutation.isPending}
                onClick={() => {
                  setDraft(emptyCategory);
                  setCreating(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={mutation.isPending || !valid}
                onClick={create}
              >
                <Plus className="h-4 w-4" /> Add category
              </Button>
            </div>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {getTenantAchievementErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}
          </section>
        ) : null}

        {query.isLoading ? (
          <div className="h-32 animate-pulse rounded-xl bg-muted" />
        ) : null}
        {query.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {getTenantAchievementErrorMessage(query.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        {query.isSuccess && !categories.length ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <Award className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 font-semibold">
              No achievement categories configured
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a category before teachers submit achievements.
            </p>
          </div>
        ) : null}
        {query.isSuccess && categories.length ? (
          <div className="space-y-3">
            <h3 className="font-semibold">Configured categories</h3>
            {categories.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                schoolId={schoolId}
                tenantMode={tenantMode}
                readOnly={readOnly}
              />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default TenantAchievementCategoryManager;
