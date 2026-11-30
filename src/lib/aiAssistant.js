import prisma from "./prisma.js";
import { logError } from "./logger.js";

export const DEFAULT_AI_MODELS = {
  gemini: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro"],
  ollama: ["llama3.2", "qwen2.5:7b", "mistral", "gemma2:9b"],
  openai: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"],
};

export function resolveEnvAiConfig() {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
  const ollamaUrl = (process.env.OLLAMA_BASE_URL || "").trim();

  if (geminiKey) {
    return {
      provider: "gemini",
      model: (process.env.GEMINI_MODEL || "gemini-2.0-flash").trim(),
      apiKey: geminiKey,
      baseUrl: "",
      source: "env",
    };
  }
  if (openaiKey) {
    return {
      provider: "openai",
      model: (process.env.OPENAI_MODEL || "gpt-4o-mini").trim(),
      apiKey: openaiKey,
      baseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").trim(),
      source: "env",
    };
  }
  if (ollamaUrl) {
    return {
      provider: "ollama",
      model: (process.env.OLLAMA_MODEL || "llama3.2").trim(),
      apiKey: "",
      baseUrl: ollamaUrl,
      source: "env",
    };
  }
  return {
    provider: "offline",
    model: "qbank-offline-engine",
    apiKey: "",
    baseUrl: "",
    source: "offline",
  };
}

export async function getActiveAiConfig() {
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: "ai_config" },
    });
    if (row?.valueJson) {
      const parsed = JSON.parse(row.valueJson);
      if (parsed?.provider && parsed.provider !== "env") {
        return {
          provider: parsed.provider,
          model: parsed.model || "gemini-2.0-flash",
          apiKey: parsed.apiKey || "",
          baseUrl: parsed.baseUrl || "",
          source: "database",
        };
      }
    }
  } catch {}

  return resolveEnvAiConfig();
}

export async function isGeminiConfigured() {
  const cfg = await getActiveAiConfig();
  return cfg.provider !== "offline";
}

