/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useReviseTenantWallPost } from "../hooks/useTenantWall";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";
import { tenantWallRevisionSchema } from "../schemas/tenantWall.schemas";
import {
  buildTenantWallRevisionPayload,
  getTenantWallErrorMessage,
} from "../utils/tenantWall.utils";

const defaultsFor = (post) => ({
  title: post?.title ?? "",
  body: post?.body ?? "",
  media: post?.media ?? [],
});

const TenantWallRevisionDialog = ({ post, onOpenChange, onCompleted }) => {
  const mutation = useReviseTenantWallPost();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantWallRevisionSchema),
    defaultValues: defaultsFor(post),
  });
  const media = useFieldArray({ control: form.control, name: "media" });
  const [vaultOpen, setVaultOpen] = useState(false);

  useEffect(() => {
    form.reset(defaultsFor(post));
    resetMutation();
  }, [form, post, resetMutation]);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      mutation.reset();
      onOpenChange(false);
    }
  };

  const submit = async (values) => {
    if (post.contentType === "PHOTO_GALLERY" && values.media.length === 0) {
      form.setError("media", {
        type: "manual",
        message: "Photo galleries must retain at least one Media Vault image.",
      });
      return;
    }
    let payload;
    try {
      payload = buildTenantWallRevisionPayload(values, post);
    } catch (error) {
      form.setError("root", { type: "manual", message: error.message });
      return;
    }
    try {
      await mutation.mutateAsync({ postId: post.id, payload });
      onCompleted({
        title: "Wall post resubmitted",
        message:
          "The requested fields were updated and a new independent review window started.",
      });
      changeOpen(false);
    } catch {
      // Preserve edited fields for correction or retry.
    }
  };

  return (
    <Dialog open={Boolean(post)} onOpenChange={changeOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Revise the requested Wall post</DialogTitle>
          <DialogDescription>
            Only caption, description, and Media Vault images can change. Content type, source,
            featured students, and authorship remain immutable.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Revision was not resubmitted</AlertTitle>
            <AlertDescription>
              {getTenantWallErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(submit)}
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Caption</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={180} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Body</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={5} maxLength={5000} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Media Vault images</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={media.fields.length >= 4 || mutation.isPending}
                  onClick={() => setVaultOpen(true)}
                >
                  <ImagePlus className="mr-1 h-4 w-4" /> Choose image
                </Button>
              </div>
              {media.fields.map((item, index) => (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-md border p-3 md:grid-cols-[8rem_1fr_auto]"
                >
                  <img
                    src={form.getValues(`media.${index}.url`)}
                    alt=""
                    className="aspect-square w-full rounded-md bg-muted object-cover"
                  />
                  <FormField
                    control={form.control}
                    name={`media.${index}.alt`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Alternative text</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={300} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="self-end"
                    onClick={() => media.remove(index)}
                    aria-label={`Remove image ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {form.formState.errors.media?.message ? (
                <p className="text-sm text-destructive">
                  {form.formState.errors.media.message}
                </p>
              ) : null}
            </div>
            {form.formState.errors.root?.message ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.root.message}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                {mutation.isPending
                  ? "Resubmitting..."
                  : "Resubmit requested changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
        <TenantMediaVaultDialog
          open={vaultOpen}
          onOpenChange={setVaultOpen}
          selectedAssetId={null}
          onSelect={(item) => {
            if (
              media.fields.some(
                (_, index) =>
                  form.getValues(`media.${index}.assetId`) === item.id,
              )
            ) {
              form.setError("media", {
                message: "That image is already attached.",
              });
              return;
            }
            media.append({
              assetId: item.id,
              url: item.url,
              alt: item.label || "Wall image",
            });
            form.clearErrors("media");
            setVaultOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
};

export default TenantWallRevisionDialog;
