import Link from "next/link";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import StatusBadge from "@/components/StatusBadge";

export default async function DashboardUpcomingSlot() {
  const user = await getSessionUser();
  const upcomingAssessments = await prisma.assessment.findMany({
    include: { course: true },
    orderBy: { scheduledAt: "asc" },
    take: 4,
  });

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm sm:text-base font-bold text-gray-900">
          Upcoming assessments
        </h2>
        <Link
          href="/assessments"
          className="px-3.5 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          View all
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              <th className="py-2.5 pr-4">Assessment</th>
              <th className="py-2.5 pr-4">Course</th>
              <th className="py-2.5 pr-4">Date</th>
              <th className="py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {upcomingAssessments.map((item) => {
              const dateStr = new Date(item.scheduledAt).toLocaleDateString(
                "en-IN",
                {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );
              return (
                <tr key={item.id} className="hover:bg-stone-50/70">
                  <td className="py-3 pr-4 font-semibold text-gray-900">
                    <Link
                      href={
                        user?.role === "STUDENT" &&
                        (item.status === "SCHEDULED" || item.status === "LIVE")
                          ? `/assessments/${item.id}/attempt`
                          : "/assessments"
                      }
                      className="hover:text-[#1D4ED8]"
                    >
                      {item.title}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-gray-600">
                    {item.course.code} {item.course.title}
                  </td>
                  <td className="py-3 pr-4 text-gray-500 whitespace-nowrap">
                    {dateStr}
                  </td>
                  <td className="py-3 text-right">
                    <StatusBadge value={item.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
