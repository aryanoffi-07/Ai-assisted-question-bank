import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import PapersListClient from "@/components/PapersListClient";

export const metadata = {
  title: "Exam Papers",
};

export const dynamic = "force-dynamic";

export default async function PapersListPage() {
  const user = await getSessionUser();
  const [papers, courses, blueprints] = await Promise.all([
    prisma.examPaper.findMany({
      include: {
        course: true,
        createdBy: { select: { name: true } },
        _count: { select: { questions: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.course.findMany({ orderBy: { code: "asc" } }),
    prisma.blueprint.findMany({ orderBy: { updatedAt: "desc" } }),
  ]);

  const canCreate = ["FACULTY", "HOD", "ADMIN"].includes(user?.role);

  return (
    <PapersListClient
      papers={papers}
      courses={courses}
      blueprints={blueprints}
      canCreate={canCreate}
    />
  );
}
