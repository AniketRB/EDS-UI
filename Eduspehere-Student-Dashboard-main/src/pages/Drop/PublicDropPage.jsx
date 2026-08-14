import {
  getDropCategories,
  getDropReceipt,
  getDropReceiptFeed,
  submitDrop,
  submitStudentDrop,
} from "@/api/drop.api";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  buildDropSubmissionBody,
  dropReceiptLookupSchema,
  dropSubmissionSchema,
} from "@/schemas/drop.schemas";
import { QUERY_KEYS } from "@/utils/api.constants";
import { selectAuthSession } from "@/store/slices/auth.slice";
import { isStudentSession } from "@/utils/auth-session";
import { routes } from "@/utils/nav.constant";
import { getDropDeviceToken } from "@/utils/drop";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clipboard,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import DropReceiptCard from "./components/DropReceiptCard";

const SCHOOL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const errorMessage = (error, fallback) =>
  error?.message || error?.errors?.[0]?.message || fallback;

const PublicDropPage = () => {
  const { schoolSlug = "", submissionId = "" } = useParams();
  const authSession = useSelector(selectAuthSession);
  const signedInStudent =
    Boolean(authSession?.accessToken) && isStudentSession(authSession);
  const navigate = useNavigate();
  const validSchoolSlug =
    schoolSlug.length <= 80 && SCHOOL_SLUG_PATTERN.test(schoolSlug);
  const receiptIdResult = dropReceiptLookupSchema.safeParse({ submissionId });
  const validReceiptId = submissionId ? receiptIdResult.success : false;
  const [feedPage, setFeedPage] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState(null);
  const [submissionReceipt, setSubmissionReceipt] = useState(null);
  const [copyStatus, setCopyStatus] = useState(null);

  const submissionForm = useForm({
    resolver: zodResolver(dropSubmissionSchema),
    defaultValues: { categorySlug: "", text: "" },
  });
  const lookupForm = useForm({
    resolver: zodResolver(dropReceiptLookupSchema),
    defaultValues: { submissionId: submissionId || "" },
  });

  const categoriesQuery = useQuery({
    queryKey: [QUERY_KEYS.PUBLIC.DROP_CATEGORIES, schoolSlug],
    queryFn: () => getDropCategories(schoolSlug),
    enabled: validSchoolSlug,
    retry: false,
  });

  const feedQuery = useQuery({
    queryKey: [QUERY_KEYS.PUBLIC.DROP_RECEIPTS, schoolSlug, feedPage],
    queryFn: () => getDropReceiptFeed(schoolSlug, feedPage),
    enabled: categoriesQuery.isSuccess,
    retry: false,
  });

  const receiptQuery = useQuery({
    queryKey: [QUERY_KEYS.PUBLIC.DROP_RECEIPT, schoolSlug, submissionId],
    queryFn: () => getDropReceipt(schoolSlug, submissionId),
    enabled: categoriesQuery.isSuccess && validReceiptId,
    retry: false,
  });

  const onSubmit = async (values) => {
    setIsSubmitting(true);
    setSubmissionError(null);
    setSubmissionReceipt(null);
    setCopyStatus(null);

    try {
      const body = buildDropSubmissionBody(values);
      const receipt = signedInStudent
        ? await submitStudentDrop({ schoolSlug, body })
        : await submitDrop({
            schoolSlug,
            body,
            deviceToken: getDropDeviceToken(schoolSlug),
          });
      submissionForm.reset({
        categorySlug: values.categorySlug,
        text: "",
      });
      setSubmissionReceipt(receipt);
    } catch (error) {
      setSubmissionError(
        errorMessage(error, "The anonymous message could not be submitted"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const onLookup = ({ submissionId: receiptId }) => {
    navigate(`/drop/${encodeURIComponent(schoolSlug)}/receipts/${receiptId}`);
  };

  const copyReceiptId = async () => {
    if (!submissionReceipt) return;
    try {
      await navigator.clipboard.writeText(submissionReceipt.id);
      setCopyStatus("Receipt ID copied");
    } catch {
      setCopyStatus("Copy was blocked. Select the receipt ID manually.");
    }
  };

  if (!validSchoolSlug) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>Drop route not found</CardTitle>
            <CardDescription>The school link is invalid.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to={routes.CORE.path}>Return to EduSphere</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (categoriesQuery.isLoading) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-gray-50"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-3 rounded-xl border bg-white p-5 shadow-sm">
          <LoadingSpinner />
          <span>Checking whether The Drop is available...</span>
        </div>
      </main>
    );
  }

  if (categoriesQuery.isError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>The Drop is not available</CardTitle>
            <CardDescription>
              This link is unavailable or the school has not enabled its public
              anonymous channel.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button type="button" onClick={() => categoriesQuery.refetch()}>
              Retry
            </Button>
            <Button asChild variant="outline">
              <Link to={routes.CORE.path}>EduSphere home</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { school, categories } = categoriesQuery.data;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            to={routes.CORE.path}
            className="flex items-center gap-2 font-semibold"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <GraduationCap className="size-5" aria-hidden="true" />
            </span>
            EduSphere
          </Link>
          {submissionId ? (
            <Button asChild variant="ghost" size="sm">
              <Link to={`/drop/${encodeURIComponent(schoolSlug)}`}>
                <ArrowLeft aria-hidden="true" />
                The Drop home
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      <section className="border-b bg-gradient-to-b from-primary/10 to-white px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary text-white shadow-sm">
            <EyeOff className="size-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-primary">
            {school.name}
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">The Drop</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Share a concern or idea without entering your name, email, account,
            or contact details. School staff review the message inside their
            protected tenant workspace.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section
          aria-labelledby="drop-privacy-title"
          className="grid gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 md:grid-cols-3"
        >
          <div>
            <LockKeyhole className="size-5 text-blue-700" aria-hidden="true" />
            <h2
              id="drop-privacy-title"
              className="mt-2 font-semibold text-blue-950"
            >
              No identity fields
            </h2>
            <p className="mt-1 text-sm leading-6 text-blue-900">
              The form asks only for a category and message.
            </p>
          </div>
          <div>
            <ShieldCheck className="size-5 text-blue-700" aria-hidden="true" />
            <h3 className="mt-2 font-semibold text-blue-950">
              {signedInStudent
                ? "Student-scoped cooldown"
                : "Minimal rate-limit token"}
            </h3>
            <p className="mt-1 text-sm leading-6 text-blue-900">
              {signedInStudent
                ? "Your account enforces the cooldown across browsers. Your identity is not attached to the submitted message."
                : "A random token is kept only in this browsing session and sent only when submitting, so repeated messages can be rate limited."}
            </p>
          </div>
          <div>
            <CheckCircle2 className="size-5 text-blue-700" aria-hidden="true" />
            <h3 className="mt-2 font-semibold text-blue-950">
              Safe public receipts
            </h3>
            <p className="mt-1 text-sm leading-6 text-blue-900">
              Public updates never display the original message or internal
              school notes.
            </p>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Share anonymously</CardTitle>
              <CardDescription>
                Do not include names, phone numbers, email addresses, or details
                that identify you unless they are essential to the concern.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {categories.length ? (
                <Form {...submissionForm}>
                  <form
                    onSubmit={submissionForm.handleSubmit(onSubmit)}
                    className="space-y-5"
                  >
                    <FormField
                      control={submissionForm.control}
                      name="categorySlug"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <FormControl>
                            <select
                              {...field}
                              className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              <option value="">Choose a category</option>
                              {categories.map((category) => (
                                <option
                                  key={category.slug}
                                  value={category.slug}
                                >
                                  {category.label}
                                </option>
                              ))}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={submissionForm.control}
                      name="text"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between gap-3">
                            <FormLabel>Message</FormLabel>
                            <span className="text-xs text-muted-foreground">
                              {field.value.length}/2000
                            </span>
                          </div>
                          <FormControl>
                            <textarea
                              {...field}
                              rows={8}
                              maxLength={2000}
                              autoComplete="off"
                              className="w-full resize-y rounded-md border border-input bg-white px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              placeholder="Describe the concern or idea without identifying yourself..."
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {submissionError ? (
                      <p
                        className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                        role="alert"
                      >
                        {submissionError}
                      </p>
                    ) : null}
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full sm:w-auto"
                    >
                      {isSubmitting ? (
                        <LoadingSpinner spinnerColor="text-white" />
                      ) : (
                        <Send />
                      )}
                      {isSubmitting
                        ? "Submitting anonymously..."
                        : "Submit anonymously"}
                    </Button>
                  </form>
                </Form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No active categories are available. The school cannot accept a
                  Drop until it publishes at least one safe category.
                </p>
              )}

              {submissionReceipt ? (
                <div
                  className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5"
                  role="status"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 size-5 shrink-0 text-green-700"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-green-950">
                        Accepted for review
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-green-900">
                        Save the receipt ID privately. It is the only way to
                        check this submission later; the original message will
                        not be shown on the receipt page.
                      </p>
                      <p className="mt-3 break-all rounded bg-white/80 px-3 py-2 font-mono text-xs text-green-950">
                        {submissionReceipt.id}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={copyReceiptId}
                        >
                          <Clipboard aria-hidden="true" />
                          Copy receipt ID
                        </Button>
                        <Button asChild size="sm">
                          <Link to={submissionReceipt.receiptPath}>
                            Open receipt
                          </Link>
                        </Button>
                      </div>
                      {copyStatus ? (
                        <p
                          className="mt-2 text-xs text-green-900"
                          aria-live="polite"
                        >
                          {copyStatus}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Check a receipt</CardTitle>
                <CardDescription>
                  Enter the UUID issued after submission. Receipt IDs are not
                  stored by this page.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...lookupForm}>
                  <form
                    onSubmit={lookupForm.handleSubmit(onLookup)}
                    className="space-y-4"
                  >
                    <FormField
                      control={lookupForm.control}
                      name="submissionId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Receipt ID</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              autoComplete="off"
                              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" variant="outline" className="w-full">
                      Check status
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex gap-3">
                <AlertTriangle
                  className="mt-0.5 size-5 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-semibold text-amber-950">
                    Immediate danger needs immediate help
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-amber-900">
                    The Drop is not an emergency service. If someone is in
                    immediate danger, contact local emergency services or a
                    trusted adult now.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {submissionId ? (
          <section aria-labelledby="single-receipt-title" className="space-y-4">
            <h2 id="single-receipt-title" className="text-2xl font-semibold">
              Receipt status
            </h2>
            {!validReceiptId ? (
              <p
                className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                role="alert"
              >
                The receipt ID in this link is invalid.
              </p>
            ) : receiptQuery.isLoading ? (
              <div className="flex items-center gap-3" role="status">
                <LoadingSpinner /> Loading receipt...
              </div>
            ) : receiptQuery.isError ? (
              <p
                className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                role="alert"
              >
                {errorMessage(receiptQuery.error, "Receipt not found")}
              </p>
            ) : receiptQuery.data ? (
              <DropReceiptCard receipt={receiptQuery.data} showIdentifier />
            ) : null}
          </section>
        ) : null}

        <section
          aria-labelledby="addressed-receipts-title"
          className="space-y-4"
        >
          <div>
            <h2
              id="addressed-receipts-title"
              className="text-2xl font-semibold"
            >
              Addressed updates
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Public accountability notes from this school. Anonymous source
              messages and internal notes are never included.
            </p>
          </div>

          {feedQuery.isLoading ? (
            <div className="flex items-center gap-3" role="status">
              <LoadingSpinner /> Loading addressed updates...
            </div>
          ) : feedQuery.isError ? (
            <p
              className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              role="alert"
            >
              {errorMessage(
                feedQuery.error,
                "Addressed updates could not be loaded",
              )}
            </p>
          ) : feedQuery.data?.items.length ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {feedQuery.data.items.map((receipt) => (
                  <DropReceiptCard key={receipt.id} receipt={receipt} />
                ))}
              </div>
              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!feedQuery.data.pagination.hasPrevious}
                  onClick={() => setFeedPage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {feedQuery.data.pagination.page} of{" "}
                  {feedQuery.data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!feedQuery.data.pagination.hasNext}
                  onClick={() => setFeedPage((page) => page + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          ) : (
            <p className="rounded-xl border bg-white p-5 text-sm text-muted-foreground">
              No addressed public receipts are available yet.
            </p>
          )}
        </section>
      </div>
    </main>
  );
};

export default PublicDropPage;
