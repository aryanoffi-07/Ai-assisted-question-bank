import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeItemAnalysis } from "@/lib/itemAnalysis";
import ItemAnalysisClient from "@/components/ItemAnalysisClient";

export const metadata = {
  title: "Item Analysis",
};

export const dynamic = "force-dynamic";

export default async function ItemAnalysisPage({ searchParams }) {
  const user = await getSessionUser();
  const params = await searchParams;

  const allAssessments = await prisma.assessment.findMany({
    where: { paperId: { not: null } },
    include: { course: true },
    orderBy: { scheduledAt: "asc" },
  });

  const targetId =
    params?.assessmentId ||
    allAssessments.find((a) => a.status === "COMPLETED")?.id ||
    allAssessments[0]?.id;

  const assessment = targetId
    ? await prisma.assessment.findUnique({
        where: { id: targetId },
        include: {
          course: true,
          paper: {
            include: {
              questions: {
                orderBy: { orderIndex: "asc" },
                include: { question: { include: { courseOutcome: true } } },
              },
            },
          },
        },
      })
    : null;

  const attempts = assessment
    ? await prisma.assessmentAttempt.findMany({
        where: { assessmentId: assessment.id },
        include: { answers: true },
      })
    : [];

  const stats = computeItemAnalysis({ assessment, attempts });

  return (
    <ItemAnalysisClient
      assessment={assessment}
      allAssessments={allAssessments}
      stats={stats}
      user={user}
    />
  );
}
