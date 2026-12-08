import Link from "next/link";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import UserBadge from "@/components/UserBadge";

export const metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }) {
  const user = await getSessionUser();
  const params = await searchParams;
  const denied = params?.denied === "1";

  const [
    approvedQuestions,
    inReviewQuestions,
    upcomingCount,
    pendingHodPapers,
    totalUsers,
    totalCourses,
    totalQuestions,
    studentAttempts,
    dbUser,
  ] = await Promise.all([
    prisma.question.count({ where: { status: "APPROVED" } }),
    prisma.question.count({
      where: { status: { in: ["IN_REVIEW", "CHANGES_REQUESTED"] } },
    }),
    prisma.assessment.count({ where: { status: { not: "COMPLETED" } } }),
    prisma.examPaper.count({ where: { status: "PENDING_HOD" } }),
    prisma.user.count(),
    prisma.course.count(),
    prisma.question.count(),
    user?.role === "STUDENT"
      ? prisma.assessmentAttempt.findMany({
          where: { studentId: user.id },
        })
      : Promise.resolve([]),
    user?.id
      ? prisma.user.findUnique({
          where: { id: user.id },
          select: { avatarUrl: true },
        })
      : Promise.resolve(null),
  ]);

  let kpis = [];
  let cta = { href: "/question-bank/new", label: "+ New question" };

  if (user?.role === "STUDENT") {
    const completed = studentAttempts.filter((a) => a.status !== "IN_PROGRESS");
    const avgPct =
      completed.length > 0
        ? Math.round(
            completed.reduce(
              (acc, a) =>
                acc + (a.maxScore > 0 ? (a.totalScore / a.maxScore) * 100 : 0),
              0
            ) / completed.length
          )
        : 0;
    const availableCount = await prisma.assessment.count({
      where: { status: { in: ["SCHEDULED", "LIVE"] } },
    });

    kpis = [
      { value: availableCount, label: "Available assessments" },
      { value: completed.length, label: "Completed exams" },
      { value: `${avgPct}%`, label: "Average score" },
      { value: totalCourses, label: "Enrolled courses" },
    ];
    cta = { href: "/assessments", label: "Open assessments" };
  } else if (user?.role === "MODERATOR") {
    const changesRequested = await prisma.question.count({
      where: { status: "CHANGES_REQUESTED" },
    });
    const flaggedCount = await prisma.question.count({
      where: { flagged: true },
    });
    kpis = [
      { value: inReviewQuestions, label: "Pending moderation" },
      { value: changesRequested, label: "Changes requested" },
      { value: approvedQuestions, label: "Approved in bank" },
      { value: flaggedCount, label: "Flagged from item analysis" },
    ];
    cta = { href: "/moderation", label: "Open moderation queue" };
  } else if (user?.role === "HOD") {
    const approvedPapers = await prisma.examPaper.count({
      where: { status: "APPROVED" },
    });
    kpis = [
      { value: pendingHodPapers, label: "Papers awaiting HoD approval" },
      { value: approvedPapers, label: "Approved exam papers" },
      { value: approvedQuestions, label: "Approved bank questions" },
      { value: upcomingCount, label: "Scheduled assessments" },
    ];
    cta = { href: "/papers", label: "Review exam papers" };
  } else if (user?.role === "ADMIN") {
    const auditEvents = await prisma.auditLog.count();
    kpis = [
      { value: totalUsers, label: "Institutional users" },
      { value: totalCourses, label: "Active courses" },
      { value: totalQuestions, label: "Total questions in bank" },
      { value: auditEvents, label: "Audit trail events" },
    ];
    cta = { href: "/users-courses", label: "+ Add user" };
  } else {
    kpis = [
      {
        value: approvedQuestions.toLocaleString(),
        label: "Approved questions in my courses",
      },
      { value: inReviewQuestions, label: "Awaiting moderation" },
      { value: upcomingCount, label: "Upcoming assessments" },
      { value: pendingHodPapers, label: "Papers awaiting HoD approval" },
    ];
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Dashboard
        </h1>
        <div className="flex items-center gap-3">
          <Link
            href={cta.href}
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium transition-colors"
          >
            {cta.label}
          </Link>
          <UserBadge
            user={dbUser ? { ...user, avatarUrl: dbUser.avatarUrl } : user}
            href="/profile"
          />
        </div>
      </div>

      {denied ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-800">
          Access restricted: your current role does not permit viewing that route.
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="spatial-glass-strong spatial-depth-hover rounded-2xl p-5"
          >
            <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {kpi.value}
            </p>
            <p className="text-xs text-gray-500 mt-1.5">{kpi.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
