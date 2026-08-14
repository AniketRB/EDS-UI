import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Activity,
  Award,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Flame,
  GraduationCap,
  Hash,
  Heart,
  Mail,
  Medal,
  MessageCircle,
  Phone,
  RefreshCw,
  School,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UserRound,
} from "lucide-react";
import PropTypes from "prop-types";

const dateOnlyFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const formatDateOnly = (value) =>
  value ? dateOnlyFormatter.format(new Date(value)) : "Not provided";

const formatScore = (value) =>
  value === null ? "Not available" : `${value.toFixed(2)} / 5`;

const ProfileFact = ({ icon: Icon, label, value }) => (
  <div className="profile-fact flex min-w-0 max-w-full items-start gap-3 overflow-hidden p-4">
    <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium [overflow-wrap:anywhere]">
        {value || "Not provided"}
      </p>
    </div>
  </div>
);

ProfileFact.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.node,
};

const SummaryCard = ({ icon: Icon, title, value, detail, children }) => (
  <Card className="profile-stat">
    <CardContent className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </p>
          <p className="mt-1 text-xl font-semibold">{value}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {detail}
          </p>
        </div>
      </div>
      {children ? <div className="mt-4 border-t pt-4">{children}</div> : null}
    </CardContent>
  </Card>
);

SummaryCard.propTypes = {
  icon: PropTypes.elementType.isRequired,
  title: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired,
  detail: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const PersonalOrbit = ({ growth, spark, activityCounts }) => {
  const score = growth.currentScore ? Math.round((growth.currentScore / 5) * 100) : 0;
  const activity = activityCounts.quizAttempts + activityCounts.sparkResponses + activityCounts.echoes;
  return (
    <section className="personal-orbit" aria-labelledby="personal-orbit-title">
      <div>
        <p className="student-kicker">My constellation</p>
        <h2 id="personal-orbit-title">See the learner you&apos;re becoming.</h2>
        <p>Your own progress signals, gathered in one place without rankings or peer comparison.</p>
      </div>
      <div className="personal-orbit__visual" role="img" aria-label={`Growth ${score} percent, Spark streak ${spark.currentStreak} days, ${activity} activities`}>
        <div className="orbit-ring" style={{ "--orbit": `${score * 3.6}deg` }}><strong>{score || "—"}</strong><span>Growth</span></div>
        <div className="orbit-chip orbit-chip--spark"><Flame aria-hidden="true" /><strong>{spark.currentStreak}</strong><span>day streak</span></div>
        <div className="orbit-chip orbit-chip--activity"><Activity aria-hidden="true" /><strong>{activity}</strong><span>activities</span></div>
      </div>
    </section>
  );
};

PersonalOrbit.propTypes = {
  growth: PropTypes.object.isRequired,
  spark: PropTypes.object.isRequired,
  activityCounts: PropTypes.object.isRequired,
};

const VerifiedPortfolio = ({ achievements }) => (
  <Card>
    <CardHeader>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div>
          <CardTitle>
            <h2>Verified portfolio</h2>
          </CardTitle>
          <CardDescription className="mt-1 leading-5">
            Only achievements already verified by your school appear here.
          </CardDescription>
        </div>
      </div>
    </CardHeader>
    <CardContent>
      {achievements.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {achievements.map((achievement) => (
            <article
              key={achievement.id}
              className="rounded-xl border bg-slate-50 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="outline">{achievement.category}</Badge>
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />{" "}
                  Verified
                </span>
              </div>
              <h3 className="mt-3 font-semibold text-slate-950">
                {achievement.title}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Verified{" "}
                {dateTimeFormatter.format(new Date(achievement.verifiedAt))}
              </p>
              {achievement.description ? (
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">
                  {achievement.description}
                </p>
              ) : null}
              {achievement.evidenceUrl ? (
                <a
                  href={achievement.evidenceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  Open HTTPS evidence{" "}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center">
          <Trophy
            className="mx-auto size-9 text-muted-foreground"
            aria-hidden="true"
          />
          <h3 className="mt-3 font-semibold">No verified achievements yet</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Evidence-backed achievements will move here after school
            verification.
          </p>
        </div>
      )}
    </CardContent>
  </Card>
);

VerifiedPortfolio.propTypes = {
  achievements: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      category: PropTypes.string.isRequired,
      description: PropTypes.string,
      evidenceUrl: PropTypes.string,
      verifiedAt: PropTypes.string.isRequired,
    }),
  ).isRequired,
};

const BadgeCollection = ({ badges }) => (
  <Card>
    <CardHeader>
      <CardTitle>
        <h2>My badges</h2>
      </CardTitle>
      <CardDescription>Milestones awarded to your own profile.</CardDescription>
    </CardHeader>
    <CardContent>
      {badges.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {badges.map((badge) => (
            <article
              key={badge.id}
              className="flex items-start gap-3 rounded-xl border bg-amber-50 p-4"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Award className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold text-amber-950">{badge.label}</h3>
                <p className="mt-1 text-xs text-amber-800">
                  Earned {dateTimeFormatter.format(new Date(badge.earnedAt))}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {badge.permanent ? (
                    <Badge variant="warning">Permanent</Badge>
                  ) : null}
                  <Badge variant="outline">
                    {badge.visibility.toLowerCase()}
                  </Badge>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-slate-50 p-6 text-center text-sm text-muted-foreground">
          Your earned badges will appear here.
        </div>
      )}
    </CardContent>
  </Card>
);

BadgeCollection.propTypes = {
  badges: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      visibility: PropTypes.oneOf(["PRIVATE", "SCHOOL", "PUBLIC"]).isRequired,
      permanent: PropTypes.bool.isRequired,
      earnedAt: PropTypes.string.isRequired,
    }),
  ).isRequired,
};

const ActivityTimeline = ({ items }) => (
  <Card>
    <CardHeader>
      <CardTitle>
        <h2>Recent activity</h2>
      </CardTitle>
      <CardDescription>
        Up to 50 neutral milestones from your own activity. Private behavior
        records are excluded.
      </CardDescription>
    </CardHeader>
    <CardContent>
      {items.length ? (
        <ol className="space-y-3" aria-label="Recent student activity">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-xl border bg-slate-50 p-4"
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-primary shadow-sm">
                <Activity className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.scope}
                  {item.growthDimension
                    ? ` · Growth dimension ${item.growthDimension}`
                    : ""}
                </p>
                <time
                  className="mt-1 block text-xs text-muted-foreground"
                  dateTime={item.occurredAt}
                >
                  {dateTimeFormatter.format(new Date(item.occurredAt))}
                </time>
              </div>
              {item.points !== 0 ? (
                <Badge variant={item.points > 0 ? "success" : "secondary"}>
                  {item.points > 0 ? "+" : ""}
                  {item.points} points
                </Badge>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <div className="rounded-xl border border-dashed bg-slate-50 p-6 text-center text-sm text-muted-foreground">
          No allowlisted activity has been recorded yet.
        </div>
      )}
    </CardContent>
  </Card>
);

ActivityTimeline.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      occurredAt: PropTypes.string.isRequired,
      points: PropTypes.number.isRequired,
      scope: PropTypes.string.isRequired,
      growthDimension: PropTypes.string,
    }),
  ).isRequired,
};

