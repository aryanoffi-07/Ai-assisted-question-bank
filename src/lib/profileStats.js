import prisma from "@/lib/prisma";

export const PROFILE_USER_SELECT = {
  id: true,
  uniqueId: true,
  name: true,
  email: true,
  role: true,
  department: true,
  rollNumber: true,
  status: true,
  avatarUrl: true,
  phone: true,
  designation: true,
  location: true,
  dateOfBirth: true,
  qualification: true,
  bio: true,
  createdAt: true,
  updatedAt: true,
};

export async function getUserProfileWithStats(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PROFILE_USER_SELECT,
  });

  if (!user) {
    return null;
  }

  let stats = [];
  if (user.role === "STUDENT") {
    const attempts = await prisma.assessmentAttempt.findMany({
      where: { studentId: user.id },
      select: { status: true, totalScore: true, maxScore: true },
    });
    const completed = attempts.filter((a) => a.status !== "IN_PROGRESS");
    const avgPct =
      completed.length > 0
        ? Math.round(
            completed.reduce(
              (acc, a) =>
                acc + (a.maxScore > 0 ? (a.totalScore / a.maxScore) * 100 : 0),
              0
            ) / completed.length
          )
        : 0;
    stats = [
      { value: completed.length, label: "Exams completed" },
      { value: `${avgPct}%`, label: "Average score" },
    ];
  } else {
    const [authored, approved, reviews] = await Promise.all([
      prisma.question.count({ where: { authorId: user.id } }),
      prisma.question.count({
        where: { authorId: user.id, status: "APPROVED" },
      }),
      prisma.moderationComment.count({ where: { reviewerId: user.id } }),
    ]);
    stats = [
      { value: authored, label: "Authored" },
      { value: approved, label: "Approved" },
      { value: reviews, label: "Reviews" },
    ];
  }

  return { user, stats };
}
