import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import BlueprintEditorClient from "@/components/BlueprintEditorClient";

export const metadata = {
  title: "Blueprints",
};

export const dynamic = "force-dynamic";

async function loadBlueprintData(blueprintId = null) {
  const [allBlueprints, courses, approvedQuestions] = await Promise.all([
    prisma.blueprint.findMany({
      include: {
        course: { include: { outcomes: { orderBy: { code: "asc" } } } },
        rows: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.course.findMany({
      include: { outcomes: { orderBy: { code: "asc" } } },
      orderBy: { code: "asc" },
    }),
    prisma.question.findMany({
      where: { status: "APPROVED" },
      select: { courseId: true, courseOutcomeId: true, difficulty: true },
    }),
  ]);

  const approvedCountsByKey = {};
  for (const q of approvedQuestions) {
    const key = `${q.courseId}:${q.courseOutcomeId}:${q.difficulty}`;
    approvedCountsByKey[key] = (approvedCountsByKey[key] || 0) + 1;
  }

  const blueprint = blueprintId
    ? allBlueprints.find((b) => b.id === blueprintId) || allBlueprints[0]
    : allBlueprints[0];

  return { blueprint, allBlueprints, courses, approvedCountsByKey };
}

export default async function BlueprintsPage() {
  const user = await getSessionUser();
  const data = await loadBlueprintData();
  const canEdit = ["FACULTY", "HOD", "ADMIN"].includes(user?.role);

  return <BlueprintEditorClient {...data} canEdit={canEdit} />;
}
