/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Database,
  Mail,
  X,
} from "lucide-react";
import { useState } from "react";
import DemoSchoolBadge from "./DemoSchoolBadge";
import ResetDemoSchoolDialog from "./ResetDemoSchoolDialog";
import {
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  formatDemoProvisionedAt,
  getDemoCredentialDeliveryNotice,
  isDemoSchool,
  projectDemoSchoolResult,
} from "../utils/demoSchool.utils";

const summaryItems = (dataset) => [
  `${dataset.principalAccounts} Principal`,
  `${dataset.teachers} teachers`,
  `${dataset.currentClasses} classes`,
  `${dataset.students} students`,
  `${dataset.quizzes} quizzes`,
  `${dataset.teacherNotices} notices`,
  `${dataset.weeks} weeks`,
];

const DeliveryNotice = ({ result, onDismiss }) => {
  if (!result) return null;
  const notice = getDemoCredentialDeliveryNotice(result);
  const Icon =
    notice.variant === "success"
      ? CheckCircle2
      : notice.variant === "destructive"
        ? AlertCircle
        : Clock3;

  return (
    <Alert
      variant={notice.variant === "destructive" ? "destructive" : "default"}
      className={
        notice.variant === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : notice.variant === "pending"
            ? "border-amber-200 bg-amber-50 text-amber-950"
            : ""
      }
    >
      <Icon className="h-4 w-4" />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription className="pr-8">{notice.message}</AlertDescription>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2 h-8 w-8"
        onClick={onDismiss}
        aria-label="Dismiss demo-school status"
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  );
};

const DemoSchoolManagementCard = ({ school, initialResult }) => {
  const [result, setResult] = useState(() =>
    initialResult ? projectDemoSchoolResult(initialResult) : null
  );

  if (!isDemoSchool(school)) return null;

  const dataset = result?.dataset ?? DEMO_DATASET_SUMMARY;

  return (
    <Card className="border-blue-200 bg-blue-50/40">
      <CardHeader className="gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <DemoSchoolBadge school={school} />
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-700" />
            Managed demo dataset
          </CardTitle>
          <CardDescription className="max-w-3xl">
            This tenant is isolated from real schools and contains representative
            synthetic activity. Reset is available only because the school carries
            the managed demo marker.
          </CardDescription>
        </div>
        <ResetDemoSchoolDialog school={school} onReset={setResult} />
      </CardHeader>
      <CardContent className="space-y-4">
        <DeliveryNotice result={result} onDismiss={() => setResult(null)} />

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.5fr)]">
          <div className="rounded-lg border bg-background p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Included sample data
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {summaryItems(dataset).map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-muted px-3 py-1 text-xs font-medium"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-lg border bg-background p-4 text-sm">
            <p>
              <span className="text-muted-foreground">Dataset version:</span>{" "}
              <span className="font-medium">
                {school.demoDatasetVersion || DEMO_DATASET_VERSION}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Provisioned:</span>{" "}
              <span className="font-medium">
                {formatDemoProvisionedAt(school.demoProvisionedAt)}
              </span>
            </p>
            <p className="flex items-start gap-2 text-muted-foreground">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              Principal credentials are emailed to the SystemAdmin and are never
              shown here.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default DemoSchoolManagementCard;
