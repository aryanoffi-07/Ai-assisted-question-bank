import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import ResultDetailClient from "@/components/ResultDetailClient";

export const metadata = {
  title: "Result Details",
};

export const dynamic = "force-dynamic";

export default async function ResultDetailPage({ params }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          role: true,
          department: true,
          rollNumber: true,
        },
      },
      assessment: { include: { course: true } },
      answers: {
        include: {
          question: { include: { courseOutcome: true } },
        },
      },
    },
  });

  if (!attempt) notFound();
  if (user.role === "STUDENT" && attempt.studentId !== user.id) {
    redirect("/results");
  }

  // Compute class rank band
  const cohort = await prisma.assessmentAttempt.findMany({
    where: {
      assessmentId: attempt.assessmentId,
      status: { not: "IN_PROGRESS" },
    },
    select: { id: true, totalScore: true },
    orderBy: { totalScore: "desc" },
  });
  const rankIdx = cohort.findIndex((c) => c.id === attempt.id);
  const topPct =
    cohort.length > 0 && rankIdx >= 0
      ? Math.max(10, Math.ceil(((rankIdx + 1) / cohort.length) * 100 / 10) * 10)
      : 30;
  const rankBand = `Top ${topPct}%`;

  const otherAttempts = await prisma.assessmentAttempt.findMany({
    where:
      user.role === "STUDENT"
        ? { studentId: user.id, status: { not: "IN_PROGRESS" } }
        : { status: { not: "IN_PROGRESS" } },
    include: {
      student: { select: { name: true } },
      assessment: { select: { title: true } },
    },
    orderBy: { submittedAt: "desc" },
    take: 20,
  });

  const canGrade = ["FACULTY", "HOD", "ADMIN"].includes(user.role);

  return (
    <ResultDetailClient
      attempt={attempt}
      rankBand={rankBand}
      canGrade={canGrade}
      otherAttempts={otherAttempts}
    />
  );
}
