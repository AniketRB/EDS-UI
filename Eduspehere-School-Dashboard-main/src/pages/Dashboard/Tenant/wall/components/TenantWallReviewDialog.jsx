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
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquareWarning,
  ShieldX,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useReviewTenantWallPost } from "../hooks/useTenantWall";
import { tenantWallReviewSchema } from "../schemas/tenantWall.schemas";
import {
  buildTenantWallReviewPayload,
  getTenantWallErrorMessage,
  getTenantWallReviewNotice,
} from "../utils/tenantWall.utils";

const defaultsFor = (action) => ({ action: action || "APPROVE", note: "" });

const TenantWallReviewDialog = ({
  post,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useReviewTenantWallPost();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantWallReviewSchema),
    defaultValues: defaultsFor(action),
  });

  useEffect(() => {
    form.reset(defaultsFor(action));
    resetMutation();
  }, [action, form, post?.id, resetMutation]);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      mutation.reset();
      onOpenChange(false);
    }
  };

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        postId: post.id,
        payload: buildTenantWallReviewPayload(values),
      });
      onCompleted(getTenantWallReviewNotice(result));
      changeOpen(false);
    } catch {
      // Retain the exact review action and note for retry.
    }
  };

  const title =
    action === "APPROVE"
      ? "Approve this Wall post?"
      : action === "REQUEST_CHANGES"
        ? "Request changes from the author?"
        : "Decline this Wall post?";

  return (
    <Dialog open={Boolean(post && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {action === "APPROVE"
              ? "The backend verifies active consent for every featured student before publication."
              : "A bounded review note is stored and returned to the original author."}
          </DialogDescription>
        </DialogHeader>
        {post ? (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="font-semibold">{post.title}</p>
            <p>{post.author?.fullName || "School staff"}</p>
            <p>
              {post.students.length} featured student
              {post.students.length === 1 ? "" : "s"} · consent snapshot{" "}
              {post.consentFlag ? "complete" : "incomplete"}
            </p>
          </div>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Review outcome was not saved</AlertTitle>
            <AlertDescription>
              {getTenantWallErrorMessage(mutation.error)} Confirm again to
              retry.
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
              name="action"
              render={({ field }) => (
                <FormItem>
                  <input {...field} type="hidden" />
                  <FormMessage />
                </FormItem>
              )}
            />
            {action !== "APPROVE" ? (
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Review note</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={4} maxLength={1000} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                variant={action === "DECLINE" ? "destructive" : "default"}
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : action === "APPROVE" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : action === "REQUEST_CHANGES" ? (
                  <MessageSquareWarning className="h-4 w-4" />
                ) : (
                  <ShieldX className="h-4 w-4" />
                )}
                {mutation.isPending
                  ? "Saving..."
                  : action === "APPROVE"
                    ? "Confirm approval"
                    : action === "REQUEST_CHANGES"
                      ? "Confirm change request"
                      : "Confirm decline"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TenantWallReviewDialog;
