import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import {
  ArrowRight,
  BrainCircuit,
  FileText,
  GalleryVerticalEnd,
  KeyRound,
  Target,
} from "lucide-react";
import { Link } from "react-router-dom";

const capabilities = [
  {
    icon: Target,
    title: "Your Growth",
    description:
      "See your own progress clearly, without rankings or peer comparisons.",
    tone: "border-emerald-200 bg-emerald-50/80",
    iconTone: "bg-emerald-200/80 text-emerald-800",
  },
  {
    icon: BrainCircuit,
    title: "Spark and Echo",
    description:
      "Take part in daily prompts and share meaningful reflections with your school.",
    tone: "border-amber-200 bg-amber-50/80",
    iconTone: "bg-amber-200/80 text-amber-800",
  },
  {
    icon: GalleryVerticalEnd,
    title: "School Wall",
    description:
      "Explore moderated stories, achievements, and reflections from your community.",
    tone: "border-rose-200 bg-rose-50/80",
    iconTone: "bg-rose-200/80 text-rose-800",
  },
  {
    icon: FileText,
    title: "Learning and support",
    description:
      "Reach quizzes, resources, school updates, and the anonymous Drop channel.",
    tone: "border-sky-200 bg-sky-50/80",
    iconTone: "bg-sky-200/80 text-sky-800",
  },
];

const LandingPage = () => (
  <main className="relative min-h-screen">
    <section className="relative z-10 overflow-hidden px-4 pb-20 pt-32 sm:px-6 lg:px-8">
      <div className="absolute -left-16 top-28 size-52 rounded-full bg-[#f5bf74]/30 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-16 top-12 size-64 rounded-full bg-[#76cfb5]/25 blur-3xl" aria-hidden="true" />
      <div className="container mx-auto max-w-4xl text-center">
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#e8b7be] bg-[#fbe8e5] px-3 py-1 text-sm font-medium text-[#9a334f]">
          <KeyRound className="size-4" aria-hidden="true" />
          School-issued student access
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-[#302638] sm:text-5xl lg:text-6xl">
          Your school day, with more color and less clutter
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
          EduSphere brings your Growth, Spark, Echo, School Wall, learning, and
          support tools into one focused student experience.
        </p>
        <Button asChild size="lg" className="mt-9 rounded-full px-7">
          <Link to={routes.AUTH.LOGIN}>
            Student sign in
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>

    <section className="relative z-10 border-y border-[#e4d8cc] bg-[#fffaf4]/85 px-4 py-16 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-6xl">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map(({ icon: Icon, title, description, tone, iconTone }) => (
            <article
              key={title}
              className={`rounded-2xl border p-6 shadow-sm transition-transform hover:-translate-y-1 ${tone}`}
            >
              <div className={`flex size-11 items-center justify-center rounded-xl ${iconTone}`}>
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-gray-950">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="relative z-10 px-4 py-16 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-3xl rounded-3xl border border-[#d8c4d6] bg-[#efe2ec] p-8 text-center sm:p-12">
        <h2 className="text-2xl font-semibold text-gray-950 sm:text-3xl">
          Have a school-issued account?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Use the email and password supplied by your school. Temporary
          passwords must be replaced before the dashboard opens.
        </p>
        <Button asChild className="mt-7">
          <Link to={routes.AUTH.LOGIN}>Continue to sign in</Link>
        </Button>
      </div>
    </section>
  </main>
);

export default LandingPage;
