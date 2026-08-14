/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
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
import { Download, Loader2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { createTenantBulkImportFormSchema } from "../schemas/tenantUsers.schemas.js";
import {
  buildTenantBulkInvitationPayload,
  getTenantCsvTemplateHref,
  parseTenantUsersCsv,
} from "../utils/tenantUserCsv.utils.js";
import { tenantUserKindLabels } from "../utils/tenantUsers.utils.js";
import TenantBulkImportPreview from "./TenantBulkImportPreview.jsx";

const BulkImportTenantUsersForm = ({
  allowedKinds,
  onImport,
  isSubmitting,
}) => {
  const schema = useMemo(
    () => createTenantBulkImportFormSchema(allowedKinds),
    [allowedKinds],
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { kind: allowedKinds[0], file: null },
  });
  const selectedKind = useWatch({ control: form.control, name: "kind" });
  const [parsed, setParsed] = useState(null);

  const changeKind = (kind) => {
    setParsed(null);
    form.reset({ kind, file: null });
  };

  const readFile = async (file) => {
    setParsed(null);
    form.setValue("file", file ?? null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    if (!file) return;
    const validFile = await form.trigger("file");
    if (!validFile) return;
    try {
      const nextParsed = parseTenantUsersCsv(
        await file.text(),
        form.getValues("kind"),
      );
      form.clearErrors("file");
      setParsed(nextParsed);
    } catch (error) {
      form.setError("file", { type: "validate", message: error.message });
    }
  };

  const submit = async () => {
    if (!parsed) {
      form.setError("file", {
        type: "validate",
        message: "Choose and validate a CSV file",
      });
      return;
    }
    try {
      await onImport(buildTenantBulkInvitationPayload(parsed));
      setParsed(null);
      form.reset({ kind: allowedKinds[0], file: null });
    } catch {
      // The dialog renders the server rejection while retaining the validated preview.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <FormField
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FormItem>
              <FormLabel>User type</FormLabel>
              <Select
                value={field.value}
                onValueChange={changeKind}
                disabled={isSubmitting}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose user type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {allowedKinds.map((kind) => (
                    <SelectItem key={kind} value={kind}>
                      {tenantUserKindLabels[kind]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="file"
          render={() => (
            <FormItem>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <FormLabel>CSV file</FormLabel>
                  <FormDescription>
                    Up to 250 rows and 512 KB. Required headers: full_name,
                    email.
                  </FormDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  disabled={isSubmitting}
                >
                  <a
                    href={getTenantCsvTemplateHref(selectedKind)}
                    download={`${selectedKind.toLowerCase()}-import-template.csv`}
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" /> Download template
                  </a>
                </Button>
              </div>
              <FormControl>
                <Input
                  key={selectedKind}
                  type="file"
                  accept=".csv,text/csv"
                  disabled={isSubmitting}
                  onChange={(event) =>
                    readFile(event.target.files?.[0] ?? null)
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <TenantBulkImportPreview parsed={parsed} />

        <div className="flex justify-end border-t pt-4">
          <Button
            type="submit"
            className="gap-2"
            disabled={isSubmitting || !parsed}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {isSubmitting
              ? "Importing atomically..."
              : parsed
                ? `Import ${parsed.users.length} ${parsed.users.length === 1 ? "user" : "users"}`
                : "Validate a CSV to continue"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default BulkImportTenantUsersForm;
