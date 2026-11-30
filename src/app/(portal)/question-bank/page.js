import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import QuestionBankClient from "@/components/QuestionBankClient";

export const metadata = {
  title: "Question Bank",
};

export const dynamic = "force-dynamic";

export default async function QuestionBankPage() {
  const user = await getSessionUser();
  const [questions, courses] = await Promise.all([
    prisma.question.findMany({
      include: {
        course: { select: { id: true, code: true, title: true } },
        courseOutcome: { select: { id: true, code: true, title: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.course.findMany({
      include: {
        outcomes: { orderBy: { code: "asc" } },
      },
      orderBy: { code: "asc" },
    }),
  ]);

  const canAuthor = ["FACULTY", "ADMIN", "HOD"].includes(user?.role);

  return (
    <QuestionBankClient
      initialQuestions={questions}
      courses={courses}
      canAuthor={canAuthor}
    />
  );
}
