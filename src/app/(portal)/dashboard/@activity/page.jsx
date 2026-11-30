import prisma from "@/lib/prisma";
import StatusBadge from "@/components/StatusBadge";

export default async function DashboardActivitySlot() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  function mapActionBadge(action) {
    if (action.includes("APPROVE")) return { label: "Approved", variant: "APPROVED" };
    if (action.includes("CHANGE") || action.includes("REQUEST"))
      return { label: "Changes", variant: "CHANGES_REQUESTED" };
    if (action.includes("PAPER") || action.includes("GENERATED"))
      return { label: "Paper", variant: "PAPER" };
    if (action.includes("FLAG") || action.includes("REJECT"))
      return { label: "Flag", variant: "FLAG" };
    return { label: "Update", variant: "BLOOM" };
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
      <h2 className="text-sm sm:text-base font-bold text-gray-900">
        Recent activity
      </h2>
      <p className="text-xs text-gray-500 mt-0.5 mb-4">Across your courses</p>

      <div className="space-y-3">
        {logs.length === 0 ? (
          <p className="text-xs text-gray-500">No recent activity logged.</p>
        ) : (
          logs.map((log) => {
            const badge = mapActionBadge(log.action);
            return (
              <div key={log.id} className="flex items-start gap-2.5 text-xs">
                <StatusBadge
                  value={badge.label}
                  variant={badge.variant}
                  className="shrink-0 mt-0.5"
                />
                <p className="text-gray-700 leading-snug">{log.details}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
