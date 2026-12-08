import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

function buildDatabaseUrl(rawUrl) {
  if (!rawUrl || !/^postgres(ql)?:\/\//i.test(rawUrl)) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (!u.searchParams.has("connect_timeout")) {
      u.searchParams.set("connect_timeout", "20");
    }
    if (!u.searchParams.has("pool_timeout")) {
      u.searchParams.set("pool_timeout", "20");
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

const resolvedUrl = buildDatabaseUrl(process.env.DATABASE_URL);

export const prisma =
  (globalForPrisma.prismaUrl === resolvedUrl && globalForPrisma.prisma) ||
  new PrismaClient({
    datasources: resolvedUrl ? { db: { url: resolvedUrl } } : undefined,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = resolvedUrl;
}

export default prisma;
