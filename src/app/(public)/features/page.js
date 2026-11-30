import Image from "next/image";
import Link from "next/link";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";

export const metadata = {
  title: "Features",
  description:
    "Explore Tagged Question Bank, Blueprint Paper Generation, Moderation Queue, Online Assessment, and Item Analysis.",
};

const FEATURE_BLOCKS = [
  {
    id: "question-bank",
    tag: "QUESTION BANK",
    title: "Outcome-tagged institutional Question Bank",
    desc: "Every question carries mandatory tags: Course Outcome (CO), Bloom's Taxonomy level, Difficulty, and Topic. Supports MCQ, Short Answer, Long Answer, True/False, Match, and Code questions with hidden test cases, CSV import/export, bulk tagging, and live duplicate detection.",
    img: "/images/feature-question-bank.jpg",
    ctaHref: "/login?role=FACULTY",
    ctaLabel: "Open as Faculty",
  },
  {
    id: "blueprints",
    tag: "BLUEPRINT ENGINE",
    title: "Blueprint-driven examination paper generation",
    desc: "Define exact row requirements by CO, Bloom level, difficulty, and marks. The generator selects approved questions automatically, warns on bank shortages, builds Sets A, B, and C, avoids questions used in recent exams, and produces staff-only answer keys.",
    img: "/images/feature-blueprint.jpg",
    ctaHref: "/login?role=HOD",
    ctaLabel: "Inspect Papers as HoD",
  },
  {
    id: "moderation",
    tag: "MODERATION & APPROVAL",
    title: "Peer moderation with version diff & HoD sign-off",
    desc: "Reviewers inspect each submitted question, verify CO/Bloom/Difficulty tags, request changes with comments, compare versions side by side, and maintain a complete institutional audit trail.",
    img: "/images/quality-moderation.jpg",
    ctaHref: "/login?role=MODERATOR",
    ctaLabel: "Open Moderation Queue",
  },
  {
    id: "online-assessment",
    tag: "ONLINE ASSESSMENT",
    title: "Distraction-free timed exam delivery",
    desc: "Students attempt exams in a focused full-width workspace with live countdown timer, color-coded question palette, automatic background saving, interactive code test runner, and tab-leave monitoring.",
    img: "/images/feature-online-test.jpg",
    ctaHref: "/login?role=STUDENT",
    ctaLabel: "Preview as Student",
  },
  {
    id: "item-analysis",
    tag: "PSYCHOMETRIC ANALYTICS",
    title: "Post-exam Item Analysis & CO attainment",
    desc: "Automatically calculates Difficulty Index, Discrimination Index (top vs bottom group), MCQ distractor diagnostics, and KR-20 reliability, flagging weak questions straight back to moderation.",
    img: "/images/quality-analytics.jpg",
    ctaHref: "/login?role=HOD",
    ctaLabel: "View Analytics",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#111827] flex flex-col">
      <div className="bg-gradient-to-br from-[#202938] via-[#1B2B57] to-[#0E1E52] text-white">
        <PublicNavbar activePath="/features" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            Platform Capabilities
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            What the platform does
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            From authoring a tagged question to analysing psychometric quality
            after students complete an online assessment.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        {FEATURE_BLOCKS.map((feat, idx) => (
          <section
            id={feat.id}
            key={feat.id}
            className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div
              className={`md:col-span-6 relative rounded-xl overflow-hidden border border-gray-200 aspect-[16/10] ${
                idx % 2 === 1 ? "md:order-2" : ""
              }`}
            >
              <Image
                src={feat.img}
                alt={feat.title}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <div className="md:col-span-6 space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] text-[11px] font-bold tracking-wider uppercase">
                {feat.tag}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                {feat.title}
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                {feat.desc}
              </p>
              <div className="pt-2">
                <Link
                  href={feat.ctaHref}
                  className="inline-flex px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
                >
                  {feat.ctaLabel}
                </Link>
              </div>
            </div>
          </section>
        ))}
      </main>

      <PublicFooter showContact={false} />
    </div>
  );
}
