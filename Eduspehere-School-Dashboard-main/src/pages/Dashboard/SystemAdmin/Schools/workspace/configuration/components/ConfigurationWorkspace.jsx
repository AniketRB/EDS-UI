/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import {
  BookOpenCheck,
  Flag,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import TenantAchievementCategoryManager from "@/pages/Dashboard/Tenant/achievements/components/TenantAchievementCategoryManager";
import ConfigurationGroupCard from "./ConfigurationGroupCard";
import FeatureFlagsCard from "./FeatureFlagsCard";
import GrowthWeightsCard from "./GrowthWeightsCard";

const sectionDefinitions = [
  {
    id: "participation",
    title: "Participation",
    description:
      "Eligibility and participation rules for Echo and Spark student experiences.",
    icon: Sparkles,
    groupIds: ["echo", "spark"],
  },
  {
    id: "growth-learning",
    title: "Growth & learning",
    description:
      "Growth scoring, evidence cycles, and learning-resource follow-up.",
    icon: TrendingUp,
    groupIds: ["growth", "resources"],
    includesGrowthWeights: true,
    includesAchievementCategories: true,
  },
  {
    id: "safety-access",
    title: "Safety & access",
    description:
      "Moderation windows, anonymous channels, registration, and additional policy.",
    icon: ShieldCheck,
    groupIds: ["moderation", "drop", "registration", "other"],
  },
];

const SectionHeading = ({
  icon: Icon,
  title,
  description,
  count,
  countLabel = "section",
}) => (
  <div className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-3">
      <span className="rounded-lg border bg-background p-2 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
    <Badge variant="secondary" className="w-fit">
      {count} {count === 1 ? countLabel : `${countLabel}s`}
    </Badge>
  </div>
);

const ConfigurationWorkspace = ({
  schoolId,
  tenantMode = false,
  splitValues,
  features,
  readOnly,
  readiness,
}) => {
  const groupsById = new Map(
    splitValues.groups.map((group) => [group.id, group]),
  );
  const sections = sectionDefinitions
    .map((section) => ({
      ...section,
      groups: section.groupIds.map((id) => groupsById.get(id)).filter(Boolean),
    }))
    .filter(
      (section) =>
        section.groups.length ||
        section.includesGrowthWeights ||
        section.includesAchievementCategories,
    );

  return (
    <Tabs defaultValue="features" className="space-y-5">
      <div className="rounded-xl border bg-card p-2 shadow-sm">
        <WorkspaceTabsList
          className="bg-transparent"
          aria-label="Configuration sections"
        >
          <WorkspaceTabsTrigger
            value="features"
            icon={<Flag />}
            className="min-w-36"
          >
            Features
          </WorkspaceTabsTrigger>
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <WorkspaceTabsTrigger
                key={section.id}
                value={section.id}
                icon={<Icon />}
                className="min-w-40"
              >
                {section.title}
              </WorkspaceTabsTrigger>
            );
          })}
        </WorkspaceTabsList>
      </div>

      <TabsContent
        value="features"
        forceMount
        className="space-y-4 data-[state=inactive]:hidden"
      >
        <SectionHeading
          icon={BookOpenCheck}
          title="Feature readiness"
          description="Turn on capabilities only when the school data they depend on is ready."
          count={features.length}
          countLabel="feature"
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Current classes</p>
            <p className="mt-1 text-xl font-semibold">
              {readiness?.currentClassCount ?? 0}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Class curricula</p>
            <p className="mt-1 text-xl font-semibold">
              {readiness?.curricularClassCount ?? 0}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Ready features</p>
            <p className="mt-1 text-xl font-semibold">
              {features.filter((feature) => feature.canEnable).length}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Enabled features</p>
            <p className="mt-1 text-xl font-semibold">
              {features.filter((feature) => feature.enabled).length}
            </p>
          </div>
        </div>
        <FeatureFlagsCard
          schoolId={schoolId}
          tenantMode={tenantMode}
          features={features}
          readOnly={readOnly}
        />
      </TabsContent>

      {sections.map((section) => (
        <TabsContent
          key={section.id}
          value={section.id}
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <SectionHeading
            icon={section.icon}
            title={section.title}
            description={section.description}
            count={
              section.groups.length +
              (section.includesGrowthWeights ? 1 : 0) +
              (section.includesAchievementCategories ? 1 : 0)
            }
          />
          {section.includesGrowthWeights ? (
            <GrowthWeightsCard
              schoolId={schoolId}
              tenantMode={tenantMode}
              items={splitValues.growthWeights}
              readOnly={readOnly}
            />
          ) : null}
          {section.includesAchievementCategories ? (
            <TenantAchievementCategoryManager
              schoolId={schoolId}
              tenantMode={tenantMode}
              readOnly={readOnly}
            />
          ) : null}
          {section.groups.map((group) => (
            <ConfigurationGroupCard
              key={group.id}
              schoolId={schoolId}
              tenantMode={tenantMode}
              group={group}
              readOnly={readOnly}
            />
          ))}
        </TabsContent>
      ))}
    </Tabs>
  );
};

export default ConfigurationWorkspace;
