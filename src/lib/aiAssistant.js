import prisma from "./prisma.js";
import { logError } from "./logger.js";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export const DEFAULT_GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];

export function resolveEnvAiConfig() {
  const keys = [
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_API_KEY_3,
  ]
    .map((k) => (k || "").trim())
    .filter(Boolean);

  if (keys.length > 0) {
    return {
      provider: "groq",
      model: (process.env.GROQ_MODEL || "qwen/qwen3.8-27b").trim(),
      apiKeys: keys,
      source: "env",
    };
  }

  return {
    provider: "offline",
    model: "qbank-offline-engine",
    apiKeys: [],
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
      const dbKeys = Array.isArray(parsed?.apiKeys)
        ? parsed.apiKeys.map((k) => String(k || "").trim()).filter(Boolean)
        : parsed?.apiKey
        ? [String(parsed.apiKey).trim()].filter(Boolean)
        : [];

      if (parsed?.provider === "groq" && dbKeys.length > 0) {
        return {
          provider: "groq",
          model: parsed.model || "qwen/qwen3.8-27b",
          apiKeys: dbKeys,
          source: "database",
        };
      }
      if (parsed?.provider === "offline") {
        return {
          provider: "offline",
          model: "qbank-offline-engine",
          apiKeys: [],
          source: "database",
        };
      }
    }
  } catch {}

  return resolveEnvAiConfig();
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
 * Calls Groq AI REST API (/chat/completions) using built-in fetch().
 * Automatically rotates across up to 3 configured Groq API keys on 401/429/5xx,
 * and falls back across Groq models if a model returns 404/503.
 */
async function callGroqModel({
  systemInstruction,
  prompt,
  expectJson = false,
  configOverride = null,
}) {
  const cfg = configOverride || (await getActiveAiConfig());
  const keys = Array.isArray(cfg?.apiKeys) ? cfg.apiKeys.filter(Boolean) : [];
  if (!cfg || cfg.provider !== "groq" || keys.length === 0) {
    return null;
  }

  const candidateModels = Array.from(
    new Set([
      cfg.model || "qwen/qwen3.8-27b",
      "qwen/qwen3.8-27b",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
    ])
  );

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx++) {
    const apiKey = keys[keyIdx];
    for (const model of candidateModels) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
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

        if (res.status === 401 || res.status === 429) {
          // Key exhausted or invalid -> try next Groq key
          break;
        }
        if (res.status === 404 || res.status === 503) {
          // Try next Groq model
          continue;
        }
        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          logError(
            "AiAssistant:GroqHTTP",
            new Error(`Groq ${res.status}: ${errText.slice(0, 200)}`)
          );
          break;
        }

        const data = await res.json();
        const rawContent = data?.choices?.[0]?.message?.content || "";
        const text = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        if (!text) continue;

        return {
          output: expectJson ? parseJsonSafe(text) : text,
          provider: "groq",
          model,
          keySlot: keyIdx + 1,
        };
      } catch (err) {
        logError("AiAssistant:GroqCall", err, { keySlot: keyIdx + 1 });
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  return null;
}

