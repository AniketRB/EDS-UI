import { growthWeightKeys } from "../schemas/configuration.schemas.js";

const removedFeatureKeys = new Set(["parentLinks.enabled"]);

const groupDefinitions = Object.freeze([
  {
    id: "growth",
    title: "Growth cycle and signals",
    description:
      "Cycle timing, evidence caps, scoring signals, and conduct rules.",
    matches: (key) =>
      key.startsWith("growth.") && !key.startsWith("growth.weights."),
  },
  {
    id: "echo",
    title: "Echo participation & points",
    description:
      "Student eligibility, daily submission limits, and points awarded through the Echo workflow.",
    matches: (key) => key.startsWith("echo."),
  },
  {
    id: "moderation",
    title: "Moderation windows",
    description:
      "Service windows for Echo, School Wall, and concern escalation.",
    matches: (key) => key.startsWith("moderation."),
  },
  {
    id: "resources",
    title: "Resource acknowledgements",
    description: "Reminder thresholds and timing for acknowledged resources.",
    matches: (key) => key.startsWith("resources."),
  },
  {
    id: "spark",
    title: "Spark participation",
    description: "Class picks and badge streak rules for Spark.",
    matches: (key) => key.startsWith("spark."),
  },
  {
    id: "drop",
    title: "Anonymous Drop controls",
    description: "Rate limits for the privacy-sensitive anonymous channel.",
    matches: (key) => key.startsWith("drop."),
  },
  {
    id: "registration",
    title: "Registration policy",
    description: "School self-signup and invitation requirements.",
    matches: (key) => key.startsWith("registration."),
  },
]);

export const splitConfigurationValues = (values = []) => {
  const growthWeights = values.filter((item) =>
    growthWeightKeys.includes(item.key),
  );
  const assigned = new Set(growthWeights.map((item) => item.key));
  const groups = groupDefinitions.map((group) => {
    const items = values.filter((item) => group.matches(item.key));
    items.forEach((item) => assigned.add(item.key));
    return { ...group, items };
  });
  const other = values.filter((item) => !assigned.has(item.key));
  if (other.length) {
    groups.push({
      id: "other",
      title: "Other settings",
      description:
        "Additional typed school configuration supplied by the backend.",
      items: other,
    });
  }
  return {
    growthWeights,
    groups: groups.filter((group) => group.items.length),
  };
};

export const getConfigurationLabel = (key) => {
  const leaf = key.split(".").slice(-2).join(" ");
  return leaf
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\bmax\b/gi, "maximum")
    .replace(/\bmin\b/gi, "minimum")
    .replace(/^./, (character) => character.toUpperCase());
};

export const getFeatureLabel = (key) =>
  key
    .replace(/\.enabled$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase());

export const toConfigurationFormRows = (items) =>
  items.map((item) => ({ key: item.key, value: item.value }));

export const toFeatureFormRows = (features) =>
  features.map((feature) => ({
    key: feature.key,
    enabled: feature.enabled,
    ...(feature.config !== undefined ? { config: feature.config } : {}),
  }));

export const filterRemovedFeatures = (features = []) =>
  features.filter((feature) => !removedFeatureKeys.has(feature.key));

export const buildChangedConfigurationValues = (values, dirtyFields = []) =>
  values.filter((_, index) => Boolean(dirtyFields[index]?.value));

export const buildChangedFeatures = (features, dirtyFields = []) =>
  features
    .filter((_, index) => Boolean(dirtyFields[index]?.enabled))
    .map((feature) => ({
      key: feature.key,
      enabled: feature.enabled,
      ...(feature.config !== undefined ? { config: feature.config } : {}),
    }));

export const getGrowthWeightTotal = (values = []) =>
  values.reduce((sum, item) => sum + Number(item.value || 0), 0);

export const canSetFeatureEnabled = (feature, nextEnabled) =>
  nextEnabled ? Boolean(feature.canEnable ?? feature.launchReady) : true;

export const isConfigurationValueRedacted = (item) =>
  item?.value === null && item?.isConfigured === true;

export const getConfigurationErrorMessage = (error) => {
  const message =
    error?.message ||
    error?.error?.message ||
    error?.errors?.[0]?.message ||
    "";
  const exposesInternalDetails =
    /prisma|invalid .*invocation|inconsistent column|error creating uuid|stack trace/i.test(
      message,
    );

  return !message || exposesInternalDetails
    ? "The configuration could not be saved. Refresh the page and try again."
    : message;
};
