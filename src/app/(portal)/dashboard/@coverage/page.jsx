import prisma from "@/lib/prisma";
import ProgressBar from "@/components/ProgressBar";

export default async function DashboardCoverageSlot() {
  const cs201 = await prisma.course.findFirst({
    where: { code: "CS201" },
    include: {
      outcomes: {
        orderBy: { code: "asc" },
        include: {
          questions: {
            where: { status: "APPROVED" },
            select: { id: true, difficulty: true },
          },
        },
      },
    },
  });

  const approvedQuestions = await prisma.question.findMany({
    where: { status: "APPROVED" },
    select: { bloomLevel: true },
  });

  const totalApproved = Math.max(1, approvedQuestions.length);
  const maxCoCount = Math.max(
    1,
    ...(cs201?.outcomes.map((o) => o.questions.length) || [1])
  );

  const bloomBuckets = [
    {
      label: "Remember",
      count: approvedQuestions.filter((q) => q.bloomLevel === "Remember").length,
    },
    {
      label: "Understand",
      count: approvedQuestions.filter((q) => q.bloomLevel === "Understand").length,
    },
    {
      label: "Apply",
      count: approvedQuestions.filter((q) => q.bloomLevel === "Apply").length,
    },
    {
      label: "Analyze",
      count: approvedQuestions.filter((q) => q.bloomLevel === "Analyze").length,
    },
    {
      label: "Evaluate / Create",
      count: approvedQuestions.filter(
        (q) => q.bloomLevel === "Evaluate" || q.bloomLevel === "Create"
      ).length,
    },
  ];

  const lowestOutcome = cs201?.outcomes.reduce(
    (min, cur) =>
      !min || cur.questions.length < min.questions.length ? cur : min,
    null
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Bank coverage by course outcome */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-4">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-gray-900">
            Bank coverage by course outcome
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Approved questions per CO, {cs201?.code || "CS201"}
          </p>
        </div>
        <div className="space-y-3.5">
          {(cs201?.outcomes || []).map((co) => {
            const count = co.questions.length;
            const pct = Math.round((count / maxCoCount) * 100);
            const isLow = count <= 2;
            return (
              <ProgressBar
                key={co.id}
                label={`${co.code} · ${co.title}`}
                valueText={String(count)}
                percent={pct}
                tone={isLow ? "amber" : "blue"}
              />
            );
          })}
        </div>
        {lowestOutcome ? (
          <p className="text-xs text-gray-500 pt-1">
            {lowestOutcome.code} has the fewest approved questions ({lowestOutcome.questions.length}). Add more before the next blueprint.
          </p>
        ) : null}
      </div>

      {/* Balance by Bloom level */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-4">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-gray-900">
            Balance by Bloom level
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Share of approved questions
          </p>
        </div>
        <div className="space-y-3.5">
          {bloomBuckets.map((bucket) => {
            const pct = Math.round((bucket.count / totalApproved) * 100);
            const isLow =
              bucket.label.includes("Evaluate") && pct < 20;
            return (
              <ProgressBar
                key={bucket.label}
                label={bucket.label}
                valueText={`${pct}%`}
                percent={pct}
                tone={isLow ? "amber" : "blue"}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
