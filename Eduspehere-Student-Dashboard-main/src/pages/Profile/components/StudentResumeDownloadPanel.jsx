import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, CircleAlert, Download, FileText, RefreshCw, ShieldCheck } from "lucide-react";
import PropTypes from "prop-types";

const StudentResumeDownloadPanel = ({
  gradeNumber,
  onDownload,
  isPending,
  isError,
  isSuccess,
  fileName,
}) => (
  <section
    className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4"
    aria-labelledby="student-resume-title"
  >
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <FileText className="size-5" aria-hidden="true" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="student-resume-title" className="font-semibold text-indigo-950">
              Student resume
            </h3>
            <Badge variant="outline">Class {gradeNumber}</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-indigo-900">
            Download an audited A4 PDF containing your own profile, current enrollment, Growth,
            verified achievements, milestones, Spark, and activity summary.
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-indigo-800">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            The school server re-checks your current Class 10 or 12 enrollment before generating
            every resume.
          </p>
        </div>
      </div>
      <Button type="button" onClick={onDownload} disabled={isPending} className="shrink-0">
        {isPending ? (
          <LoadingSpinner spinnerColor="text-white" />
        ) : isError ? (
          <RefreshCw aria-hidden="true" />
        ) : (
          <Download aria-hidden="true" />
        )}
        {isPending
          ? "Preparing PDF..."
          : isError
            ? "Retry download"
            : isSuccess
              ? "Download again"
              : "Download resume"}
      </Button>
    </div>

    {isError ? (
      <div
        className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-800"
        role="alert"
      >
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Your resume could not be downloaded. Confirm your connection and retry; the server will
          verify current enrollment again.
        </p>
      </div>
    ) : null}
    {isSuccess && fileName ? (
      <div
        className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-white p-3 text-sm text-emerald-800"
        role="status"
      >
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Resume prepared as <span className="font-semibold">{fileName}</span>.
        </p>
      </div>
    ) : null}
  </section>
);

StudentResumeDownloadPanel.propTypes = {
  gradeNumber: PropTypes.oneOf([10, 12]).isRequired,
  onDownload: PropTypes.func.isRequired,
  isPending: PropTypes.bool.isRequired,
  isError: PropTypes.bool.isRequired,
  isSuccess: PropTypes.bool.isRequired,
  fileName: PropTypes.string,
};

export default StudentResumeDownloadPanel;
