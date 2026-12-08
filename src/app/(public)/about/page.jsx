import Image from "next/image";
import Link from "next/link";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";

export const metadata = {
  title: "About",
  description:
    "Why Lovely Professional University uses a governed, outcome-tagged institutional question bank.",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen text-[#0F172A] flex flex-col">
      <div className="bg-gradient-to-br from-[#111C3D] via-[#162A6E] to-[#0A1438] text-white">
        <PublicNavbar activePath="/about" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            About LPU QBank
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            Why a governed question bank, and not a folder of files?
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Built for INT257 Modern Web Application Development at Lovely
            Professional University, QBank transforms scattered exam documents
            into a shared, audited, Outcome-Based Education (OBE) asset.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="relative rounded-3xl overflow-hidden spatial-glass p-2 aspect-[16/10]">
            <div className="relative w-full h-full rounded-2xl overflow-hidden">
              <Image
                src="/images/campus-library.jpg"
                alt="University Academic Library"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-gray-900">
              Four institutional problems solved in one place
            </h2>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="spatial-glass-strong spatial-depth-hover rounded-2xl p-4">
                <strong className="text-gray-900">1. Repeated effort:</strong>{" "}
                Faculty reuse approved, version-tracked questions across
                semesters instead of authoring from scratch.
              </li>
              <li className="spatial-glass-strong spatial-depth-hover rounded-2xl p-4">
                <strong className="text-gray-900">2. Scattered storage:</strong>{" "}
                All 6 question types (MCQ, Short, Long, True/False, Match, Code)
                live in a searchable institutional repository.
              </li>
              <li className="spatial-glass-strong spatial-depth-hover rounded-2xl p-4">
                <strong className="text-gray-900">3. Unbalanced papers:</strong>{" "}
                Blueprints enforce exact Course Outcome, Bloom Level, and
                Difficulty balance before HoD approval.
              </li>
              <li className="spatial-glass-strong spatial-depth-hover rounded-2xl p-4">
                <strong className="text-gray-900">4. Zero item feedback:</strong>{" "}
                Post-exam Item Analysis calculates Difficulty Index,
                Discrimination, and KR-20 reliability automatically.
              </li>
            </ul>
            <div className="pt-2 flex gap-3">
              <Link
                href="/features"
                className="spatial-pill px-5 py-2 rounded-full bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF]"
              >
                Explore features
              </Link>
              <Link
                href="/login"
                className="spatial-pill px-5 py-2 rounded-full spatial-glass-strong text-sm font-medium text-gray-800"
              >
                Sign in to portal
              </Link>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter showContact={false} />
    </div>
  );
}
