/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Award, CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingErrorMessage } from "../teacher/utils/tenantTeachingContext.utils";
import TenantAchievementQueue from "./components/TenantAchievementQueue";
import TenantAchievementReviewDialog from "./components/TenantAchievementReviewDialog";
import TenantAchievementSubmissionForm from "./components/TenantAchievementSubmissionForm";
import {
  canEnterTenantAchievements,
  canSubmitTenantAchievement,
  getTenantAchievementClassTeacherClasses,
  hasTenantAchievementAuthority,
  isTenantAchievementAdmin,
  isTenantAchievementTeacher,
} from "./utils/tenantAchievements.utils";

const TenantAchievementsContent = ({ tenantContext }) => {
  const queryClient = useQueryClient();
  const teacher = isTenantAchievementTeacher(tenantContext);
  const admin = isTenantAchievementAdmin(tenantContext);
  const teachingQuery = useTenantTeachingContext(teacher);
  const [notice, setNotice] = useState(null);
  const [pendingReview, setPendingReview] = useState(null);
  const classes = useMemo(
    () =>
      getTenantAchievementClassTeacherClasses(
        teachingQuery.data?.classes ?? [],
      ),
    [teachingQuery.data?.classes],
  );

  useEffect(
    () => () => {
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHING_CLASS_STUDENTS_ROOT,
      });
    },
    [queryClient],
  );

  if (
    teacher &&
    teachingQuery.isSuccess &&
    !canEnterTenantAchievements(tenantContext, classes, true)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">Verified recognition</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Achievement verification
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {teacher
            ? `Submit and verify evidence only for your current Class Teacher students at ${tenantContext.school.name}.`
            : `Provide read-only queue oversight and independent co-signs for ${tenantContext.school.name}.`}
        </p>
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>How achievement checks work</AlertTitle>
        <AlertDescription>
          Class Teachers submit and check achievements for their students. Some
          achievements need a second check by a different authorised staff
          member. Verification awards bounded points into the student ledger;
          the category policy controls its Participation &amp; Growth
          contribution.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      {teacher && teachingQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-56 animate-pulse rounded-lg bg-muted" />
          <div className="h-72 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : null}
      {teacher && teachingQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Your class details could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              {getTenantTeachingErrorMessage(teachingQuery.error)} Achievement
              submission and review will be available once your class details
              reload.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => teachingQuery.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {teacher && teachingQuery.isSuccess && classes.length ? (
        <>
          {canSubmitTenantAchievement(tenantContext) ? (
            <TenantAchievementSubmissionForm
              classes={classes}
              onSubmitted={setNotice}
            />
          ) : (
            <Alert>
              <Award className="h-4 w-4" />
              <AlertTitle>You can review but not submit</AlertTitle>
              <AlertDescription>
                You can continue reviewing achievements. Ask a school
                administrator if you also need to submit them.
              </AlertDescription>
            </Alert>
          )}
          <TenantAchievementQueue
            tenantContext={tenantContext}
            classes={classes}
            admin={false}
            onReview={(achievement, action) =>
              setPendingReview({ achievement, action })
            }
          />
        </>
      ) : null}

      {admin ? (
        <TenantAchievementQueue
          tenantContext={tenantContext}
          classes={[]}
          admin
          onReview={(achievement, action) =>
            setPendingReview({ achievement, action })
          }
        />
      ) : null}

      <TenantAchievementReviewDialog
        achievement={pendingReview?.achievement || null}
        action={pendingReview?.action || null}
        onOpenChange={(open) => {
          if (!open) setPendingReview(null);
        }}
        onCompleted={(nextNotice) => {
          setNotice(nextNotice);
          setPendingReview(null);
        }}
      />
    </div>
  );
};

const TenantAchievements = () => {
  const { tenantContext } = useOutletContext();
  if (!hasTenantAchievementAuthority(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantAchievementsContent tenantContext={tenantContext} />;
};

export default TenantAchievements;
