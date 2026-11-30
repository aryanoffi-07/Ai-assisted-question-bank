import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import ModerationQueueClient from "@/components/ModerationQueueClient";

export const metadata = {
  title: "Moderation Queue",
};

export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const user = await getSessionUser();
  const questions = await prisma.question.findMany({
    where: {
      status: { in: ["IN_REVIEW", "CHANGES_REQUESTED", "DRAFT", "REJECTED", "APPROVED"] },
    },
    include: {
      course: true,
      courseOutcome: true,
      author: { select: { id: true, name: true } },
      versions: {
        include: { editedBy: { select: { name: true, role: true } } },
        orderBy: { version: "desc" },
      },
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
  });

  // Sort so IN_REVIEW appears first
  const priority = {
    IN_REVIEW: 0,
    CHANGES_REQUESTED: 1,
    DRAFT: 2,
    REJECTED: 3,
    APPROVED: 4,
  };
  questions.sort((a, b) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9));

  const canModerate = ["MODERATOR", "HOD", "ADMIN"].includes(user?.role);

  return (
    <ModerationQueueClient
      initialQuestions={questions}
      user={user}
      canModerate={canModerate}
    />
  );
}