function parseJsonSafe(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Unified REST caller supporting Google Gemini, OpenAI-compatible endpoints, and Local Ollama
 * using Node/Next.js built-in fetch() with zero third-party SDK dependencies.
 */
async function callConfiguredModel({
  systemInstruction,
  prompt,
  expectJson = false,
  configOverride = null,
}) {
  const cfg = configOverride || (await getActiveAiConfig());
  if (!cfg || cfg.provider === "offline") return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    if (cfg.provider === "gemini") {
      if (!cfg.apiKey) return null;
      const model = cfg.model || "gemini-2.0-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemInstruction}\n\n${prompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            ...(expectJson ? { responseMimeType: "application/json" } : {}),
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) return null;
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("") || "";
      if (!text.trim()) return null;

      return {
        output: expectJson ? parseJsonSafe(text) : text.trim(),
        provider: "gemini",
        model,
      };
    }

    if (cfg.provider === "openai") {
      if (!cfg.apiKey) return null;
      const model = cfg.model || "gpt-4o-mini";
      const base = (cfg.baseUrl || "https://api.openai.com/v1").replace(
        /\/$/,
        ""
      );
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          ...(expectJson ? { response_format: { type: "json_object" } } : {}),
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (!text.trim()) return null;

      return {
        output: expectJson ? parseJsonSafe(text) : text.trim(),
        provider: "openai",
        model,
      };
    }

    if (cfg.provider === "ollama") {
      const model = cfg.model || "llama3.2";
      const base = (cfg.baseUrl || "http://localhost:11434").replace(
        /\/$/,
        ""
      );
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          ...(expectJson ? { format: "json" } : {}),
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.message?.content || "";
      if (!text.trim()) return null;

      return {
        output: expectJson ? parseJsonSafe(text) : text.trim(),
        provider: "ollama",
        model,
      };
    }

    return null;
  } catch (err) {
    logError("AiAssistant:ModelCall", err, { provider: cfg.provider });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function testAiConnection(config) {
  const started = Date.now();
  if (!config || config.provider === "offline") {
    return {
      ok: true,
      mode: "offline",
      modelUsed: "qbank-offline-engine",
      latencyMs: Date.now() - started,
      reply: "Built-in Smart Offline Institutional AI Engine is active.",
    };
  }

  const res = await callConfiguredModel({
    systemInstruction: "Reply in one short sentence confirming you are online.",
    prompt: "Say: LPU QBank AI model connected successfully.",
    expectJson: false,
    configOverride: config,
  });

  if (!res) {
    return {
      ok: false,
      mode: config.provider,
      modelUsed: config.model,
      latencyMs: Date.now() - started,
      error:
        config.provider === "ollama"
          ? `Could not reach Ollama at ${config.baseUrl || "http://localhost:11434"} with model "${config.model}". Make sure Ollama is running and the model is pulled.`
          : `Connection to ${config.provider} (${config.model}) failed. Verify your API key, model name, and network access.`,
    };
  }

  return {
    ok: true,
    mode: res.provider,
    modelUsed: res.model,
    latencyMs: Date.now() - started,
    reply: res.output,
  };
}

function inferBloomAndDifficulty(text = "") {
  const lower = text.toLowerCase();
  if (
    /\b(design|write a function|implement|construct|build|develop|create)\b/.test(
      lower
    )
  ) {
    return { bloomLevel: "Create", difficulty: "Hard", marks: 10 };
  }
  if (/\b(justify|evaluate|critique|defend|assess|recommend)\b/.test(lower)) {
    return { bloomLevel: "Evaluate", difficulty: "Hard", marks: 8 };
  }
  if (
    /\b(compare|analyze|analyse|differentiate|contrast|examine|detect)\b/.test(
      lower
    )
  ) {
    return { bloomLevel: "Analyze", difficulty: "Medium", marks: 8 };
  }
  if (/\b(trace|apply|solve|compute|calculate|show steps|insert)\b/.test(lower)) {
    return { bloomLevel: "Apply", difficulty: "Medium", marks: 3 };
  }
  if (/\b(explain|describe|summarize|why|interpret|minimises)\b/.test(lower)) {
    return { bloomLevel: "Understand", difficulty: "Easy", marks: 2 };
  }
  return { bloomLevel: "Remember", difficulty: "Easy", marks: 1 };
}

function matchOutcomeAndTopic(text = "", outcomes = [], topics = []) {
  const lower = text.toLowerCase();
  let matchedTopicObj = null;

  for (const t of topics) {
    const tWords = t.name
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);
    if (
      lower.includes(t.name.toLowerCase()) ||
      tWords.some((w) => lower.includes(w.replace(/s$/, "")))
    ) {
      matchedTopicObj = t;
      break;
    }
  }

  let bestOutcome =
    outcomes.find((o) => o.id === matchedTopicObj?.courseOutcomeId) ||
    outcomes[0] ||
    null;
  let bestScore = matchedTopicObj ? 2 : -1;

  for (const co of outcomes) {
    const words = `${co.title} ${co.description || ""}`
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);
    const hits = words.filter((w) => lower.includes(w.replace(/s$/, ""))).length;
    if (hits > bestScore) {
      bestScore = hits;
      bestOutcome = co;
    }
  }

  const matchedTopic =
    matchedTopicObj?.name ||
    topics.find((t) => t.courseOutcomeId === bestOutcome?.id)?.name ||
    bestOutcome?.title?.split(" ")[0] ||
    "Core Concepts";

  return {
    courseOutcomeId: bestOutcome?.id || "",
    courseOutcomeCode: bestOutcome?.code || "CO1",
    topicLabel: matchedTopic,
  };
}

