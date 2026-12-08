import prisma from "@/lib/prisma";
import { getActiveAiConfig, DEFAULT_GROQ_MODELS } from "@/lib/aiAssistant";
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
        uniqueId: true,
        name: true,
        email: true,
        role: true,
        department: true,
        rollNumber: true,
        status: true,
        avatarUrl: true,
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

  const keys = Array.isArray(activeAi.apiKeys) ? activeAi.apiKeys : [];
  const sanitizedAi = {
    provider: activeAi.provider,
    model: activeAi.model,
    source: activeAi.source,
    keySlots: [0, 1, 2].map((idx) => ({
      hasKey: Boolean(keys[idx]),
      masked: keys[idx]
        ? keys[idx].length < 6
          ? "••••••"
          : `••••••${keys[idx].slice(-4)}`
        : "",
    })),
    presets: DEFAULT_GROQ_MODELS,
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
