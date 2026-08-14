/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import {
  getConfigurationLabel,
  getFeatureLabel,
  isConfigurationValueRedacted,
} from "../utils/configuration.utils";

const TypedControl = ({ field, item, disabled }) => {
  if (Array.isArray(item.options)) {
    return (
      <Select
        value={
          field.value === null || field.value === undefined
            ? ""
            : String(field.value)
        }
        onValueChange={(value) =>
          field.onChange(item.valueType === "NUMBER" ? Number(value) : value)
        }
        disabled={disabled || item.options.length === 0}
      >
        <SelectTrigger>
          <SelectValue
            placeholder={
              item.options.length
                ? "Select from current classes"
                : "Complete academic setup first"
            }
          />
        </SelectTrigger>
        <SelectContent>
          {item.options.map((option) => (
            <SelectItem key={String(option.value)} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (item.valueType === "BOOLEAN") {
    return (
      <Switch
        checked={Boolean(field.value)}
        onCheckedChange={field.onChange}
        disabled={disabled}
        aria-label={getConfigurationLabel(item.key)}
      />
    );
  }

  if (item.valueType === "NUMBER") {
    return (
      <Input
        type="number"
        step="1"
        value={field.value ?? ""}
        onChange={(event) =>
          field.onChange(
            event.target.value === "" ? "" : Number(event.target.value),
          )
        }
        disabled={disabled}
      />
    );
  }

  if (item.valueType === "JSON") {
    return (
      <Textarea
        className="min-h-28 font-mono text-xs"
        value={
          typeof field.value === "string"
            ? field.value
            : JSON.stringify(field.value ?? {}, null, 2)
        }
        onChange={(event) => {
          try {
            field.onChange(JSON.parse(event.target.value));
          } catch {
            field.onChange(event.target.value);
          }
        }}
        disabled={disabled}
      />
    );
  }

  return (
    <Input
      value={field.value ?? ""}
      onChange={field.onChange}
      disabled={disabled}
    />
  );
};

const TypedConfigurationField = ({
  control,
  index,
  item,
  disabled,
  academicSetupHref,
}) => {
  const redacted = isConfigurationValueRedacted(item);
  return (
    <FormField
      control={control}
      name={`values.${index}.value`}
      render={({ field }) => (
        <FormItem className="rounded-lg border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FormLabel>{getConfigurationLabel(item.key)}</FormLabel>
                <Badge variant="outline">{item.valueType}</Badge>
                {item.audited ? (
                  <Badge variant="secondary">Audited</Badge>
                ) : null}
                {redacted ? <Badge variant="secondary">Redacted</Badge> : null}
              </div>
              <FormDescription>{item.description}</FormDescription>
              {item.featureDependency ? (
                <p className="text-xs text-muted-foreground">
                  Applies when {getFeatureLabel(item.featureDependency)} is
                  enabled.
                </p>
              ) : null}
              {item.setupRequired ? (
                <p className="flex items-start gap-1 text-xs text-amber-700">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>
                    No current class grades are available.{" "}
                    <Link
                      className="font-medium underline"
                      to={academicSetupHref}
                    >
                      Complete academic setup
                    </Link>{" "}
                    before configuring this policy.
                  </span>
                </p>
              ) : item.selectionValid === false ? (
                <p className="flex items-start gap-1 text-xs text-amber-700">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  The saved grade is not used by a current class. Select a valid
                  class grade before enabling Echo.
                </p>
              ) : null}
            </div>
            <div
              className={
                item.valueType === "BOOLEAN" ? "pt-1" : "w-full sm:max-w-52"
              }
            >
              {redacted ? (
                <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                  <LockKeyhole className="h-4 w-4" /> Configured value hidden
                </div>
              ) : (
                <>
                  <FormControl>
                    <TypedControl
                      field={field}
                      item={item}
                      disabled={
                        disabled || !item.editable || item.setupRequired
                      }
                    />
                  </FormControl>
                  <FormMessage className="mt-2" />
                </>
              )}
            </div>
          </div>
        </FormItem>
      )}
    />
  );
};

export default TypedConfigurationField;
