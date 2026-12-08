import Image from "next/image";
import Link from "next/link";
import prisma from "@/lib/prisma";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";

export const revalidate = 60; // INT257 Unit II: Incremental Static Regeneration (ISR)

export const metadata = {
  title: "LPU QBank — Assessment Built on a Governed Question Bank",
  description:
    "Institutional Question Bank, Blueprint-Driven Paper Generation and Online Assessment Platform for Lovely Professional University.",
};

export default async function LandingPage() {
  let approvedCount = 16;
  let courseCount = 3;
  let assessmentCount = 4;
  try {
    [approvedCount, courseCount, assessmentCount] = await Promise.all([
      prisma.question.count({ where: { status: "APPROVED" } }),
      prisma.course.count(),
      prisma.assessment.count(),
    ]);
  } catch {}

  return (
    <div className="min-h-screen text-[#0F172A]">
      {/* Dark Spatial Hero Section with Floating Glass Navigation */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#162A6E] to-[#0A1438] text-white">
        <div
          aria-hidden="true"
          className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-blue-500/20 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-1/5 w-80 h-80 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none"
        />
        <PublicNavbar activePath="/" />

        <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-14 pb-12 text-center">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight text-white">
            Assessment built on a
            <br />
            governed question bank
          </h1>
          <p className="mt-4 max-w-xl mx-auto text-sm sm:text-base text-slate-200/90 leading-relaxed">
            Tag every question once by outcome, Bloom level, difficulty and
            topic. Generate balanced papers from a blueprint. Deliver, evaluate
            and analyse online.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/contact"
              className="spatial-pill px-6 py-2.5 rounded-full bg-white/10 border border-white/35 text-white text-sm font-medium hover:bg-white/20"
            >
              Request a demo
            </Link>
            <Link
              href="/login"
              className="spatial-pill px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] border border-blue-300/40 text-white text-sm font-medium"
            >
              Open workspace
            </Link>
          </div>
        </section>

        {/* 3-Column Floating Spatial Glass Hero Strip */}
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pb-8">
          <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_20px_50px_-15px_rgba(0,0,0,0.4)] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/15 text-center">
            <div className="py-5 px-4">
              <p className="text-sm font-semibold text-white">Governed bank</p>
              <p className="text-xs text-slate-300 mt-1">
                Every question tagged, moderated and versioned ({approvedCount}{" "}
                approved)
              </p>
            </div>
            <div className="py-5 px-4">
              <p className="text-sm font-semibold text-white">
                Blueprint papers
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Balanced across outcomes and Bloom levels ({courseCount} active
                courses)
              </p>
            </div>
            <div className="py-5 px-4">
              <p className="text-sm font-semibold text-white">
                Online assessment
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Auto-evaluated, then analysed for quality ({assessmentCount}{" "}
                assessments)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Why a question bank */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-snug">
              Why a question bank, and not a folder of files?
            </h2>
            <p className="mt-4 text-sm sm:text-base text-gray-600 leading-relaxed">
              Questions are written from scratch for every exam, stored in
              personal locations, poorly balanced across outcomes and Bloom
              levels, and rarely analysed once used. QBank turns them into a
              shared, quality-controlled institutional asset.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/how-it-works"
                className="inline-flex items-center px-5 py-2 rounded-full border border-gray-800 text-xs sm:text-sm font-medium text-gray-900 hover:bg-gray-900 hover:text-white transition-colors"
              >
                See how it works
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center px-5 py-2 rounded-full border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-white transition-colors"
              >
                Read more about QBank
              </Link>
            </div>
          </div>
          <div className="relative rounded-3xl overflow-hidden spatial-glass p-2 aspect-[16/10]">
            <div className="relative w-full h-full rounded-2xl overflow-hidden">
              <Image
                src="/images/campus-library.jpg"
                alt="Lovely Professional University Library & Study Hall"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/55 border border-white/20 text-[10px] font-semibold tracking-wider uppercase text-white backdrop-blur-md">
                Campus · Library &amp; Study Hall
              </span>
            </div>
          </div>
        </div>

        {/* Four problems. One connected platform. */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start pt-4 border-t border-gray-200/80">
          <div className="md:col-span-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-tight">
              Four problems.
              <br />
              One connected platform.
            </h2>
          </div>
          <div className="md:col-span-7 space-y-8">
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              Repeated effort, scattered storage, unbalanced papers and no
              feedback on question quality, each addressed by a step in one
              workflow.
            </p>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-gray-900">
                  4
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  mandatory tags on every question
                </p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-gray-900">
                  5
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  role-based workspaces
                </p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-gray-900">
                  3
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  scoring modes: objective, code, rubric
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: What the platform does (Spatial Navy Band) */}
      <section className="spatial-glass-dark text-white py-16 border-y border-white/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold">
              What the platform does
            </h2>
            <p className="text-sm text-slate-200/85 mt-2">
              From authoring a question to analysing how it performed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              href="/features#question-bank"
              className="group spatial-glass-strong spatial-depth-hover rounded-3xl overflow-hidden text-gray-900 flex flex-col"
            >
              <div className="h-44 relative overflow-hidden bg-[#CFC8B6]">
                <Image
                  src="/images/feature-question-bank.jpg"
                  alt="Tagged Question Bank workspace"
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 text-[10px] font-bold tracking-wider uppercase text-white">
                  QUESTION BANK
                </span>
              </div>
              <div className="p-6 flex-1">
                <h3 className="text-base font-bold text-gray-900 group-hover:text-[#1D4ED8]">
                  Tagged question bank
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-2 leading-relaxed">
                  Questions carry course outcome, Bloom level, difficulty and
                  topic. Filter, search, import and reuse across courses and
                  years.
                </p>
              </div>
            </Link>

            <Link
              href="/features#blueprints"
              className="group spatial-glass-strong spatial-depth-hover rounded-3xl overflow-hidden text-gray-900 flex flex-col"
            >
              <div className="h-44 relative overflow-hidden bg-[#4D4738]">
                <Image
                  src="/images/feature-blueprint.jpg"
                  alt="Blueprint-driven examination paper workspace"
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 text-[10px] font-bold tracking-wider uppercase text-white">
                  BLUEPRINT
                </span>
              </div>
              <div className="p-6 flex-1">
                <h3 className="text-base font-bold text-gray-900 group-hover:text-[#1D4ED8]">
                  Blueprint-driven papers
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-2 leading-relaxed">
                  Define the balance once. The system selects approved questions
                  that fit, with coverage checks, alternate sets and answer
                  keys.
                </p>
              </div>
            </Link>

            <Link
              href="/features#online-assessment"
              className="group spatial-glass-strong spatial-depth-hover rounded-3xl overflow-hidden text-gray-900 flex flex-col"
            >
              <div className="h-44 relative overflow-hidden bg-[#CFC8B6]">
                <Image
                  src="/images/feature-online-test.jpg"
                  alt="Online examination delivery hall"
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 text-[10px] font-bold tracking-wider uppercase text-white">
                  ONLINE TEST
                </span>
              </div>
              <div className="p-6 flex-1">
                <h3 className="text-base font-bold text-gray-900 group-hover:text-[#1D4ED8]">
                  Online assessment
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-2 leading-relaxed">
                  Timed delivery with auto-save, shuffled order, instant scoring
                  for objective and code questions, and rubric marking for the
                  rest.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Section 4: How it works + Quality + Roles */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
        {/* How it works */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              How it works
            </h2>
            <Link
              href="/how-it-works"
              className="text-xs sm:text-sm font-medium text-[#1D4ED8] hover:underline"
            >
              Explore full workflow →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              {
                num: "01",
                title: "Capture",
                desc: "Faculty author or import questions with all four tags.",
              },
              {
                num: "02",
                title: "Moderate",
                desc: "Reviewers comment, edit and approve with full version history.",
              },
              {
                num: "03",
                title: "Generate",
                desc: "A blueprint selects a balanced paper; HoD approves it.",
              },
              {
                num: "04",
                title: "Assess",
                desc: "Students attempt online; answers are evaluated automatically.",
              },
              {
                num: "05",
                title: "Improve",
                desc: "Item analysis flags weak questions and feeds the bank.",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="border-t-2 border-[#162A6E] pt-3 space-y-1.5"
              >
                <p className="text-[11px] font-bold text-[#1D4ED8]">
                  {step.num}
                </p>
                <h3 className="text-sm font-bold text-gray-900">
                  {step.title}
                </h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Quality, built into the loop */}
        <div>
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Quality, built into the loop
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1.5">
              Governance before a paper is set, and evidence after it is taken.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="spatial-glass-strong spatial-depth-hover rounded-3xl p-4 space-y-4">
              <div className="h-52 rounded-2xl relative overflow-hidden bg-[#DCD6C4]">
                <Image
                  src="/images/quality-moderation.jpg"
                  alt="Faculty and Moderator reviewing exam papers"
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <span className="absolute bottom-3 left-3 text-[10px] font-bold tracking-wider uppercase text-white">
                  MODERATION WORKSPACE
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-1">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Moderation &amp; approval
                  </h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Review queue, comments, versions and audit trail.
                  </p>
                </div>
                <Link
                  href="/features#moderation"
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50 shrink-0"
                >
                  Learn more
                </Link>
              </div>
            </div>

            <div className="spatial-glass-strong spatial-depth-hover rounded-3xl p-4 space-y-4">
              <div className="h-52 rounded-2xl relative overflow-hidden bg-[#423D30]">
                <Image
                  src="/images/quality-analytics.jpg"
                  alt="Item Analysis & Outcome Attainment Dashboard"
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <span className="absolute bottom-3 left-3 text-[10px] font-bold tracking-wider uppercase text-white">
                  ITEM ANALYSIS DASHBOARD
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-1">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Item analysis
                  </h3>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Difficulty, discrimination and outcome attainment.
                  </p>
                </div>
                <Link
                  href="/features#item-analysis"
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50 shrink-0"
                >
                  Learn more
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* A workspace for every role */}
        <div>
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              A workspace for every role
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1.5">
              Admin, HoD, Faculty, Moderator and Student each see only what they
              need.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                href: "/roles#faculty",
                img: "/images/role-faculty.jpg",
                alt: "Faculty authoring questions",
                caption: "FACULTY · AUTHOR, BLUEPRINT, SCHEDULE",
                desc: "Author tagged questions, compose CO-balanced blueprints, and schedule exams.",
              },
              {
                href: "/roles#moderator-hod",
                img: "/images/role-hod-moderator.jpg",
                alt: "Moderator and HoD reviewing exam papers",
                caption: "MODERATOR & HOD · REVIEW AND APPROVE",
                desc: "Verify Bloom tags, inspect version diffs, and sign off final exam papers.",
              },
              {
                href: "/roles#admin",
                img: "/images/role-admin.jpg",
                alt: "Admin managing courses and users",
                caption: "ADMIN · COURSES, OUTCOMES, USERS",
                desc: "Manage courses, course outcomes, user onboarding, and audit logs.",
              },
              {
                href: "/roles#student",
                img: "/images/role-student.jpg",
                alt: "Student taking assessment and checking results",
                caption: "STUDENT · ATTEMPT AND RESULTS",
                desc: "Attempt timed online assessments with auto-save and review CO-wise results.",
              },
            ].map((card) => (
              <Link
                key={card.caption}
                href={card.href}
                className="group rounded-2xl overflow-hidden relative h-52 flex flex-col justify-end border border-gray-200 hover:shadow-md transition-shadow"
              >
                <Image
                  src={card.img}
                  alt={card.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E1E52]/90 via-[#0E1E52]/35 to-transparent" />
                <div className="relative z-10 p-5 text-white space-y-1">
                  <p className="text-xs text-blue-100">{card.desc}</p>
                  <p className="text-[11px] font-bold tracking-wider uppercase text-white group-hover:text-blue-300">
                    {card.caption} →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Strip */}
      <div className="spatial-glass-dark text-white border-t border-b border-white/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="space-y-3">
            <div className="text-amber-400 text-sm tracking-widest">★★★★★</div>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              &ldquo;Generating balanced Set A, B, and C papers against CO1–CO4
              blueprints reduced our mid-semester preparation time from days to
              minutes.&rdquo;
            </p>
            <p className="text-xs text-slate-300">
              Prof. Ananya Verma, School of Computer Science &amp; Engineering
            </p>
          </div>
          <div className="space-y-3">
            <div className="text-amber-400 text-sm tracking-widest">★★★★★</div>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              &ldquo;Post-exam item analysis immediately flags weak distractors
              and tells students which Course Outcomes need practice.&rdquo;
            </p>
            <p className="text-xs text-slate-300">
              Dr. Gurpreet Singh, Head of Department
            </p>
          </div>
        </div>
      </div>

      <PublicFooter showContact />
    </div>
  );
}
