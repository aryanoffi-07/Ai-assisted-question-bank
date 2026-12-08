import Image from "next/image";
import Link from "next/link";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";

export const metadata = {
  title: "Roles & Workspaces",
  description:
    "Role-based workspaces for Admin, Faculty, Moderator, Head of Department, and Student.",
};

const ROLE_CARDS = [
  {
    id: "faculty",
    role: "FACULTY",
    title: "Faculty",
    subtitle: "Author, Blueprint & Schedule",
    email: "40001@edu.in",
    uniqueId: "40001",
    img: "/images/role-faculty.jpg",
    capabilities: [
      "Create & edit all 6 question types with mandatory CO/Bloom/Difficulty/Topic tags",
      "Import CSV question banks and run live duplicate checks",
      "Build CO-balanced blueprints and generate Set A/B/C papers",
      "Schedule assessments and grade subjective Short/Long responses",
    ],
  },
  {
    id: "moderator-hod",
    role: "MODERATOR",
    title: "Moderator",
    subtitle: "Review, Tag Check & Approve Questions",
    email: "1001@edu.in",
    uniqueId: "1001",
    img: "/images/quality-moderation.jpg",
    capabilities: [
      "Inspect pending questions in the Moderation queue",
      "Verify CO, Bloom Level, Difficulty, and Topic accuracy",
      "Compare version history diffs and leave author comments",
      "Approve vetted questions into the bank or return for revision",
    ],
  },
  {
    id: "hod",
    role: "HOD",
    title: "Head of Department (HoD)",
    subtitle: "Paper Sign-off & Outcome Attainment",
    email: "10001@edu.in",
    uniqueId: "10001",
    img: "/images/role-hod-moderator.jpg",
    capabilities: [
      "Review generated examination papers against blueprint checks",
      "Approve final Set A/B/C papers or request faculty revisions",
      "Monitor department Item Analysis, KR-20 reliability, and CO attainment",
      "Flag weak items back to moderation for continuous improvement",
    ],
  },
  {
    id: "admin",
    role: "ADMIN",
    title: "Administrator",
    subtitle: "Users, Courses, Outcomes & Audit",
    email: "101@edu.in",
    uniqueId: "101",
    img: "/images/role-admin.jpg",
    capabilities: [
      "Onboard and manage Faculty, Moderators, HoDs, and Students",
      "Configure Courses, Course Outcomes (CO1–CO4+), and Taxonomy scales",
      "Inspect chronological institutional Audit Logs across all modules",
      "Oversee full platform health and governance",
    ],
  },
  {
    id: "student",
    role: "STUDENT",
    title: "Student",
    subtitle: "Attempt Exams & Track CO Results",
    email: "100001@edu.in",
    uniqueId: "100001",
    img: "/images/role-student.jpg",
    capabilities: [
      "View scheduled online assessments from the student dashboard",
      "Attempt timed exams with auto-save, question palette, and code test runner",
      "Review scorecards, class rank band, and CO-wise breakdown",
      "Follow personalized feedback and suggested Bloom practice tags",
    ],
  },
];

export default function RolesPage() {
  return (
    <div className="min-h-screen text-[#0F172A] flex flex-col">
      <div className="bg-gradient-to-br from-[#111C3D] via-[#162A6E] to-[#0A1438] text-white">
        <PublicNavbar activePath="/roles" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            Role-Based Access Control (RBAC)
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            A workspace for every role
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Each institutional role sees only the modules and actions permitted
            for their responsibilities, enforced in both server routes and
            Next.js Proxy middleware.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        {ROLE_CARDS.map((card) => (
          <section
            id={card.id}
            key={card.role}
            className="spatial-glass-strong spatial-depth-hover rounded-3xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
          >
            <div className="md:col-span-4 relative rounded-2xl overflow-hidden aspect-[16/10] border border-white/60">
              <Image
                src={card.img}
                alt={card.title}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className="object-cover"
              />
            </div>
            <div className="md:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {card.title}
                  </h2>
                  <p className="text-xs font-medium text-[#1D4ED8]">
                    {card.subtitle}
                  </p>
                </div>
                <Link
                  href={`/login?role=${card.role}`}
                  className="spatial-pill px-4 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium"
                >
                  Sign in as {card.title.split(" ")[0]}
                </Link>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-700 pt-1">
                {card.capabilities.map((cap) => (
                  <li
                    key={cap}
                    className="rounded-xl spatial-subcard px-3 py-2"
                  >
                    {cap}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-gray-500">
                Demo account: <code>{card.email}</code> · ID:{" "}
                <code>{card.uniqueId}</code> · First password:{" "}
                <code>{card.uniqueId}@edu</code>
              </p>
            </div>
          </section>
        ))}
      </main>

      <PublicFooter showContact={false} />
    </div>
  );
}
