import { redirect, notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { pickRandomQuestionsFromSet } from "@/lib/paperGenerator";
import ExamRunnerClient from "@/components/ExamRunnerClient";

export const metadata = {
  title: "Online Assessment",
};

export const dynamic = "force-dynamic";

export default async function AssessmentAttemptPage({ params }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      course: true,
      paper: {
        include: {
          blueprint: {
            include: { rows: true },
          },
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { question: true },
          },
        },
      },
    },
  });

  if (!assessment || !assessment.paper) notFound();

  let attempt = await prisma.assessmentAttempt.findUnique({
    where: {
      assessmentId_studentId: {
        assessmentId: assessment.id,
        studentId: user.id,
      },
    },
    include: {
      answers: {
        include: { question: true },
      },
    },
  });

  if (attempt && attempt.status !== "IN_PROGRESS") {
    redirect(`/results/${attempt.id}`);
  }

  if (!attempt) {
    const targetCount =
      assessment.paper.questionCount > 0
        ? assessment.paper.questionCount
        : assessment.paper.questions.length;

    const selectedQuestions = pickRandomQuestionsFromSet({
      paperQuestions: assessment.paper.questions,
      blueprintRows: assessment.paper.blueprint?.rows || [],
      targetCount,
    });

    const computedMaxScore = selectedQuestions.reduce(
      (sum, pq) => sum + pq.marks,
      0
    );

    attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        studentId: user.id,
        assignedSet: assessment.paper.setLabel,
        status: "IN_PROGRESS",
        maxScore: computedMaxScore || assessment.paper.totalMarks,
        answers: {
          create: selectedQuestions.map((pq) => {
            let starter = "";
            if (pq.question.type === "CODE") {
              try {
                starter =
                  JSON.parse(pq.question.codeConfigJson || "{}").starterCode ||
                  "";
              } catch {}
            }
            return {
              questionId: pq.questionId,
              maxMarks: pq.marks,
              codeText: starter,
              isVisited: false,
            };
          }),
        },
      },
      include: {
        answers: {
          include: { question: true },
        },
      },
    });
  }

  return (
    <ExamRunnerClient
      assessment={assessment}
      attempt={attempt}
      initialItems={attempt.answers}
    />
  );
}
