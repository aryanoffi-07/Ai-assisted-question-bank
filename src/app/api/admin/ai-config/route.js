import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  getActiveAiConfig,
  testAiConnection,
  DEFAULT_GROQ_MODELS,
} from "@/lib/aiAssistant";
import { logError } from "@/lib/logger";

function maskKey(key) {
  if (!key || key.length < 6) return key ? "••••••" : "";
  return `••••••${key.slice(-4)}`;
}

function formatSanitized(cfg) {
  const keys = Array.isArray(cfg.apiKeys) ? cfg.apiKeys : [];
  return {
    provider: cfg.provider,
    model: cfg.model,
    source: cfg.source,
    keySlots: [0, 1, 2].map((idx) => ({
      hasKey: Boolean(keys[idx]),
      masked: maskKey(keys[idx] || ""),
    })),
    presets: DEFAULT_GROQ_MODELS,
  };
}

export async function GET() {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const cfg = await getActiveAiConfig();
    return NextResponse.json(formatSanitized(cfg));
  } catch (err) {
    logError("AdminAiConfigAPI:GET", err);
    return NextResponse.json({ error: "Failed to load Groq AI config" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const provider = body.provider === "offline" ? "offline" : "groq";
    const model = String(body.model || "qwen/qwen3.8-27b").trim();
    const submittedKeys = Array.isArray(body.apiKeys) ? body.apiKeys : [];

    const existing = await getActiveAiConfig();
    const existingKeys = Array.isArray(existing.apiKeys) ? existing.apiKeys : [];

    // Preserve existing key in each slot if input is left blank, or clear if explicitly flagged
    const mergedKeys = [0, 1, 2]
      .map((idx) => {
        const incoming = String(submittedKeys[idx] || "").trim();
        if (incoming === "__CLEAR__") return "";
        return incoming || existingKeys[idx] || "";
      })
      .filter(Boolean);

    const payload = {
      provider: provider === "offline" ? "offline" : mergedKeys.length > 0 ? "groq" : "offline",
      model:
        provider === "offline"
          ? "qbank-offline-engine"
          : model || "qwen/qwen3.8-27b",
      apiKeys: provider === "offline" ? [] : mergedKeys,
    };

    await prisma.systemSetting.upsert({
      where: { key: "ai_config" },
      create: { key: "ai_config", valueJson: JSON.stringify(payload) },
      update: { valueJson: JSON.stringify(payload) },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        actorName: admin.name,
        actorRole: admin.role,
        action: "UPDATED_AI_MODEL",
        entityType: "SystemSetting",
        entityId: "ai_config",
        details: `Configured Groq AI (${payload.model}) with ${payload.apiKeys.length} key(s)`,
      },
    });

    revalidatePath("/users-courses");
    return NextResponse.json({
      ok: true,
      ...formatSanitized({ ...payload, source: "database" }),
    });
  } catch (err) {
    logError("AdminAiConfigAPI:POST", err);
    return NextResponse.json({ error: "Failed to save Groq AI config" }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await request.json();
    const existing = await getActiveAiConfig();
    const existingKeys = Array.isArray(existing.apiKeys) ? existing.apiKeys : [];
    const submittedKeys = Array.isArray(body.apiKeys) ? body.apiKeys : [];

    const testKeys = [0, 1, 2]
      .map((idx) => {
        const incoming = String(submittedKeys[idx] || "").trim();
        if (incoming === "__CLEAR__") return "";
        return incoming || existingKeys[idx] || "";
      })
      .filter(Boolean);

    const result = await testAiConnection({
      provider: body.provider === "offline" ? "offline" : "groq",
      model: String(body.model || existing.model || "qwen/qwen3.8-27b").trim(),
      apiKeys: testKeys,
    });
    return NextResponse.json(result);
  } catch (err) {
    logError("AdminAiConfigAPI:PUT", err);
    return NextResponse.json(
      { ok: false, error: "Connection test error." },
      { status: 500 }
    );
  }
}
