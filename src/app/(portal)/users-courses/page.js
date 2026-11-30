import prisma from "@/lib/prisma";
import { getActiveAiConfig, DEFAULT_AI_MODELS } from "@/lib/aiAssistant";
import UsersCoursesClient from "@/components/UsersCoursesClient";

export const metadata = {
  title: "Users & Courses",
};

export const dynamic = "force-dynamic";

export default async function UsersCoursesPage() {
  const [users, courses, settings, auditLogs, activeAi] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        rollNumber: true,
        status: true,
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.course.findMany({
      include: { outcomes: { orderBy: { code: "asc" } } },
      orderBy: { code: "asc" },
    }),
    prisma.systemSetting.findMany(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    getActiveAiConfig(),
  ]);

  let bloomLevels = [];
  let difficultyScales = [];
  try {
    const b = settings.find((s) => s.key === "bloom_levels");
    const d = settings.find((s) => s.key === "difficulty_scales");
    if (b) bloomLevels = JSON.parse(b.valueJson);
    if (d) difficultyScales = JSON.parse(d.valueJson);
  } catch {}

  const sanitizedAi = {
    provider: activeAi.provider,
    model: activeAi.model,
    baseUrl: activeAi.baseUrl,
    hasApiKey: Boolean(activeAi.apiKey),
    maskedApiKey: activeAi.apiKey
      ? `••••••${activeAi.apiKey.slice(-4)}`
      : "",
    source: activeAi.source,
    presets: DEFAULT_AI_MODELS,
  };

  return (
    <UsersCoursesClient
      users={users}
      courses={courses}
      bloomLevels={bloomLevels}
      difficultyScales={difficultyScales}
      auditLogs={auditLogs}
      initialAiConfig={sanitizedAi}
    />
  );
}