export async function testAiConnection(config) {
  const started = Date.now();
  const keys = Array.isArray(config?.apiKeys) ? config.apiKeys.filter(Boolean) : [];

  if (!config || config.provider === "offline" || keys.length === 0) {
    return {
      ok: keys.length === 0 && config?.provider === "groq" ? false : true,
      mode: "offline",
      modelUsed: "qbank-offline-engine",
      latencyMs: Date.now() - started,
      reply:
        keys.length === 0 && config?.provider === "groq"
          ? undefined
          : "Built-in Smart Offline Institutional AI Engine is active.",
      error:
        keys.length === 0 && config?.provider === "groq"
          ? "Please enter at least one Groq API key (gsk_...) to test."
          : undefined,
    };
  }

  const res = await callGroqModel({
    systemInstruction: "Reply in one short sentence confirming Groq AI is online.",
    prompt: "Say: LPU QBank Groq AI connected successfully.",
    expectJson: false,
    configOverride: config,
  });

  if (!res) {
    return {
      ok: false,
      mode: "groq",
      modelUsed: config.model || "llama-3.3-70b-versatile",
      latencyMs: Date.now() - started,
      error: `Could not reach Groq AI (${config.model}) using the ${keys.length} configured key(s). Verify your gsk_... key(s) and outbound internet access.`,
    };
  }

  return {
    ok: true,
    mode: "groq",
    modelUsed: `${res.model} (Key #${res.keySlot})`,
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
Snapshot guide:
- totalUsers, userCountsByRole (STUDENT, FACULTY, MODERATOR, HOD, ADMIN), userCountsByStatus, and studentStats contain live registered user counts across the institution.
- totalQuestionsInBank, questionsByStatus, and myQuestionsCount / myQuestionsByStatus contain live question counts.
- studentSummary is ONLY the current logged-in student's personal attempt summary (it is null when the current user is ADMIN/FACULTY/MODERATOR/HOD; use studentStats / userCountsByRole.STUDENT for student enrollment counts).
Be concise, practical, and accurate to the snapshot above. Suggest concrete next actions inside QBank.`;

  const convoText = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`)
    .join("\n");

  const cfg = await getActiveAiConfig();
  const aiRes = await callGroqModel({
    systemInstruction,
    prompt: `${convoText ? convoText + "\n" : ""}User: ${message}`,
    expectJson: false,
    configOverride: cfg,
  });

  if (aiRes) {
    return {
      reply: aiRes.output,
      mode: "groq",
      modelUsed: aiRes.model,
    };
  }

  const fallbackNote =
    cfg.provider === "groq"
      ? `\n\n[Note: Groq AI (${cfg.model}) was unreachable — answered via Offline AI.]`
      : "";

  const q = message.toLowerCase().trim();
  const {
    courses = [],
    approvedCount = 0,
    inReviewCount = 0,
    pendingList = [],
    papersCount = 0,
    recentPapers = [],
    pendingHodCount = 0,
    assessmentsCount = 0,
    upcomingAssessments = [],
    totalUsers = 0,
    userCountsByRole = {},
    studentStats = null,
    flaggedCount = 0,
    myQuestionsCount = 0,
    myQuestionsByStatus = {},
    coBreakdown = [],
    studentSummary = null,
  } = contextData || {};

  const replyWith = (text) => ({
    mode: "offline",
    modelUsed: "Offline AI",
    reply: `${text}${fallbackNote}`,
  });

  if (
    (q.includes("i created") ||
      q.includes("my question") ||
      q.includes("i authored") ||
      q.includes("how many question") ||
      q.includes("how much question")) &&
    !q.includes("draft")
  ) {
    const statusParts = Object.entries(myQuestionsByStatus)
      .map(([st, cnt]) => `${cnt} ${st.toLowerCase().replace("_", " ")}`)
      .join(", ");
    return replyWith(
      `You (${user.name}) have authored ${myQuestionsCount} question(s) in the bank${statusParts ? ` (${statusParts})` : ""}. Total approved questions across all faculty: ${approvedCount}.`
    );
  }

  if (/^(hi|hello|hey|namaste|good morning|good evening)\b/.test(q)) {
    return replyWith(
      `Hello ${user.name}! I'm ready to help in your ${user.role} workspace. Ask me about a course (like CS201 or INT257), CO coverage gaps, pending reviews, upcoming exams, or ask me to draft a sample question.`
    );
  }

  if (user.role === "STUDENT" && studentSummary) {
    if (
      q.includes("weak") ||
      q.includes("improve") ||
      q.includes("study") ||
      /\bcos?\b/.test(q)
    ) {
      return replyWith(
        `Based on your evaluated attempts (${studentSummary.completedCount} completed, average ${studentSummary.avgPct}%), your priority area is ${studentSummary.weakestCo || "CO4 (Hashing & Design)"}. Open Results → ✦ AI study plan for a CO-by-CO revision guide.`
      );
    }
    if (q.includes("exam") || q.includes("test") || q.includes("assessment")) {
      const openList = upcomingAssessments
        .filter((a) => ["SCHEDULED", "LIVE"].includes(a.status))
        .map((a) => `${a.courseCode} ${a.title} (${a.status})`)
        .join(", ");
      return replyWith(
        openList
          ? `Available exams for you: ${openList}. Open Assessments in the sidebar to begin.`
          : `No live exams are scheduled right now. You have completed ${studentSummary.completedCount} exam(s) with a ${studentSummary.avgPct}% average.`
      );
    }
  }

  const matchedCourse = courses.find(
    (c) =>
      q.includes(c.code.toLowerCase()) || q.includes(c.title.toLowerCase())
  );
  if (matchedCourse) {
    return replyWith(
      `${matchedCourse.code} · ${matchedCourse.title} (${matchedCourse.semester}):\n• Questions in bank: ${matchedCourse.totalQuestions}\n• Course Outcomes (${matchedCourse.outcomesCount}): ${(matchedCourse.outcomes || []).join("; ")}`
    );
  }

  if (q.includes("course") || q.includes("subject")) {
    const summary = courses
      .map(
        (c) =>
          `• ${c.code} ${c.title}: ${c.totalQuestions} questions, ${c.outcomesCount} COs`
      )
      .join("\n");
    return replyWith(`Active institutional courses (${courses.length}):\n${summary}`);
  }

  if (
    q.includes("mcq") ||
    q.includes("draft") ||
    q.includes("generate") ||
    q.includes("write a question") ||
    q.includes("question on") ||
    q.includes("question about")
  ) {
    const topicMatch = message
      .replace(
        /^(please\s+)?(generate|write|create|give me|draft)\s+(an?\s+)?(mcq|short|long|code)?\s*(question)?\s*(on|about|for)?\s*/i,
        ""
      )
      .trim();
    const topic = topicMatch || "Binary Search Trees";
    return replyWith(
      `Here is a sample MCQ draft on "${topic}":\n\nQ: Which property accurately defines ${topic}?\nA) Preserves core structural invariant and predictable complexity\nB) Requires unbounded memory for single-element lookup\nC) Disables deterministic ordering across nodes\nD) Executes only on static compile-time constants\nAnswer: A | Bloom: Understand | Difficulty: Easy\n\nTip: Use Question Bank → + New question → ✦ Generate draft to customize all 6 question types.`
    );
  }

  if (q.includes("bloom")) {
    return replyWith(
      "Bloom's Taxonomy has 6 cognitive levels used in QBank: 1) Remember (define/state), 2) Understand (explain/summarize), 3) Apply (trace/solve), 4) Analyze (compare/differentiate), 5) Evaluate (justify/critique), and 6) Create (design/implement)."
    );
  }
  if (
    q.includes("kr-20") ||
    q.includes("reliability") ||
    q.includes("discrimination") ||
    q.includes("difficulty index")
  ) {
    return replyWith(
      "Item Analysis metrics in QBank:\n• Difficulty Index (p): Share of students answering correctly (0.30–0.80 is ideal; >0.85 is Too Easy).\n• Discrimination (D): Top group score minus bottom group score (negative D indicates a flawed key or distractor).\n• KR-20 Reliability: Internal consistency across test items (target ≥ 0.70)."
    );
  }
  if (
    q.includes("ssr") ||
    q.includes("ssg") ||
    q.includes("isr") ||
    q.includes("app router") ||
    q.includes("server action")
  ) {
    return replyWith(
      "INT257 Next.js Rendering & Architecture in QBank:\n• SSG/ISR: Public landing page (/) revalidates every 60s.\n• SSR: Dashboard, Papers, Results & Item Analysis fetch fresh SQLite data via Server Components.\n• Server Actions & Route Handlers: Contact form, question mutations, blueprints, and exam auto-save."
    );
  }

  if (
    q.includes("gap") ||
    q.includes("coverage") ||
    q.includes("course outcome") ||
    /\bcos?\b/.test(q)
  ) {
    const lowCos = coBreakdown
      .filter((c) => c.count <= 3)
      .map((c) => `${c.courseCode} ${c.coCode} (${c.count} approved)`);
    return replyWith(
      lowCos.length
        ? `Bank coverage check (${approvedCount} total approved): Low inventory in ${lowCos.join(", ")}. Author and approve more questions in those COs before generating Set A/B/C papers.`
        : `All Course Outcomes across ${courses.length} courses have healthy coverage (${approvedCount} approved questions total).`
    );
  }

  if (
    q.includes("moderat") ||
    q.includes("review") ||
    q.includes("pending") ||
    q.includes("hod") ||
    q.includes("approve")
  ) {
    return replyWith(
      `Pending Governance:\n• Questions awaiting moderation: ${inReviewCount}${pendingList.length ? `\n  (${pendingList.join("; ")})` : ""}\n• Exam papers awaiting HoD approval: ${pendingHodCount}\n\nOpen Moderation or Papers to review and approve.`
    );
  }

  if (
    q.includes("blueprint") ||
    q.includes("paper") ||
    /\bsets?\b/.test(q) ||
    q.includes("random")
  ) {
    const paperLines = recentPapers
      .slice(0, 4)
      .map(
        (p) =>
          `• ${p.courseCode} ${p.title} (${p.setLabel}): ${p.poolSize} in set, draws ${p.questionCount || p.poolSize}/student [${p.status}]`
      )
      .join("\n");
    return replyWith(
      `You have ${papersCount} exam paper(s). Each paper owns an isolated Question Set:\n${paperLines || "No papers generated yet."}\n\nOpen Papers → Manage set & preview to add, remove, swap, or change the random per-student count.`
    );
  }

  if (
    q.includes("assessment") ||
    q.includes("exam") ||
    q.includes("test") ||
    q.includes("schedule") ||
    q.includes("upcoming")
  ) {
    const list = upcomingAssessments
      .map((a) => `• ${a.courseCode} · ${a.title} [${a.status}]`)
      .join("\n");
    return replyWith(
      `Assessments (${assessmentsCount} total):\n${list || "None scheduled yet."}`
    );
  }

  if (
    q.includes("student") ||
    q.includes("faculty") ||
    q.includes("user") ||
    q.includes("role") ||
    q.includes("admin") ||
    q.includes("flag") ||
    q.includes("analysis")
  ) {
    const roleSummary = Object.entries(userCountsByRole)
      .map(([role, count]) => `${count} ${role}`)
      .join(", ");
    const studentCount =
      studentStats?.totalStudents ?? userCountsByRole.STUDENT ?? 0;
    const studentStatus = studentStats?.byStatus
      ? Object.entries(studentStats.byStatus)
          .map(([st, cnt]) => `${cnt} ${st.toLowerCase()}`)
          .join(", ")
      : "";
    return replyWith(
      `Institution Overview: ${totalUsers} registered user(s)${roleSummary ? ` (${roleSummary})` : ""}, including ${studentCount} student(s)${studentStatus ? ` (${studentStatus})` : ""}, ${approvedCount} approved questions, and ${flaggedCount} item-analysis flagged question(s).`
    );
  }

  return replyWith(
    `I received: "${message}". Connect your Groq API keys under Users & Courses → ✦ AI Model (or GROQ_API_KEY in .env) for live Groq responses.\n\nMeanwhile, ask me about:\n• "How many questions did I create?"\n• Any course (e.g. "Show INT257" or "List courses")\n• "Upcoming assessments" or "Show my papers"\n• "Draft an MCQ on AVL trees" or "Explain KR-20 reliability"`
  );
}

