import Image from "next/image";
import Link from "next/link";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";

export const metadata = {
  title: "How it works",
  description:
    "Five-step institutional examination lifecycle from question authoring to item analysis.",
};

const STEPS = [
  {
    num: "01",
    title: "Capture & Tag",
    role: "Faculty",
    img: "/images/feature-question-bank.jpg",
    summary:
      "Faculty author MCQ, Short, Long, True/False, Match, or Code questions or bulk-import via CSV. Every item requires Course Outcome, Bloom Level, Difficulty, and Topic before submission.",
  },
  {
    num: "02",
    title: "Moderate & Version",
    role: "Moderator",
    img: "/images/quality-moderation.jpg",
    summary:
      "Moderators inspect pending items, check tag accuracy, compare version diffs, and approve or request changes. Only Approved questions can enter examination papers.",
  },
  {
    num: "03",
    title: "Blueprint & Generate",
    role: "Faculty & HoD",
    img: "/images/feature-blueprint.jpg",
    summary:
      "Faculty configure a marks & CO blueprint, verify bank availability, and generate Set A, B, and C papers with repeat avoidance. HoD reviews and signs off before scheduling.",
  },
  {
    num: "04",
    title: "Deliver & Auto-Evaluate",
    role: "Student & System",
    img: "/images/feature-online-test.jpg",
    summary:
      "Students attempt timed exams with live countdown, question palette, auto-save, and code test cases. Objective and code items auto-score immediately; subjective answers support rubric grading.",
  },
  {
    num: "05",
    title: "Analyse & Improve",
    role: "HoD & Faculty",
    img: "/images/quality-analytics.jpg",
    summary:
      "Item Analysis computes Difficulty Index, Discrimination, Distractor bias, and KR-20 reliability, flagging problematic items back to the moderation queue.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen text-[#0F172A] flex flex-col">
      <div className="bg-gradient-to-br from-[#111C3D] via-[#162A6E] to-[#0A1438] text-white">
        <PublicNavbar activePath="/how-it-works" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            End-to-End Examination Workflow
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">How it works</h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Five connected stages ensure every question is vetted, every paper
            is balanced, and every exam generates actionable evidence.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-7">
        {STEPS.map((step) => (
          <div
            key={step.num}
            className="spatial-glass-strong spatial-depth-hover rounded-3xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
          >
            <div className="md:col-span-4 relative rounded-2xl overflow-hidden aspect-[16/10] border border-white/60">
              <Image
                src={step.img}
                alt={step.title}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className="object-cover"
              />
            </div>
            <div className="md:col-span-8 space-y-2">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-0.5 rounded-full bg-[#162A6E] text-white text-xs font-bold">
                  Step {step.num}
                </span>
                <span className="text-xs font-medium text-gray-500">
                  Owner: {step.role}
                </span>
              </div>
              <h2 className="text-xl font-bold text-gray-900">{step.title}</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                {step.summary}
              </p>
            </div>
          </div>
        ))}

        <div className="text-center pt-4">
          <Link
            href="/login"
            className="inline-flex px-6 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium"
          >
            Try the workflow in QBank
          </Link>
        </div>
      </main>

      <PublicFooter showContact={false} />
    </div>
  );
}
