import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  KeyRound,
  Megaphone,
  School,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";

const availableCapabilities = [
  {
    icon: Building2,
    title: "School setup",
    body: "Create a school workspace and guide its profile, academic structure, and feature setup.",
  },
  {
    icon: BookOpenCheck,
    title: "Academic structure",
    body: "Keep years, grades, classes, subjects, teachers, and student enrolments together.",
  },
  {
    icon: Megaphone,
    title: "School communication",
    body: "Reach the right people through announcements, inbox updates, staff notes, and The Drop.",
  },
  {
    icon: ShieldCheck,
    title: "Safe access",
    body: "Give each person only the tools their role needs and keep a clear record of important actions.",
  },
];

const operatingPrinciples = [
  "People see only the school and work connected to their role",
  "Guided forms explain what is needed before anything is submitted",
  "Clear loading, empty, success, and error states prevent uncertainty",
  "Student participation remains in its own focused student workspace",
];

const LandingPage = () => (
  <main className="overflow-hidden bg-[#f5f7fb] text-slate-950">
    <section className="relative px-4 pb-20 pt-28 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[linear-gradient(120deg,#eef2ff_0%,#f8fafc_46%,#ecfdf5_100%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div>
          <Badge variant="secondary" className="mb-5 gap-2 rounded-full px-3 py-1.5">
            <School className="h-3.5 w-3.5" />
            One connected school workspace
          </Badge>
          <h1 className="max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Run the school day with clarity and confidence
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            EduSphere brings people, teaching, communication, progress, and
            school operations into one calm, role-aware workspace.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="gap-2 rounded-xl">
              <Link to={routes.AUTH.LOGIN}>
                Sign in to EduSphere <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/85 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">
                Designed around each role
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                The right tools for the right person
              </h2>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            {[
              ["System Admin", "Create and support school workspaces."],
              ["Principal and School Admin", "Manage people, learning, communication, and oversight."],
              ["Teacher", "Plan, teach, respond, and celebrate assigned classes."],
            ].map(([role, description]) => (
              <div key={role} className="rounded-2xl border bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <UsersRound className="h-4 w-4 text-primary" />
                  <p className="font-semibold">{role}</p>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          Everything in its place
        </p>
        <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight">
          Common school tasks grouped by purpose
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {availableCapabilities.map((capability) => (
            <article key={capability.title} className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <capability.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold">{capability.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{capability.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="border-y bg-white px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            Safe by design
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">
            Each school’s information stays in its own workspace
          </h2>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            EduSphere checks a person’s school and responsibilities before showing
            tools or information. This keeps navigation simpler and protects school
            boundaries without adding extra steps for users.
          </p>
        </div>
        <div className="grid gap-3">
          {operatingPrinciples.map((principle) => (
            <div key={principle} className="flex items-start gap-3 rounded-2xl border bg-slate-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <p className="text-sm leading-6 text-slate-700">{principle}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  </main>
);

export default LandingPage;
