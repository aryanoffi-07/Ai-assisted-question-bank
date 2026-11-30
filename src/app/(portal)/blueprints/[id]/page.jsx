import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import BlueprintEditorClient from "@/components/BlueprintEditorClient";

export const metadata = {
  title: "Blueprint Editor",
};

export const dynamic = "force-dynamic";

export default async function BlueprintDetailPage({ params }) {
  const { id } = await params;
  const user = await getSessionUser();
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

  const blueprint = allBlueprints.find((b) => b.id === id);
  if (!blueprint) notFound();

  const approvedCountsByKey = {};
  for (const q of approvedQuestions) {
    const key = `${q.courseId}:${q.courseOutcomeId}:${q.difficulty}`;
    approvedCountsByKey[key] = (approvedCountsByKey[key] || 0) + 1;
  }

  const canEdit = ["FACULTY", "HOD", "ADMIN"].includes(user?.role);

  return (
    <BlueprintEditorClient
      blueprint={blueprint}
      allBlueprints={allBlueprints}
      courses={courses}
      approvedCountsByKey={approvedCountsByKey}
      canEdit={canEdit}
    />
  );
}