const VALID_BLOOM = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"];
const VALID_DIFF = ["Easy", "Medium", "Hard"];
const VALID_LANGS = ["python 3", "javascript", "cpp"];

function normalizeChoice(value, list, fallback) {
  const s = String(value || "").trim().toLowerCase();
  return list.find((v) => v.toLowerCase() === s) || fallback;
}

function normalizeMcqCorrectIndex(rawCorrect, options) {
  const str = String(rawCorrect ?? "0").trim();
  if (/^[0-3]$/.test(str)) return str;
  const letterMap = { a: "0", b: "1", c: "2", d: "3" };
  const lower = str.toLowerCase();
  if (letterMap[lower]) return letterMap[lower];
  const optLetterMatch = lower.match(/^(?:option\s*)?([a-d])(?:\b|[).:])/);
  if (optLetterMatch && letterMap[optLetterMatch[1]]) {
    return letterMap[optLetterMatch[1]];
  }
  const idx = options.findIndex(
    (o) => String(o).trim().toLowerCase() === lower
  );
  return idx >= 0 && idx < 4 ? String(idx) : "0";
}

function normalizeDraftFields(raw, type, course, outcomes, topics, promptText) {
  const fallback = buildOfflineDraft({
    prompt: promptText,
    type,
    course,
    outcomes,
    topics,
  });

  const d = raw && typeof raw === "object" ? raw : {};
  const matchedCo =
    outcomes.find((o) => o.code === d.courseOutcomeCode) ||
    outcomes.find((o) => o.id === d.courseOutcomeId) ||
    outcomes.find((o) => o.id === fallback.courseOutcomeId) ||
    outcomes[0];

  const text = String(d.text || "").trim() || fallback.text;
  const bloomLevel = normalizeChoice(d.bloomLevel, VALID_BLOOM, fallback.bloomLevel);
  const difficulty = normalizeChoice(d.difficulty, VALID_DIFF, fallback.difficulty);
  const topicLabel = String(d.topicLabel || "").trim() || fallback.topicLabel;
  const marks = Math.min(20, Math.max(1, Number(d.marks) || fallback.marks || 1));
  const explanation = String(d.explanation || "").trim() || fallback.explanation;

  const base = {
    text,
    explanation,
    courseOutcomeId: matchedCo?.id || "",
    courseOutcomeCode: matchedCo?.code || fallback.courseOutcomeCode || "CO1",
    bloomLevel,
    difficulty,
    topicLabel,
    marks,
  };

  if (type === "MCQ") {
    const rawOpts = Array.isArray(d.options) ? d.options.map((o) => String(o || "").trim()).filter(Boolean) : [];
    const options = [0, 1, 2, 3].map((i) => rawOpts[i] || fallback.options[i]);
    return {
      ...base,
      options,
      correctAnswer: normalizeMcqCorrectIndex(d.correctAnswer, options),
    };
  }

  if (type === "TRUE_FALSE") {
    const tf = String(d.correctAnswer || "").trim().toLowerCase() === "false" ? "False" : "True";
    return {
      ...base,
      options: ["True", "False"],
      correctAnswer: tf,
    };
  }

  if (type === "MATCH") {
    const rawPairs = Array.isArray(d.options)
      ? d.options
          .map((p) =>
            p && typeof p === "object"
              ? { left: String(p.left || "").trim(), right: String(p.right || "").trim() }
              : null
          )
          .filter((p) => p && p.left && p.right)
      : [];
    const pairs = rawPairs.length >= 2 ? rawPairs : fallback.options;
    return {
      ...base,
      options: pairs,
      correctAnswer: "",
    };
  }

  if (type === "CODE") {
    const langRaw = String(d.language || "").trim().toLowerCase();
    const language =
      langRaw.includes("js") || langRaw.includes("node")
        ? "javascript"
        : langRaw.includes("c++") || langRaw.includes("cpp")
          ? "cpp"
          : normalizeChoice(d.language, VALID_LANGS, "python 3");
    const timeLimitSec = Math.min(10, Math.max(1, Number(d.timeLimitSec) || 2));
    const starterCode = String(d.starterCode || "").trim() || fallback.starterCode;
    const rawCases = Array.isArray(d.testCases)
      ? d.testCases
          .map((tc) => ({
            input: String(tc?.input ?? "").trim(),
            expectedOutput: String(tc?.expectedOutput ?? "").trim(),
            hidden: Boolean(tc?.hidden),
          }))
          .filter((tc) => tc.input || tc.expectedOutput)
      : [];
    return {
      ...base,
      options: [],
      correctAnswer: String(d.correctAnswer || "").trim() || fallback.correctAnswer,
      language,
      timeLimitSec,
      starterCode,
      testCases: rawCases.length ? rawCases : fallback.testCases,
    };
  }

  return {
    ...base,
    options: [],
    correctAnswer: String(d.correctAnswer || "").trim() || fallback.correctAnswer,
  };
}

