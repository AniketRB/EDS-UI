import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { getInitials } from "@/utils/app.utils";
import { routes } from "@/utils/nav.constant";
import {
  Bell,
  BookOpen,
  BrainCircuit,
  ChevronRight,
  FileText,
  GalleryVerticalEnd,
  HelpCircle,
  ListChecks,
  School,
  ShieldCheck,
  Target,
  Zap,
  Trophy,
  Flame,
} from "lucide-react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";

const studentActions = [
  {
    capability: "growth",
    title: "Growth",
    description:
      "Understand your own progress across the current growth cycle.",
    href: routes.FEATURES.GROWTH.url,
    icon: Target,
    tone: "border-emerald-200 bg-emerald-50/70 hover:border-emerald-300",
    iconTone: "bg-emerald-200/70 text-emerald-800",
    arrowTone: "group-hover:text-emerald-700",
  },
  {
    capability: "spark",
    title: "Spark",
    description: "Respond to today’s prompt and build a participation streak.",
    href: routes.FEATURES.SPARK.url,
    icon: BrainCircuit,
    tone: "border-amber-200 bg-amber-50/70 hover:border-amber-300",
    iconTone: "bg-amber-200/80 text-amber-800",
    arrowTone: "group-hover:text-amber-700",
  },
  {
    capability: "echo",
    title: "Echo",
    description: "Share a named reflection and follow its school review.",
    href: routes.FEATURES.ECHO.url,
    icon: BookOpen,
    tone: "border-fuchsia-200 bg-fuchsia-50/70 hover:border-fuchsia-300",
    iconTone: "bg-fuchsia-200/70 text-fuchsia-800",
    arrowTone: "group-hover:text-fuchsia-700",
  },
  {
    capability: "walls",
    title: "School Wall",
    description:
      "Explore school-approved stories, reflections, and achievements.",
    href: routes.FEATURES.WALLS.url,
    icon: GalleryVerticalEnd,
    tone: "border-rose-200 bg-rose-50/70 hover:border-rose-300",
    iconTone: "bg-rose-200/70 text-rose-800",
    arrowTone: "group-hover:text-rose-700",
  },
  {
    capability: "quizzes",
    title: "Quizzes",
    description: "See what is due, continue an attempt, or review a result.",
    href: routes.FEATURES.QUIZZES.url,
    icon: ListChecks,
    tone: "border-orange-200 bg-orange-50/70 hover:border-orange-300",
    iconTone: "bg-orange-200/70 text-orange-800",
    arrowTone: "group-hover:text-orange-700",
  },
  {
    capability: "resources",
    title: "Learning activities",
    description:
      "Complete assignments, reflections, observations, polls, and surveys.",
    href: routes.FEATURES.RESOURCES.url,
    icon: FileText,
    tone: "border-teal-200 bg-teal-50/70 hover:border-teal-300",
    iconTone: "bg-teal-200/70 text-teal-800",
    arrowTone: "group-hover:text-teal-700",
  },
  {
    capability: "notifications",
    title: "Updates",
    description: "Read important school messages and acknowledgements.",
    href: routes.NOTIFICATIONS.url,
    icon: Bell,
    tone: "border-sky-200 bg-sky-50/70 hover:border-sky-300",
    iconTone: "bg-sky-200/70 text-sky-800",
    arrowTone: "group-hover:text-sky-700",
  },
  {
    capability: "drop",
    title: "The Drop",
    description:
      "Share a concern or idea through your school’s anonymous channel.",
    href: routes.FEATURES.DROP.url,
    icon: HelpCircle,
    tone: "border-violet-200 bg-violet-50/70 hover:border-violet-300",
    iconTone: "bg-violet-200/70 text-violet-800",
    arrowTone: "group-hover:text-violet-700",
  },
];

const WorkspacePulse = ({ actions }) => {
  const total = studentActions.length;
  const available = actions.length;
  const percentage = Math.round((available / total) * 100);
  return (
    <section className="student-pulse" aria-labelledby="workspace-pulse-title">
      <div>
        <p className="student-kicker">Your workspace</p>
        <h2 id="workspace-pulse-title">{available} tools are ready today</h2>
        <p>Availability follows your school settings and permissions.</p>
      </div>
      <div className="student-pulse__visual" role="img" aria-label={`${available} of ${total} student tools available`}>
        <div className="student-pulse__ring" style={{ "--pulse": `${percentage * 3.6}deg` }}>
          <strong>{available}</strong><span>of {total}</span>
        </div>
        <div className="student-pulse__bars">
          {studentActions.map((action) => (
            <span key={action.capability} className={actions.some((item) => item.capability === action.capability) ? "is-ready" : ""} title={action.title} />
          ))}
        </div>
      </div>
    </section>
  );
};

