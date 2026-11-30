import Link from "next/link";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import StatusBadge from "@/components/StatusBadge";

export const metadata = {
  title: "Results",
};

export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const where =
    user.role === "STUDENT"
      ? { studentId: user.id, status: { not: "IN_PROGRESS" } }
      : { status: { not: "IN_PROGRESS" } };

  const attempts = await prisma.assessmentAttempt.findMany({
    where,
    include: {
      student: { select: { id: true, name: true, rollNumber: true } },
      assessment: { include: { course: true } },
    },
    orderBy: { submittedAt: "desc" },
  });

  if (user.role === "STUDENT" && attempts.length === 1) {
    redirect(`/results/${attempts[0].id}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Assessment Results
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          {user.role === "STUDENT"
            ? "Review your CO-wise performance, scores, and released answer keys."
            : "Inspect student scorecards and complete rubric evaluation for subjective responses."}
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-3 px-5">Student</th>
                <th className="py-3 px-4">Assessment</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {attempts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    No submitted attempts yet.
                  </td>
                </tr>
              ) : (
                attempts.map((a) => {
                  const pct =
                    a.maxScore > 0
                      ? Math.round((a.totalScore / a.maxScore) * 100)
                      : 0;
                  return (
                    <tr key={a.id} className="hover:bg-stone-50/70">
                      <td className="py-3.5 px-5 font-semibold text-gray-900">
                        {a.student.name}{" "}
                        {a.student.rollNumber ? (
                          <span className="text-xs font-normal text-gray-500">
                            ({a.student.rollNumber})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-gray-700">
                        {a.assessment.title}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">
                        {a.assessment.course.code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-gray-900 tabular-nums">
                        {a.totalScore} / {a.maxScore} ({pct}%)
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          value={a.status}
                          variant={
                            a.status === "EVALUATED" ? "APPROVED" : "IN_REVIEW"
                          }
                        />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          href={`/results/${a.id}`}
                          className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
                        >
                          View details
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