function buildOfflineDraft({
  prompt,
  type = "MCQ",
  course,
  outcomes = [],
  topics = [],
  variantIndex = 0,
}) {
  const topicText =
    (prompt || "").trim() ||
    topics[variantIndex % Math.max(1, topics.length)]?.name ||
    course?.title ||
    "Data Structures";
  const matched = matchOutcomeAndTopic(topicText, outcomes, topics);
  const inferred = inferBloomAndDifficulty(
    type === "CODE"
      ? `implement ${topicText}`
      : type === "LONG"
      ? `analyze ${topicText}`
      : `explain ${topicText}`
  );
  const tagNote = variantIndex > 0 ? ` (Set ${variantIndex + 1})` : "";

  if (type === "MCQ") {
    return {
      text: `Which statement best characterizes ${topicText}${tagNote} in ${course?.code || "this course"}?`,
      options: [
        `It optimizes core ${topicText} operations with predictable invariants`,
        `It requires O(n^3) extra space regardless of input size`,
        `It disables all ordering or structural constraints`,
        `It can only execute on single-element inputs`,
      ],
      correctAnswer: "0",
      explanation: `Option A accurately captures the defining invariant and complexity behavior of ${topicText}.`,
      courseOutcomeId: matched.courseOutcomeId,
      courseOutcomeCode: matched.courseOutcomeCode,
      bloomLevel: "Understand",
      difficulty: "Easy",
      topicLabel: matched.topicLabel,
      marks: 1,
    };
  }

  if (type === "TRUE_FALSE") {
    return {
      text: `True or False: Proper application of ${topicText}${tagNote} preserves core correctness invariants under standard edge cases.`,
      options: ["True", "False"],
      correctAnswer: "True",
      explanation: `True — when implemented per specification, ${topicText} maintains correctness across boundary inputs.`,
      courseOutcomeId: matched.courseOutcomeId,
      courseOutcomeCode: matched.courseOutcomeCode,
      bloomLevel: "Remember",
      difficulty: "Easy",
      topicLabel: matched.topicLabel,
      marks: 1,
    };
  }

  if (type === "MATCH") {
    return {
      text: `Match each ${topicText}${tagNote} concept with its corresponding property or complexity.`,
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
      courseOutcomeCode: matched.courseOutcomeCode,
      bloomLevel: "Understand",
      difficulty: "Medium",
      topicLabel: matched.topicLabel,
      marks: 3,
    };
  }

  if (type === "CODE") {
    return {
      text: `Write a Python function solve_${topicText
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")}(data) that processes input for ${topicText}${tagNote} and handles empty inputs cleanly. State time complexity.`,
      options: [],
      correctAnswer:
        "Optimal linear or logarithmic pass handling empty edge cases.",
      explanation:
        "Rubric: Correct logic (6m), Edge cases (2m), Complexity note (2m).",
      language: "python 3",
      timeLimitSec: 2,
      starterCode: `def solve(data):\n    if not data:\n        return None\n    # Implement ${topicText} logic\n    return data`,
      testCases: [
        { input: "[1, 2, 3]", expectedOutput: "[1, 2, 3]", hidden: false },
        { input: "[]", expectedOutput: "None", hidden: true },
      ],
      courseOutcomeId: matched.courseOutcomeId,
      courseOutcomeCode: matched.courseOutcomeCode,
      bloomLevel: "Create",
      difficulty: "Hard",
      topicLabel: matched.topicLabel,
      marks: 10,
    };
  }

  return {
    text:
      type === "LONG"
        ? `Analyze ${topicText}${tagNote} in detail, comparing time/space trade-offs and real-world institutional use cases.`
        : `Trace or explain how ${topicText}${tagNote} works on a 4-step example and state its primary advantage.`,
    options: [],
    correctAnswer: `Key points: definition of ${topicText}, step-by-step trace/comparison, and complexity summary.`,
    explanation:
      type === "LONG"
        ? "Rubric: Core theory (3m), Comparative trade-offs (3m), Concrete example (2m)."
        : "Rubric: Correct steps (2m), Final answer & property (1m).",
    courseOutcomeId: matched.courseOutcomeId,
    courseOutcomeCode: matched.courseOutcomeCode,
    bloomLevel: inferred.bloomLevel,
    difficulty: inferred.difficulty,
    topicLabel: matched.topicLabel,
    marks: type === "LONG" ? 8 : 3,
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
    const aiRes = await callGroqModel({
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
        mode: "groq",
        modelUsed: aiRes.model,
        suggestion: {
          courseOutcomeId: matchedCo?.id || "",
          bloomLevel: normalizeChoice(g.bloomLevel, VALID_BLOOM, "Apply"),
          difficulty: normalizeChoice(g.difficulty, VALID_DIFF, "Medium"),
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

  const aiRes = await callGroqModel({
    systemInstruction: `You are an expert university professor for ${course?.code} ${course?.title}. Generate one ${type} question strictly as JSON populating EVERY applicable field:
- text: complete question prompt
- options: for MCQ, array of 4 strings; for MATCH, array of 3-4 objects {left, right}; for TRUE_FALSE, ["True","False"]; else []
- correctAnswer: for MCQ, index string "0".."3"; for TRUE_FALSE, "True" or "False"; for SHORT/LONG/CODE, thorough model answer / key points string; for MATCH, ""
- explanation: clear marking scheme / answer explanation
- bloomLevel: one of Remember|Understand|Apply|Analyze|Evaluate|Create
- difficulty: Easy|Medium|Hard
- courseOutcomeCode: one of ${outcomes.map((o) => o.code).join(", ")}
- topicLabel: short topic name
- marks: integer (1-15)
- language: for CODE, one of "python 3"|"javascript"|"cpp"
- timeLimitSec: for CODE, integer (1-10)
- starterCode: for CODE, runnable starter code stub
- testCases: for CODE, array of 2-3 {input, expectedOutput, hidden}`,
    prompt: `Topic / prompt: ${prompt || course?.title}\nOutcomes: ${outcomeListStr}`,
    expectJson: true,
  });

  if (aiRes?.output?.text) {
    return {
      mode: "groq",
      modelUsed: aiRes.model,
      draft: normalizeDraftFields(
        aiRes.output,
        type,
        course,
        outcomes,
        topics,
        prompt
      ),
    };
  }

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    draft: buildOfflineDraft({ prompt, type, course, outcomes, topics }),
  };
}

export async function assistQuestionBatch({
  prompt,
  slots = [{ index: 0, type: "MCQ" }],
  course,
  outcomes = [],
  topics = [],
}) {
  const safeSlots = Array.isArray(slots) && slots.length
    ? slots.slice(0, 20)
    : [{ index: 0, type: "MCQ" }];

  if (safeSlots.length === 1) {
    const single = await assistQuestionAuthoring({
      mode: "GENERATE_DRAFT",
      prompt,
      type: safeSlots[0].type || "MCQ",
      course,
      outcomes,
      topics,
    });
    return {
      mode: single.mode,
      modelUsed: single.modelUsed,
      drafts: [single.draft],
    };
  }

  const outcomeListStr = outcomes.map((o) => `${o.code}: ${o.title}`).join("; ");
  const topicListStr = topics.map((t) => t.name).join(", ");
  const slotSpec = safeSlots
    .map((s, idx) => `#${idx + 1}: type=${s.type || "MCQ"}`)
    .join(", ");

  const aiRes = await callGroqModel({
    systemInstruction: `You are an expert university professor for ${course?.code} ${course?.title}.
Generate ${safeSlots.length} DISTINCT, non-overlapping exam questions strictly as JSON: {"questions": [ ... ]}.
Each array entry i (0 to ${safeSlots.length - 1}) MUST match its requested type (${slotSpec}) and populate EVERY applicable field:
- text: complete question prompt
- options: for MCQ, array of 4 strings; for MATCH, array of 3 objects {left, right}; for TRUE_FALSE, ["True","False"]; else []
- correctAnswer: for MCQ, "0".."3"; for TRUE_FALSE, "True" or "False"; for SHORT/LONG/CODE, complete model answer string; for MATCH, ""
- explanation: marking scheme / explanation
- bloomLevel: Remember|Understand|Apply|Analyze|Evaluate|Create
- difficulty: Easy|Medium|Hard
- courseOutcomeCode: one of ${outcomes.map((o) => o.code).join(", ")}
- topicLabel: concise topic label
- marks: integer
- language: for CODE, "python 3"|"javascript"|"cpp"
- timeLimitSec: for CODE, integer 1-10
- starterCode: for CODE, starter code stub
- testCases: for CODE, array of 2 {input, expectedOutput, hidden}`,
    prompt: `Course: ${course?.code} ${course?.title}
Topic / focus: ${prompt || topicListStr || course?.title}
Outcomes: ${outcomeListStr}
Slots to generate (${safeSlots.length}): ${slotSpec}`,
    expectJson: true,
  });

  const rawArray = Array.isArray(aiRes?.output?.questions)
    ? aiRes.output.questions
    : null;

  if (rawArray && rawArray.length > 0) {
    const drafts = safeSlots.map((slot, i) => {
      const slotType = String(slot.type || "MCQ").toUpperCase();
      const candidate = rawArray[i];
      if (candidate && candidate.text) {
        return normalizeDraftFields(
          candidate,
          slotType,
          course,
          outcomes,
          topics,
          prompt
        );
      }
      return buildOfflineDraft({
        prompt,
        type: slotType,
        course,
        outcomes,
        topics,
        variantIndex: i,
      });
    });

    return {
      mode: "groq",
      modelUsed: aiRes.model,
      drafts,
    };
  }

  return {
    mode: "offline",
    modelUsed: "Offline AI",
    drafts: safeSlots.map((slot, i) =>
      buildOfflineDraft({
        prompt,
        type: String(slot.type || "MCQ").toUpperCase(),
        course,
        outcomes,
        topics,
        variantIndex: i,
      })
    ),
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

  const aiRes = await callGroqModel({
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
      mode: "groq",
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
  const aiRes = await callGroqModel({
    systemInstruction: `You are an academic Question Bank Moderator. Audit the question's Bloom verb alignment, clarity, difficulty, and marking scheme. Return JSON: { comment: string, tagChecks: { co: boolean, bloom: boolean, difficulty: boolean, topic: boolean }, verdictSuggestion: "APPROVE" | "REQUEST_CHANGES" }.`,
    prompt: `Type: ${question.type}\nCourse: ${question.course?.code}\nCO: ${question.courseOutcome?.code}\nBloom: ${question.bloomLevel}\nDifficulty: ${question.difficulty}\nTopic: ${question.topicLabel}\nText: ${question.text}\nExplanation: ${question.explanation}`,
    expectJson: true,
  });

  if (aiRes?.output?.comment) {
    return {
      mode: "groq",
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
  const aiRes = await callGroqModel({
    systemInstruction: `You are a supportive university academic tutor. Given a student's exam score and CO-wise breakdown, write a concise 3-bullet personalized study plan (under 90 words).`,
    prompt: `Exam: ${attempt.assessment?.title}\nScore: ${attempt.totalScore}/${attempt.maxScore}\nCO breakdown: ${JSON.stringify(coList)}`,
    expectJson: false,
  });

  if (aiRes) {
    return {
      mode: "groq",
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