const DemoMomentum = () => (
  <section className="momentum-board" aria-labelledby="momentum-title">
    <div className="momentum-board__intro">
      <span className="demo-pill">Demo preview</span>
      <p className="student-kicker">Today&apos;s momentum</p>
      <h2 id="momentum-title">Small wins become a streak.</h2>
      <p>Try one quick activity, reflect once, and keep your learning moving.</p>
      <div className="momentum-board__stats">
        <span><Flame aria-hidden="true" /><strong>6</strong> day streak</span>
        <span><Trophy aria-hidden="true" /><strong>240</strong> points</span>
      </div>
    </div>
    <div className="quest-track" aria-label="Sample daily quest progress">
      {[
        ["Spark", 100, "Done"],
        ["Quiz", 68, "2 of 3"],
        ["Reflect", 34, "Next"],
      ].map(([label, progress, status]) => (
        <div className="quest-track__row" key={label}>
          <span><Zap aria-hidden="true" />{label}</span>
          <i><b style={{ width: `${progress}%` }} /></i>
          <strong>{status}</strong>
        </div>
      ))}
    </div>
  </section>
);

const Overview = () => {
  const { context, capability } = useSchoolContext();
  const { school, user } = context;
  const availableActions = studentActions.filter(
    (action) => capability(action.capability).available,
  );

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="student-hero student-hero--home p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#f7c4b7]">{school.name}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Hi, {user.fullName?.split(" ")[0] || "Student"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#f8eee6] sm:text-base">
              Grow, reflect, participate, and keep up with school in one place.
            </p>
          </div>
          <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 p-2 ring-1 ring-white/25">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={`${school.name} logo`}
                className="size-full object-contain"
              />
            ) : (
              <School className="size-8" aria-hidden="true" />
            )}
          </div>
        </div>
      </section>

      <WorkspacePulse actions={availableActions} />

      {school.slug === "ballarpur-public-school" ? <DemoMomentum /> : null}

      <section aria-labelledby="student-actions-title">
        <div>
          <h2
            id="student-actions-title"
            className="text-xl font-semibold text-gray-950"
          >
            What do you need today?
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Only tools available to your student account are shown.
          </p>
        </div>

        {availableActions.length ? (
          <div className="student-action-list mt-4">
            {availableActions.map(({ icon: Icon, ...action }) => (
              <Link
                key={action.capability}
                to={action.href}
                className="student-action-row group flex items-start gap-4 py-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${action.iconTone}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-gray-950">
                      {action.title}
                    </span>
                    <ChevronRight
                      className={`size-5 text-gray-400 transition group-hover:translate-x-0.5 ${action.arrowTone}`}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="mt-2 block text-sm leading-6 text-gray-600">
                    {action.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border bg-[#fffaf4] p-6 text-sm leading-6 text-gray-600">
            Your school has not opened any student tools yet. Check back later
            or contact your school office.
          </div>
        )}
      </section>

      <section
        aria-labelledby="account-summary-title"
        className="student-account border-t pt-5"
      >
        <h2
          id="account-summary-title"
          className="text-base font-semibold text-gray-950"
        >
          Signed in as
        </h2>
        <div className="mt-4 flex items-center gap-3">
          <Avatar className="size-11">
            <AvatarImage
              src={user.avatarUrl}
              alt={user.fullName || "Student"}
            />
            <AvatarFallback>
              {getInitials(user.fullName || "Student")}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium text-gray-950">
              {user.fullName || "Student"}
            </p>
            <p className="truncate text-sm text-gray-500">
              {user.username || user.email || school.name}
            </p>
          </div>
        </div>
        <Link
          to="/dashboard/setup/recovery"
          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-emerald-800 hover:text-emerald-950"
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          Manage password recovery
        </Link>
      </section>
    </main>
  );
};

export default Overview;

WorkspacePulse.propTypes = {
  actions: PropTypes.arrayOf(PropTypes.object).isRequired,
};