export async function runPortalCopilot({
  user,
  message,
  history = [],
  contextData,
}) {
  const systemInstruction = `You are QBank AI, the institutional academic examination assistant for Lovely Professional University (LPU).
Current user: ${user.name} (Role: ${user.role}, Department: ${user.department}).
Live database snapshot: ${JSON.stringify(contextData)}.
Be concise, practical, and accurate to the snapshot above. Suggest concrete next actions inside QBank.`;

  const convoText = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`)
    .join("\n");

  const aiRes = await callConfiguredModel({
    systemInstruction,
    prompt: `${convoText ? convoText + "\n" : ""}User: ${message}`,
    expectJson: false,
  });

  if (aiRes) {
    return {
      reply: aiRes.output,
      mode: aiRes.provider,
      modelUsed: aiRes.model,
    };
  }

  // Offline smart institutional AI fallback grounded in live DB context
  const q = message.toLowerCase();
  const {
    courses = [],
    approvedCount = 0,
    inReviewCount = 0,
    papersCount = 0,
    pendingHodCount = 0,
    assessmentsCount = 0,
    coBreakdown = [],
    studentSummary = null,
  } = contextData || {};

  if (user.role === "STUDENT" && studentSummary) {
    if (
      q.includes("weak") ||
      q.includes("improve") ||
      q.includes("study") ||
      q.includes("co")
    ) {
      return {
        mode: "offline",
        modelUsed: "Offline AI",
        reply: `Based on your evaluated attempts (${studentSummary.completedCount} completed, average ${studentSummary.avgPct}%), focus on ${studentSummary.weakestCo || "higher-order CO4 Apply/Create items"}. Open Results to review explanations and suggested practice tags, or check Assessments for upcoming tests.`,
      };
    }
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      reply: `Hello ${user.name}! You have ${studentSummary.availableCount} scheduled/live assessment(s) and ${studentSummary.completedCount} completed exam(s) with an average score of ${studentSummary.avgPct}%. Visit Assessments to start an active test or Results to inspect your CO-wise breakdown.`,
    };
  }

  if (q.includes("gap") || q.includes("coverage") || q.includes("co")) {
    const lowCos = coBreakdown
      .filter((c) => c.count <= 3)
      .map((c) => `${c.courseCode} ${c.coCode} (${c.count} approved)`);
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      reply: lowCos.length
        ? `Bank coverage check across ${courses.length} courses (${approvedCount} total approved questions): Low inventory detected in ${lowCos.join(", ")}. Author and approve more questions in those COs before generating Set A/B/C papers.`
        : `All Course Outcomes across ${courses.length} courses currently have healthy approved question coverage (${approvedCount} approved questions total).`,
    };
  }

  if (q.includes("moderat") || q.includes("review") || q.includes("pending")) {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      reply: `There are currently ${inReviewCount} question(s) awaiting moderation and ${pendingHodCount} paper(s) awaiting HoD approval. Open the Moderation Queue to use the AI Review Drafter, verify CO/Bloom tags, and approve vetted questions into the bank.`,
    };
  }

  if (q.includes("blueprint") || q.includes("paper") || q.includes("set")) {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      reply: `You currently have ${papersCount} generated exam paper(s) across ${courses.length} courses. Open Blueprints to run the AI Blueprint Advisor for balanced CO/Bloom rows, or open Papers to manage each paper's isolated Question Set (add/remove/swap questions and set random per-student draw counts).`,
    };
  }

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    reply: `QBank Snapshot for ${user.role}: ${approvedCount} approved questions, ${inReviewCount} awaiting moderation, ${papersCount} exam papers (${pendingHodCount} pending HoD), and ${assessmentsCount} assessments across ${courses.length} courses. Ask me about CO coverage gaps, blueprint balancing, moderation backlog, or exam setup!`,
  };
}

