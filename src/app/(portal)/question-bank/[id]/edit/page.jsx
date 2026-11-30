import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import QuestionEditorClient from "@/components/QuestionEditorClient";

export const metadata = {
  title: "Edit Question",
};

export default async function EditQuestionPage({ params }) {
  const { id } = await params;
  const [question, courses, existingQuestions] = await Promise.all([
    prisma.question.findUnique({ where: { id } }),
    prisma.course.findMany({
      include: {
        outcomes: { orderBy: { code: "asc" } },
        topics: { orderBy: { name: "asc" } },
      },
      orderBy: { code: "asc" },
    }),
    prisma.question.findMany({
      include: { courseOutcome: { select: { code: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  if (!question) notFound();

  return (
    <QuestionEditorClient
      courses={courses}
      existingQuestions={existingQuestions}
      initialQuestion={question}
    />
  );
}
