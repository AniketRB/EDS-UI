import { z } from "zod";

const valueRowSchema = z
  .object({
    key: z.string().trim().min(1).max(160),
    value: z
      .unknown()
      .refine((value) => value !== undefined, "A value is required"),
  })
  .strict();

const validateTypedValue = (row, definition, context, index) => {
  const path = ["values", index, "value"];
  const invalid = (message) =>
    context.addIssue({ code: z.ZodIssueCode.custom, message, path });

  if (!definition) return invalid("Unsupported configuration key");
  if (!definition.editable) return;
  if (definition.value === null && definition.isConfigured === true) return;

  if (definition.valueType === "NUMBER") {
    if (typeof row.value !== "number" || !Number.isFinite(row.value)) {
      invalid("Enter a valid number");
    }
    return;
  }
  if (definition.valueType === "BOOLEAN") {
    if (typeof row.value !== "boolean") invalid("Choose enabled or disabled");
    return;
  }
  if (definition.valueType === "STRING") {
    if (typeof row.value !== "string") invalid("Enter a text value");
    return;
  }
  if (definition.valueType === "JSON") {
    if (typeof row.value !== "object" || row.value === null) {
      invalid("Enter a valid structured value");
    }
    return;
  }

  invalid(`Unsupported value type: ${definition.valueType}`);
};

export const createConfigurationValuesFormSchema = (definitions) => {
  const definitionsByKey = new Map(definitions.map((item) => [item.key, item]));
  return z
    .object({ values: z.array(valueRowSchema).min(1) })
    .strict()
    .superRefine(({ values }, context) => {
      const seen = new Set();
      values.forEach((row, index) => {
        if (seen.has(row.key)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Configuration keys must be unique",
            path: ["values", index, "key"],
          });
        }
        seen.add(row.key);
        validateTypedValue(row, definitionsByKey.get(row.key), context, index);
      });
    });
};

export const growthWeightKeys = Object.freeze([
  "growth.weights.academic",
  "growth.weights.engagement",
  "growth.weights.conduct",
  "growth.weights.participation",
]);

export const growthWeightsFormSchema = z
  .object({ values: z.array(valueRowSchema).length(growthWeightKeys.length) })
  .strict()
  .superRefine(({ values }, context) => {
    const keys = new Set(values.map((row) => row.key));
    growthWeightKeys.forEach((key) => {
      if (!keys.has(key)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "All four Growth weights are required",
          path: ["values"],
        });
      }
    });
    values.forEach((row, index) => {
      if (
        typeof row.value !== "number" ||
        !Number.isFinite(row.value) ||
        row.value < 0 ||
        row.value > 1
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Each weight must be between 0 and 1",
          path: ["values", index, "value"],
        });
      }
    });
    const total = values.reduce((sum, row) => sum + Number(row.value || 0), 0);
    if (Math.abs(total - 1) > 0.000001) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Growth weights must add up to 1.00",
        path: ["values"],
      });
    }
  });

const featureRowSchema = z
  .object({
    key: z.string().trim().min(1).max(120),
    enabled: z.boolean(),
    config: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export const createFeatureFlagsFormSchema = (features) => {
  const originalByKey = new Map(
    features.map((feature) => [feature.key, feature]),
  );
  return z
    .object({ features: z.array(featureRowSchema) })
    .strict()
    .superRefine(({ features: nextFeatures }, context) => {
      const seen = new Set();
      nextFeatures.forEach((feature, index) => {
        const original = originalByKey.get(feature.key);
        if (!original) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Unsupported feature",
            path: ["features", index, "key"],
          });
        }
        if (seen.has(feature.key)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Feature keys must be unique",
            path: ["features", index, "key"],
          });
        }
        seen.add(feature.key);
        if (
          feature.enabled &&
          !original?.enabled &&
          !(original?.canEnable ?? original?.launchReady)
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              original?.launchReady === false
                ? "This feature is not launch-ready and cannot be enabled"
                : "Complete the required school setup before enabling this feature",
            path: ["features", index, "enabled"],
          });
        }
      });
    });
};