export async function assistQuestionAuthoring({
  mode,
  prompt,
  type = "MCQ",
  course,
  outcomes = [],
  topics = [],
  existingText = "",
}) {
  const outcomeListStr = outcomes.map((o) => `${o.code}: ${o.title}`).join("; ");

  if (mode === "SUGGEST_TAGS") {
    const aiRes = await callConfiguredModel({
      systemInstruction: `You are an Outcome-Based Education (OBE) curriculum tagger. Return JSON with keys: courseOutcomeCode (one of ${outcomes
        .map((o) => o.code)
        .join(", ")}), bloomLevel (Remember|Understand|Apply|Analyze|Evaluate|Create), difficulty (Easy|Medium|Hard), topicLabel, marks (integer 1-10), explanation (concise marking scheme).`,
      prompt: `Course: ${course?.code} ${course?.title}\nOutcomes: ${outcomeListStr}\nQuestion: ${existingText}`,
      expectJson: true,
    });

    if (aiRes?.output?.bloomLevel) {
      const g = aiRes.output;
      const matchedCo =
        outcomes.find((o) => o.code === g.courseOutcomeCode) || outcomes[0];
      return {
        mode: aiRes.provider,
        modelUsed: aiRes.model,
        suggestion: {
          courseOutcomeId: matchedCo?.id || "",
          bloomLevel: g.bloomLevel,
          difficulty: g.difficulty || "Medium",
          topicLabel: g.topicLabel || "Core Concepts",
          marks: Number(g.marks) || 3,
          explanation: g.explanation || "",
        },
      };
    }

    const inferred = inferBloomAndDifficulty(existingText);
    const matched = matchOutcomeAndTopic(existingText, outcomes, topics);
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      suggestion: {
        courseOutcomeId: matched.courseOutcomeId,
        bloomLevel: inferred.bloomLevel,
        difficulty: inferred.difficulty,
        topicLabel: matched.topicLabel,
        marks: inferred.marks,
        explanation: `Marking scheme (${inferred.marks}m): Award marks for accurate ${matched.topicLabel} reasoning aligned with ${matched.courseOutcomeCode} (${inferred.bloomLevel} level).`,
      },
    };
  }

  // GENERATE_DRAFT mode
  const aiRes = await callConfiguredModel({
    systemInstruction: `You are an expert university professor for ${course?.code} ${course?.title}. Generate one ${type} question strictly as JSON with keys: text, options (array of 4 strings for MCQ, else []), correctAnswer (index "0".."3" for MCQ, "True"/"False" for TRUE_FALSE, or model answer string), explanation, bloomLevel, difficulty, courseOutcomeCode (one of ${outcomes
      .map((o) => o.code)
      .join(", ")}), topicLabel, marks (number), starterCode (for CODE), testCases (array of {input, expectedOutput, hidden} for CODE).`,
    prompt: `Topic / prompt: ${prompt || course?.title}\nOutcomes: ${outcomeListStr}`,
    expectJson: true,
  });

  if (aiRes?.output?.text) {
    const d = aiRes.output;
    const matchedCo =
      outcomes.find((o) => o.code === d.courseOutcomeCode) || outcomes[0];
    return {
      mode: aiRes.provider,
      modelUsed: aiRes.model,
      draft: {
        ...d,
        courseOutcomeId: matchedCo?.id || "",
      },
    };
  }

  const topicText =
    (prompt || "").trim() || topics[0]?.name || course?.title || "Data Structures";
  const matched = matchOutcomeAndTopic(topicText, outcomes, topics);
  const inferred = inferBloomAndDifficulty(
    type === "CODE"
      ? `implement ${topicText}`
      : type === "LONG"
      ? `analyze ${topicText}`
      : `explain ${topicText}`
  );

  if (type === "MCQ") {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      draft: {
        text: `Which statement best characterizes ${topicText} in ${course?.code || "this course"}?`,
        options: [
          `It optimizes core ${topicText} operations with predictable invariants`,
          `It requires O(n^3) extra space regardless of input size`,
          `It disables all ordering or structural constraints`,
          `It can only execute in single-element inputs`,
        ],
        correctAnswer: "0",
        explanation: `Option A accurately captures the defining invariant and complexity behavior of ${topicText}.`,
        courseOutcomeId: matched.courseOutcomeId,
        bloomLevel: "Understand",
        difficulty: "Easy",
        topicLabel: matched.topicLabel,
        marks: 1,
      },
    };
  }

  if (type === "TRUE_FALSE") {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      draft: {
        text: `True or False: Proper application of ${topicText} preserves core correctness invariants under standard edge cases.`,
        options: ["True", "False"],
        correctAnswer: "True",
        explanation: `True — when implemented per specification, ${topicText} maintains correctness across boundary inputs.`,
        courseOutcomeId: matched.courseOutcomeId,
        bloomLevel: "Remember",
        difficulty: "Easy",
        topicLabel: matched.topicLabel,
        marks: 1,
      },
    };
  }

  if (type === "MATCH") {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      draft: {
        text: `Match each ${topicText} concept with its corresponding property or complexity.`,
        options: [
          {
            left: `${topicText} Core Operation`,
            right: "Maintains structural invariant",
          },
          {
            left: `${topicText} Boundary Case`,
            right: "Handles empty or single-item input",
          },
          {
            left: `${topicText} Optimization`,
            right: "Reduces redundant traversal work",
          },
        ],
        correctAnswer: "",
        explanation: "Award 1 mark per accurately matched pair.",
        courseOutcomeId: matched.courseOutcomeId,
        bloomLevel: "Understand",
        difficulty: "Medium",
        topicLabel: matched.topicLabel,
        marks: 3,
      },
    };
  }

  if (type === "CODE") {
    return {
      mode: "offline",
      modelUsed: "Offline AI",
      draft: {
        text: `Write a Python function solve_${topicText
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")}(data) that processes input for ${topicText} and handles empty inputs cleanly. State time complexity.`,
        options: [],
        correctAnswer:
          "Optimal linear or logarithmic pass handling empty edge cases.",
        explanation:
          "Rubric: Correct logic (6m), Edge cases (2m), Complexity note (2m).",
        starterCode: `def solve(data):\n    if not data:\n        return None\n    # Implement ${topicText} logic\n    return data`,
        testCases: [
          { input: "[1, 2, 3]", expectedOutput: "[1, 2, 3]", hidden: false },
          { input: "[]", expectedOutput: "None", hidden: true },
        ],
        courseOutcomeId: matched.courseOutcomeId,
        bloomLevel: "Create",
        difficulty: "Hard",
        topicLabel: matched.topicLabel,
        marks: 10,
      },
    };
  }

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    draft: {
      text:
        type === "LONG"
          ? `Analyze ${topicText} in detail, comparing time/space trade-offs and real-world institutional use cases.`
          : `Trace or explain how ${topicText} works on a 4-step example and state its primary advantage.`,
      options: [],
      correctAnswer: `Key points: definition of ${topicText}, step-by-step trace/comparison, and complexity summary.`,
      explanation:
        type === "LONG"
          ? "Rubric: Core theory (3m), Comparative trade-offs (3m), Concrete example (2m)."
          : "Rubric: Correct steps (2m), Final answer & property (1m).",
      courseOutcomeId: matched.courseOutcomeId,
      bloomLevel: inferred.bloomLevel,
      difficulty: inferred.difficulty,
      topicLabel: matched.topicLabel,
      marks: type === "LONG" ? 8 : 3,
    },
  };
}