const StudentProfileOverview = ({
  data,
  roleNames,
  onRefresh,
  isRefreshing,
  resumeAction,
  editAction,
  activeSection,
  navigation,
}) => {
  const { profile, school, enrollment, growth, spark, activityCounts } = data;
  return (
    <>
      <section className="profile-hero min-w-0 max-w-full overflow-hidden p-4 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <Avatar className="size-16 shrink-0 border-4 border-white/20 bg-white/10 text-lg sm:size-20 sm:text-xl">
              {profile.avatarUrl ? (
                <AvatarImage
                  src={profile.avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                />
              ) : null}
              <AvatarFallback className="bg-white/10 text-white">
                {initials(profile.fullName) || <UserRound aria-hidden="true" />}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#f4d8c2]">
                My profile
              </p>
              <h1 className="mt-1 break-words text-2xl font-semibold sm:text-3xl">
                {profile.fullName}
              </h1>
              <p className="mt-2 break-words text-sm text-[#f8e7da] [overflow-wrap:anywhere]">
                {school.name}
                {enrollment ? ` · ${enrollment.classSection.displayName}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(roleNames.length ? roleNames : ["Student"]).map((role) => (
                  <Badge
                    key={role}
                    className="border-white/20 bg-white/10 text-white hover:bg-white/10"
                  >
                    {role}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="flex w-full min-w-0 max-w-md flex-col items-start gap-3 rounded-xl border border-white/20 bg-white/10 p-4 text-sm leading-6 backdrop-blur lg:w-auto">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 size-5 shrink-0 text-[#f4d8c2]"
                aria-hidden="true"
              />
              <p>
                This is your own school profile. It contains no peer identities,
                rankings, class comparisons, or private behavior records.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw aria-hidden="true" />{" "}
              {isRefreshing ? "Refreshing..." : "Refresh profile"}
            </Button>
          </div>
        </div>
      </section>

      {navigation}

      <section
        id="student-profile-section"
        role="tabpanel"
        aria-label={`${activeSection} profile section`}
        className="min-w-0 max-w-full space-y-6"
      >
        {activeSection === "overview" ? (
          <>
            <PersonalOrbit growth={growth} spark={spark} activityCounts={activityCounts} />
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Identity & contact</h2>
                </CardTitle>
                <CardDescription>
                  Official identity plus the contact details you can maintain.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <ProfileFact icon={Mail} label="Email" value={profile.email} />
                <ProfileFact icon={Phone} label="Phone" value={profile.phone} />
                <ProfileFact
                  icon={CheckCircle2}
                  label="Account status"
                  value={profile.status}
                />
                <ProfileFact
                  icon={School}
                  label="School"
                  value={`${school.name} · ${school.status}`}
                />
                <ProfileFact
                  icon={Hash}
                  label="Admission number"
                  value={profile.admissionNo}
                />
                <ProfileFact
                  icon={CalendarDays}
                  label="Date of birth"
                  value={formatDateOnly(profile.dateOfBirth)}
                />
                <ProfileFact
                  icon={UserRound}
                  label="Gender"
                  value={profile.gender?.replaceAll("_", " ").toLowerCase()}
                />
                <ProfileFact
                  icon={UserRound}
                  label="Guardian"
                  value={profile.guardianName}
                />
                <ProfileFact
                  icon={Phone}
                  label="Guardian phone"
                  value={profile.guardianPhone}
                />
                <ProfileFact
                  icon={School}
                  label="School timezone"
                  value={school.timezone}
                />
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Current enrollment</h2>
                  </CardTitle>
                  <CardDescription>
                    Your currently assigned academic class.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {enrollment ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ProfileFact
                        icon={GraduationCap}
                        label="Class"
                        value={enrollment.classSection.displayName}
                      />
                      <ProfileFact
                        icon={CalendarDays}
                        label="Academic year"
                        value={`${enrollment.academicYear.name} · ${formatDateOnly(
                          enrollment.academicYear.startsOn,
                        )} – ${formatDateOnly(enrollment.academicYear.endsOn)}`}
                      />
                      <ProfileFact
                        icon={Hash}
                        label="Enrollment roll"
                        value={enrollment.rollNo}
                      />
                      <ProfileFact
                        icon={CalendarDays}
                        label="Joined on"
                        value={formatDateOnly(enrollment.joinedOn)}
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed bg-slate-50 p-6 text-center">
                      <GraduationCap
                        className="mx-auto size-9 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <h3 className="mt-3 font-semibold">
                        No current enrollment
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Ask your school administrator to assign your active
                        class.
                      </p>
                    </div>
                  )}
                  {enrollment && resumeAction ? resumeAction : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>
                        <h2>About me</h2>
                      </CardTitle>
                      <CardDescription>
                        Your aspiration and interests from your student profile.
                      </CardDescription>
                    </div>
                    {editAction}
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <Target
                        className="size-4 text-primary"
                        aria-hidden="true"
                      />{" "}
                      Aspiration
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
                      {profile.aspiration ||
                        "No aspiration has been added yet."}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <Heart
                        className="size-4 text-primary"
                        aria-hidden="true"
                      />{" "}
                      Interests
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {profile.interests.length ? (
                        profile.interests.map((interest) => (
                          <Badge key={interest} variant="secondary">
                            {interest}
                          </Badge>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          No interests have been added yet.
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <section>
              <div className="mb-3">
                <h2 className="text-xl font-semibold">Progress at a glance</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your own Growth, Spark, and participation totals—without
                  comparison or ranking.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryCard
                  icon={Target}
                  title="Growth"
                  value={formatScore(growth.currentScore)}
                  detail={
                    growth.currentState || "No Growth state is available yet"
                  }
                >
                  <p className="text-xs text-muted-foreground">
                    Personal best:{" "}
                    <span className="font-semibold text-slate-800">
                      {formatScore(growth.personalBestScore)}
                    </span>
                  </p>
                </SummaryCard>
                <SummaryCard
                  icon={Trophy}
                  title="Accumulated points"
                  value={growth.accumulatedPoints.toLocaleString()}
                  detail="Updates as soon as eligible activity is recorded"
                />
                <SummaryCard
                  icon={Flame}
                  title="Spark participation"
                  value={`${spark.currentStreak} day${spark.currentStreak === 1 ? "" : "s"}`}
                  detail={`${spark.responseCount} total response${spark.responseCount === 1 ? "" : "s"}`}
                >
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>Best: {spark.bestStreak} days</span>
                    <span>
                      Last: {formatDateOnly(spark.lastParticipationDate)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Medal
                        className="size-3.5 text-amber-600"
                        aria-hidden="true"
                      />
                      Gold: {spark.goldBadgeEarned ? "Earned" : "In progress"}
                    </span>
                  </div>
                </SummaryCard>
                <SummaryCard
                  icon={Activity}
                  title="Own activity"
                  value={`${activityCounts.quizAttempts} quiz attempt${activityCounts.quizAttempts === 1 ? "" : "s"}`}
                  detail="Safe participation counts from your profile"
                >
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Sparkles className="size-3.5" aria-hidden="true" />{" "}
                      {activityCounts.sparkResponses} Spark
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="size-3.5" aria-hidden="true" />{" "}
                      {activityCounts.echoes} Echo
                    </span>
                  </div>
                </SummaryCard>
              </div>
            </section>
          </>
        ) : null}

        {activeSection === "achievements" ? (
          <>
            <VerifiedPortfolio achievements={data.achievements} />
            <BadgeCollection badges={data.badges} />
          </>
        ) : null}

        {activeSection === "activity" ? (
          <ActivityTimeline items={data.activityTimeline} />
        ) : null}
      </section>
    </>
  );
};

StudentProfileOverview.propTypes = {
  data: PropTypes.shape({
    profile: PropTypes.shape({
      fullName: PropTypes.string.isRequired,
      avatarUrl: PropTypes.string,
      email: PropTypes.string,
      phone: PropTypes.string,
      status: PropTypes.string.isRequired,
      admissionNo: PropTypes.string,
      rollNo: PropTypes.string,
      dateOfBirth: PropTypes.string,
      gender: PropTypes.string,
      guardianName: PropTypes.string,
      guardianPhone: PropTypes.string,
      aspiration: PropTypes.string,
      interests: PropTypes.arrayOf(PropTypes.string).isRequired,
    }).isRequired,
    school: PropTypes.shape({
      name: PropTypes.string.isRequired,
      timezone: PropTypes.string.isRequired,
      status: PropTypes.string.isRequired,
    }).isRequired,
    enrollment: PropTypes.object,
    growth: PropTypes.shape({
      currentScore: PropTypes.number,
      currentState: PropTypes.string,
      personalBestScore: PropTypes.number,
      accumulatedPoints: PropTypes.number.isRequired,
    }).isRequired,
    spark: PropTypes.shape({
      currentStreak: PropTypes.number.isRequired,
      bestStreak: PropTypes.number.isRequired,
      lastParticipationDate: PropTypes.string,
      responseCount: PropTypes.number.isRequired,
      goldBadgeEarned: PropTypes.bool.isRequired,
    }).isRequired,
    activityCounts: PropTypes.shape({
      quizAttempts: PropTypes.number.isRequired,
      sparkResponses: PropTypes.number.isRequired,
      echoes: PropTypes.number.isRequired,
    }).isRequired,
    achievements: PropTypes.array.isRequired,
    badges: PropTypes.array.isRequired,
    activityTimeline: PropTypes.array.isRequired,
  }).isRequired,
  roleNames: PropTypes.arrayOf(PropTypes.string).isRequired,
  onRefresh: PropTypes.func.isRequired,
  isRefreshing: PropTypes.bool.isRequired,
  resumeAction: PropTypes.node,
  editAction: PropTypes.node,
  activeSection: PropTypes.oneOf(["overview", "achievements", "activity"])
    .isRequired,
  navigation: PropTypes.node.isRequired,
};

export default StudentProfileOverview;
