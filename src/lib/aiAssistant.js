import { logError } from "./logger.js";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

/**
 * Calls Google Gemini REST API using standard fetch() with zero third-party SDKs.
 * Returns null if no key is configured or if the request fails/times out so callers
 * seamlessly fall back to the built-in offline institutional engine.
 */
async function callGemini({ systemInstruction, prompt, expectJson = false }) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const body = {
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
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ||
      "";
    if (!text.trim()) return null;

    if (expectJson) {
      const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      return JSON.parse(cleaned);
    }
    return text.trim();
  } catch (err) {
    logError("AiAssistant:GeminiFallback", err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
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

export async function runPortalCopilot({ user, message, history = [], contextData }) {
  const systemInstruction = `You are QBank AI, the institutional academic examination assistant for Lovely Professional University (LPU).
Current user: ${user.name} (Role: ${user.role}, Department: ${user.department}).
Live database snapshot: ${JSON.stringify(contextData)}.
Be concise, practical, and accurate to the snapshot above. Suggest concrete next actions inside QBank.`;

  const convoText = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`)
    .join("\n");

  const geminiReply = await callGemini({
    systemInstruction,
    prompt: `${convoText ? convoText + "\n" : ""}User: ${message}`,
    expectJson: false,
  });

  if (geminiReply) {
    return { reply: geminiReply, mode: "gemini" };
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
    if (q.includes("weak") || q.includes("improve") || q.includes("study") || q.includes("co")) {
      return {
        mode: "offline",
        reply: `Based on your evaluated attempts (${studentSummary.completedCount} completed, average ${studentSummary.avgPct}%), focus on ${studentSummary.weakestCo || "higher-order CO4 Apply/Create items"}. Open Results to review explanations and suggested practice tags, or check Assessments for upcoming tests.`,
      };
    }
    return {
      mode: "offline",
      reply: `Hello ${user.name}! You have ${studentSummary.availableCount} scheduled/live assessment(s) and ${studentSummary.completedCount} completed exam(s) with an average score of ${studentSummary.avgPct}%. Visit Assessments to start an active test or Results to inspect your CO-wise breakdown.`,
    };
  }

  if (q.includes("gap") || q.includes("coverage") || q.includes("co")) {
    const lowCos = coBreakdown
      .filter((c) => c.count <= 3)
      .map((c) => `${c.courseCode} ${c.coCode} (${c.count} approved)`);
    return {
      mode: "offline",
      reply: lowCos.length
        ? `Bank coverage check across ${courses.length} courses (${approvedCount} total approved questions): Low inventory detected in ${lowCos.join(", ")}. Author and approve more questions in those COs before generating Set A/B/C papers.`
        : `All Course Outcomes across ${courses.length} courses currently have healthy approved question coverage (${approvedCount} approved questions total).`,
    };
  }

  if (q.includes("moderat") || q.includes("review") || q.includes("pending")) {
    return {
      mode: "offline",
      reply: `There are currently ${inReviewCount} question(s) awaiting moderation and ${pendingHodCount} paper(s) awaiting HoD approval. Open the Moderation Queue to use the AI Review Drafter, verify CO/Bloom tags, and approve vetted questions into the bank.`,
    };
  }

  if (q.includes("blueprint") || q.includes("paper") || q.includes("set")) {
    return {
      mode: "offline",
      reply: `You currently have ${papersCount} generated exam paper(s) across ${courses.length} courses. Open Blueprints to run the AI Blueprint Advisor for balanced CO/Bloom rows, or open Papers to manage each paper's isolated Question Set (add/remove/swap questions and set random per-student draw counts).`,
    };
  }

  return {
    mode: "offline",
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
    const geminiJson = await callGemini({
      systemInstruction: `You are an Outcome-Based Education (OBE) curriculum tagger. Return JSON with keys: courseOutcomeCode (one of ${outcomes
        .map((o) => o.code)
        .join(", ")}), bloomLevel (Remember|Understand|Apply|Analyze|Evaluate|Create), difficulty (Easy|Medium|Hard), topicLabel, marks (integer 1-10), explanation (concise marking scheme).`,
      prompt: `Course: ${course?.code} ${course?.title}\nOutcomes: ${outcomeListStr}\nQuestion: ${existingText}`,
      expectJson: true,
    });

    if (geminiJson && geminiJson.bloomLevel) {
      const matchedCo =
        outcomes.find((o) => o.code === geminiJson.courseOutcomeCode) ||
        outcomes[0];
      return {
        mode: "gemini",
        suggestion: {
          courseOutcomeId: matchedCo?.id || "",
          bloomLevel: geminiJson.bloomLevel,
          difficulty: geminiJson.difficulty || "Medium",
          topicLabel: geminiJson.topicLabel || "Core Concepts",
          marks: Number(geminiJson.marks) || 3,
          explanation: geminiJson.explanation || "",
        },
      };
    }

    const inferred = inferBloomAndDifficulty(existingText);
    const matched = matchOutcomeAndTopic(existingText, outcomes, topics);
    return {
      mode: "offline",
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
  const geminiDraft = await callGemini({
    systemInstruction: `You are an expert university professor for ${course?.code} ${course?.title}. Generate one ${type} question strictly as JSON with keys: text, options (array of 4 strings for MCQ, else []), correctAnswer (index "0".."3" for MCQ, "True"/"False" for TRUE_FALSE, or model answer string), explanation, bloomLevel, difficulty, courseOutcomeCode (one of ${outcomes
      .map((o) => o.code)
      .join(", ")}), topicLabel, marks (number), starterCode (for CODE), testCases (array of {input, expectedOutput, hidden} for CODE).`,
    prompt: `Topic / prompt: ${prompt || course?.title}\nOutcomes: ${outcomeListStr}`,
    expectJson: true,
  });

  if (geminiDraft && geminiDraft.text) {
    const matchedCo =
      outcomes.find((o) => o.code === geminiDraft.courseOutcomeCode) ||
      outcomes[0];
    return {
      mode: "gemini",
      draft: {
        ...geminiDraft,
        courseOutcomeId: matchedCo?.id || "",
      },
    };
  }

  // Smart Offline Draft Generator tailored to course & question type
  const topicText = (prompt || "").trim() || topics[0]?.name || course?.title || "Data Structures";
  const matched = matchOutcomeAndTopic(topicText, outcomes, topics);
  const inferred = inferBloomAndDifficulty(
    type === "CODE" ? `implement ${topicText}` : type === "LONG" ? `analyze ${topicText}` : `explain ${topicText}`
  );

  if (type === "MCQ") {
    return {
      mode: "offline",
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
      draft: {
        text: `Match each ${topicText} concept with its corresponding property or complexity.`,
        options: [
          { left: `${topicText} Core Operation`, right: "Maintains structural invariant" },
          { left: `${topicText} Boundary Case`, right: "Handles empty or single-item input" },
          { left: `${topicText} Optimization`, right: "Reduces redundant traversal work" },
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
      draft: {
        text: `Write a Python function solve_${topicText
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")}(data) that processes input for ${topicText} and handles empty inputs cleanly. State time complexity.`,
        options: [],
        correctAnswer: "Optimal linear or logarithmic pass handling empty edge cases.",
        explanation: "Rubric: Correct logic (6m), Edge cases (2m), Complexity note (2m).",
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

  const geminiAdvice = await callGemini({
    systemInstruction: `You are an OBE exam blueprint advisor. Given course CO inventory and target totalMarks (${totalMarks}), return JSON with: summary (string), gaps (array of strings), recommendedRows (array of {courseOutcomeCode, bloomLevel, difficulty, questionType, quantity, marksEach} whose quantity*marksEach sums close to ${totalMarks}).`,
    prompt: `Course: ${course?.code} ${course?.title}\nInventory: ${JSON.stringify(inventory)}`,
    expectJson: true,
  });

  if (geminiAdvice && Array.isArray(geminiAdvice.recommendedRows)) {
    const mappedRows = geminiAdvice.recommendedRows.map((r, idx) => {
      const co = outcomes.find((o) => o.code === r.courseOutcomeCode) || outcomes[0];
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
      mode: "gemini",
      summary: geminiAdvice.summary,
      gaps: geminiAdvice.gaps || [],
      recommendedRows: mappedRows,
    };
  }

  // Smart Offline Blueprint Builder grounded in actual SQLite inventory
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

  // Distribute marks across outcomes cleanly based on available question types
  const marksPerCo = Math.max(1, Math.floor(remainingMarks / Math.max(1, outcomes.length)));
  outcomes.forEach((co, idx) => {
    const coQs = approvedQuestions.filter((q) => q.courseOutcomeId === co.id);
    const isLast = idx === outcomes.length - 1;
    const targetSlice = isLast ? remainingMarks : Math.min(remainingMarks, marksPerCo);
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
    summary: `Built a ${recommendedRows.length}-row blueprint across ${outcomes.length} Course Outcomes using your live approved bank (${approvedQuestions.length} approved items).`,
    gaps,
    recommendedRows,
  };
}

export async function assistModerationReview({ question }) {
  const geminiReview = await callGemini({
    systemInstruction: `You are an academic Question Bank Moderator. Audit the question's Bloom verb alignment, clarity, difficulty, and marking scheme. Return JSON: { comment: string, tagChecks: { co: boolean, bloom: boolean, difficulty: boolean, topic: boolean }, verdictSuggestion: "APPROVE" | "REQUEST_CHANGES" }.`,
    prompt: `Type: ${question.type}\nCourse: ${question.course?.code}\nCO: ${question.courseOutcome?.code}\nBloom: ${question.bloomLevel}\nDifficulty: ${question.difficulty}\nTopic: ${question.topicLabel}\nText: ${question.text}\nExplanation: ${question.explanation}`,
    expectJson: true,
  });

  if (geminiReview && geminiReview.comment) {
    return { mode: "gemini", review: geminiReview };
  }

  const inferred = inferBloomAndDifficulty(question.text);
  const bloomAligned = inferred.bloomLevel === question.bloomLevel;
  const hasExplanation = Boolean(question.explanation && question.explanation.trim().length > 10);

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
  const geminiCoach = await callGemini({
    systemInstruction: `You are a supportive university academic tutor. Given a student's exam score and CO-wise breakdown, write a concise 3-bullet personalized study plan (under 90 words).`,
    prompt: `Exam: ${attempt.assessment?.title}\nScore: ${attempt.totalScore}/${attempt.maxScore}\nCO breakdown: ${JSON.stringify(coList)}`,
    expectJson: false,
  });

  if (geminiCoach) {
    return { mode: "gemini", coachingText: geminiCoach };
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
    coachingText: weakest
      ? `• Strongest area: ${strongest.code} (${strongest.earned}/${strongest.max}) — retain this momentum.\n• Priority focus: ${weakest.code} (${weakest.title}, ${weakest.earned}/${weakest.max}) — review worked examples and trace edge cases.\n• Next step: Practice 3 Medium/Hard Apply & Analyze questions in ${weakest.code} before your next scheduled assessment.`
      : "Review the question-by-question breakdown below and revisit any partial or missed explanations.",
  };
}