export async function adviseBlueprint({
  course,
  outcomes = [],
  totalMarks = 50,
  approvedQuestions = [],
}) {
  const inventory = outcomes.map((co) => {
    const coQs = approvedQuestions.filter((q) => q.courseOutcomeId === co.id);
    return {
      courseOutcomeId: co.id,
      code: co.code,
      title: co.title,
      total: coQs.length,
      mcq: coQs.filter((q) => q.type === "MCQ").length,
      short: coQs.filter((q) => q.type === "SHORT").length,
      long: coQs.filter((q) => q.type === "LONG").length,
      codeCount: coQs.filter((q) => q.type === "CODE").length,
    };
  });

  const aiRes = await callConfiguredModel({
    systemInstruction: `You are an OBE exam blueprint advisor. Given course CO inventory and target totalMarks (${totalMarks}), return JSON with: summary (string), gaps (array of strings), recommendedRows (array of {courseOutcomeCode, bloomLevel, difficulty, questionType, quantity, marksEach} whose quantity*marksEach sums close to ${totalMarks}).`,
    prompt: `Course: ${course?.code} ${course?.title}\nInventory: ${JSON.stringify(inventory)}`,
    expectJson: true,
  });

  if (aiRes && Array.isArray(aiRes.output?.recommendedRows)) {
    const g = aiRes.output;
    const mappedRows = g.recommendedRows.map((r, idx) => {
      const co =
        outcomes.find((o) => o.code === r.courseOutcomeCode) || outcomes[0];
      return {
        id: `ai-row-${idx + 1}`,
        courseOutcomeId: co?.id || "",
        bloomLevel: r.bloomLevel || "Understand",
        difficulty: r.difficulty || "Medium",
        questionType: r.questionType || "MCQ",
        quantity: Math.max(1, Number(r.quantity || 1)),
        marksEach: Math.max(1, Number(r.marksEach || 1)),
      };
    });
    return {
      mode: aiRes.provider,
      modelUsed: aiRes.model,
      summary: g.summary,
      gaps: g.gaps || [],
      recommendedRows: mappedRows,
    };
  }

  const gaps = [];
  const recommendedRows = [];
  let remainingMarks = Number(totalMarks) || 50;

  for (const inv of inventory) {
    if (inv.total < 2) {
      gaps.push(
        `${inv.code} (${inv.title}) has only ${inv.total} approved question(s) — author more before generating alternate sets.`
      );
    }
  }

  const marksPerCo = Math.max(
    1,
    Math.floor(remainingMarks / Math.max(1, outcomes.length))
  );
  outcomes.forEach((co, idx) => {
    const coQs = approvedQuestions.filter((q) => q.courseOutcomeId === co.id);
    const isLast = idx === outcomes.length - 1;
    const targetSlice = isLast
      ? remainingMarks
      : Math.min(remainingMarks, marksPerCo);
    if (targetSlice <= 0) return;

    const hasCode = coQs.some((q) => q.type === "CODE");
    const hasLong = coQs.some((q) => q.type === "LONG");
    const hasShort = coQs.some((q) => q.type === "SHORT");

    if (hasCode && targetSlice >= 10) {
      recommendedRows.push({
        id: `ai-row-${idx + 1}`,
        courseOutcomeId: co.id,
        bloomLevel: "Create",
        difficulty: "Hard",
        questionType: "CODE",
        quantity: 1,
        marksEach: 10,
      });
      remainingMarks -= 10;
    } else if (hasLong && targetSlice >= 8) {
      recommendedRows.push({
        id: `ai-row-${idx + 1}`,
        courseOutcomeId: co.id,
        bloomLevel: "Analyze",
        difficulty: "Medium",
        questionType: "LONG",
        quantity: 1,
        marksEach: 8,
      });
      remainingMarks -= 8;
    } else if (hasShort && targetSlice >= 3) {
      const qty = Math.max(1, Math.floor(targetSlice / 3));
      recommendedRows.push({
        id: `ai-row-${idx + 1}`,
        courseOutcomeId: co.id,
        bloomLevel: "Apply",
        difficulty: "Medium",
        questionType: "SHORT",
        quantity: qty,
        marksEach: 3,
      });
      remainingMarks -= qty * 3;
    } else {
      const qty = Math.max(1, targetSlice);
      recommendedRows.push({
        id: `ai-row-${idx + 1}`,
        courseOutcomeId: co.id,
        bloomLevel: "Remember",
        difficulty: "Easy",
        questionType: "MCQ",
        quantity: qty,
        marksEach: 1,
      });
      remainingMarks -= qty;
    }
  });

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    summary: `Built a ${recommendedRows.length}-row blueprint across ${outcomes.length} Course Outcomes using your live approved bank (${approvedQuestions.length} approved items).`,
    gaps,
    recommendedRows,
  };
}

