import prisma from "@/lib/prisma";
import QuestionEditorClient from "@/components/QuestionEditorClient";

export const metadata = {
  title: "New Question",
};

export const dynamic = "force-dynamic";

export default async function NewQuestionPage() {
  const [courses, existingQuestions] = await Promise.all([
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

  return (
    <QuestionEditorClient
      courses={courses}
      existingQuestions={existingQuestions}
    />
  );
}
