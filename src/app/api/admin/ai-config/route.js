import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  getActiveAiConfig,
  testAiConnection,
  DEFAULT_AI_MODELS,
} from "@/lib/aiAssistant";
import { logError } from "@/lib/logger";

function maskKey(key) {
  if (!key || key.length < 6) return key ? "••••••" : "";
  return `••••••${key.slice(-4)}`;
}

export async function GET() {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const cfg = await getActiveAiConfig();
    return NextResponse.json({
      provider: cfg.provider,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      hasApiKey: Boolean(cfg.apiKey),
      maskedApiKey: maskKey(cfg.apiKey),
      source: cfg.source,
      presets: DEFAULT_AI_MODELS,
    });
  } catch (err) {
    logError("AdminAiConfigAPI:GET", err);
    return NextResponse.json({ error: "Failed to load AI config" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const provider = String(body.provider || "offline").toLowerCase();
    const model = String(body.model || "").trim();
    const baseUrl = String(body.baseUrl || "").trim();
    const submittedKey = String(body.apiKey || "").trim();

    if (!["gemini", "ollama", "openai", "offline"].includes(provider)) {
      return NextResponse.json({ error: "Unsupported AI provider" }, { status: 400 });
    }

    const existing = await getActiveAiConfig();
    const apiKey = submittedKey || (existing.provider === provider ? existing.apiKey : "");

    const payload = {
      provider,
      model:
        model ||
        (provider === "gemini"
          ? "gemini-2.0-flash"
          : provider === "ollama"
          ? "llama3.2"
          : provider === "openai"
          ? "gpt-4o-mini"
          : "qbank-offline-engine"),
      baseUrl:
        baseUrl ||
        (provider === "ollama"
          ? "http://localhost:11434"
          : provider === "openai"
          ? "https://api.openai.com/v1"
          : ""),
      apiKey,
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
        details: `Configured AI model: ${payload.provider} (${payload.model})`,
      },
    });

    revalidatePath("/users-courses");
    return NextResponse.json({
      ok: true,
      provider: payload.provider,
      model: payload.model,
      baseUrl: payload.baseUrl,
      hasApiKey: Boolean(payload.apiKey),
      maskedApiKey: maskKey(payload.apiKey),
    });
  } catch (err) {
    logError("AdminAiConfigAPI:POST", err);
    return NextResponse.json({ error: "Failed to save AI model" }, { status: 500 });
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
    const provider = String(body.provider || existing.provider).toLowerCase();
    const apiKey =
      String(body.apiKey || "").trim() ||
      (existing.provider === provider ? existing.apiKey : "");

    const result = await testAiConnection({
      provider,
      model: String(body.model || existing.model).trim(),
      baseUrl: String(body.baseUrl || existing.baseUrl).trim(),
      apiKey,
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