export async function assistModerationReview({ question }) {
  const aiRes = await callConfiguredModel({
    systemInstruction: `You are an academic Question Bank Moderator. Audit the question's Bloom verb alignment, clarity, difficulty, and marking scheme. Return JSON: { comment: string, tagChecks: { co: boolean, bloom: boolean, difficulty: boolean, topic: boolean }, verdictSuggestion: "APPROVE" | "REQUEST_CHANGES" }.`,
    prompt: `Type: ${question.type}\nCourse: ${question.course?.code}\nCO: ${question.courseOutcome?.code}\nBloom: ${question.bloomLevel}\nDifficulty: ${question.difficulty}\nTopic: ${question.topicLabel}\nText: ${question.text}\nExplanation: ${question.explanation}`,
    expectJson: true,
  });

  if (aiRes?.output?.comment) {
    return {
      mode: aiRes.provider,
      modelUsed: aiRes.model,
      review: aiRes.output,
    };
  }

  const inferred = inferBloomAndDifficulty(question.text);
  const bloomAligned = inferred.bloomLevel === question.bloomLevel;
  const hasExplanation = Boolean(
    question.explanation && question.explanation.trim().length > 10
  );

  let codeOk = true;
  if (question.type === "CODE") {
    try {
      const cfg = JSON.parse(question.codeConfigJson || "{}");
      codeOk = Array.isArray(cfg.testCases) && cfg.testCases.length >= 2;
    } catch {
      codeOk = false;
    }
  }

  const issues = [];
  if (!bloomAligned) {
    issues.push(
      `Prompt phrasing aligns closer to "${inferred.bloomLevel}" than "${question.bloomLevel}".`
    );
  }
  if (!hasExplanation) {
    issues.push("Please add a detailed marking scheme / explanation for graders.");
  }
  if (!codeOk) {
    issues.push("Add at least 2 test cases (including an edge/hidden case).");
  }

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    review: {
      comment:
        issues.length === 0
          ? `Question is clear, aligned with ${question.courseOutcome?.code} (${question.bloomLevel}, ${question.difficulty}), and ready for approval.`
          : issues.join(" "),
      tagChecks: {
        co: true,
        bloom: bloomAligned,
        difficulty: true,
        topic: Boolean(question.topicLabel),
      },
      verdictSuggestion: issues.length === 0 ? "APPROVE" : "REQUEST_CHANGES",
    },
  };
}

