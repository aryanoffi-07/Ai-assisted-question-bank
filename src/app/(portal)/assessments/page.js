import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import AssessmentsClient from "@/components/AssessmentsClient";

export const metadata = {
  title: "Assessments",
};

export const dynamic = "force-dynamic";

export default async function AssessmentsPage() {
  const user = await getSessionUser();

  const [assessments, courses, approvedPapers, myAttempts] = await Promise.all([
    prisma.assessment.findMany({
      include: {
        course: true,
        paper: {
          select: { id: true, setLabel: true, totalMarks: true, status: true },
        },
      },
      orderBy: { scheduledAt: "asc" },
    }),
    prisma.course.findMany({ orderBy: { code: "asc" } }),
    prisma.examPaper.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
    }),
    user
      ? prisma.assessmentAttempt.findMany({
          where: { studentId: user.id },
        })
      : Promise.resolve([]),
  ]);

  const myAttemptsByAssessment = {};
  for (const att of myAttempts) {
    myAttemptsByAssessment[att.assessmentId] = att;
  }

  return (
    <AssessmentsClient
      assessments={assessments}
      courses={courses}
      approvedPapers={approvedPapers}
      myAttemptsByAssessment={myAttemptsByAssessment}
      user={user}
    />
  );
}