export async function assistStudentStudyCoach({ attempt, coList = [] }) {
  const aiRes = await callConfiguredModel({
    systemInstruction: `You are a supportive university academic tutor. Given a student's exam score and CO-wise breakdown, write a concise 3-bullet personalized study plan (under 90 words).`,
    prompt: `Exam: ${attempt.assessment?.title}\nScore: ${attempt.totalScore}/${attempt.maxScore}\nCO breakdown: ${JSON.stringify(coList)}`,
    expectJson: false,
  });

  if (aiRes) {
    return {
      mode: aiRes.provider,
      modelUsed: aiRes.model,
      coachingText: aiRes.output,
    };
  }

  const sorted = [...coList].sort((a, b) => {
    const pctA = a.max > 0 ? a.earned / a.max : 1;
    const pctB = b.max > 0 ? b.earned / b.max : 1;
    return pctA - pctB;
  });
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    coachingText: weakest
      ? `• Strongest area: ${strongest.code} (${strongest.earned}/${strongest.max}) — retain this momentum.\n• Priority focus: ${weakest.code} (${weakest.title}, ${weakest.earned}/${weakest.max}) — review worked examples and trace edge cases.\n• Next step: Practice 3 Medium/Hard Apply & Analyze questions in ${weakest.code} before your next scheduled assessment.`
      : "Review the question-by-question breakdown below and revisit any partial or missed explanations.",
  };
}
