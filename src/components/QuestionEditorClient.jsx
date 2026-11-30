"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";

const QUESTION_TYPES = [
  { key: "MCQ", label: "MCQ" },
  { key: "SHORT", label: "Short answer" },
  { key: "LONG", label: "Long answer" },
  { key: "TRUE_FALSE", label: "True / False" },
  { key: "MATCH", label: "Match" },
  { key: "CODE", label: "Code" },
];

const BLOOM_LEVELS = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];

const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const MAX_BATCH_QUESTIONS = 20;

function createDefaultCodeConfig() {
  return {
    language: "python 3",
    timeLimitSec: 2,
    starterCode: "def solve(data):\n    # Write solution\n    pass",
    testCases: [
      { input: "sample_input", expectedOutput: "expected_output", hidden: false },
      { input: "edge_case", expectedOutput: "edge_output", hidden: true },
    ],
  };
}

function createQuestionItem(defaults = {}, initialQuestion = null) {
  let parsedOptions = ["", "", "", ""];
  let parsedMatchPairs = [
    { left: "", right: "" },
    { left: "", right: "" },
  ];
  let parsedCode = createDefaultCodeConfig();

  if (initialQuestion) {
    try {
      const opts = JSON.parse(initialQuestion.optionsJson || "[]");
      if (initialQuestion.type === "MCQ" && Array.isArray(opts) && opts.length) {
        parsedOptions = opts;
      } else if (
        initialQuestion.type === "MATCH" &&
        Array.isArray(opts) &&
        opts.length
      ) {
        parsedMatchPairs = opts;
      }
      const cfg = JSON.parse(initialQuestion.codeConfigJson || "{}");
      if (cfg && cfg.language) {
        parsedCode = { ...parsedCode, ...cfg };
      }
    } catch {}
  }

  return {
    type: initialQuestion?.type || defaults.type || "MCQ",
    text: initialQuestion?.text || "",
    options: parsedOptions,
    correctIndex:
      initialQuestion?.type === "MCQ"
        ? Number(initialQuestion?.correctAnswer || 0)
        : 0,
    tfAnswer:
      initialQuestion?.type === "TRUE_FALSE"
        ? initialQuestion?.correctAnswer || "True"
        : "True",
    modelAnswer:
      initialQuestion &&
      !["MCQ", "TRUE_FALSE", "MATCH"].includes(initialQuestion.type)
        ? initialQuestion.correctAnswer
        : "",
    matchPairs: parsedMatchPairs,
    codeConfig: parsedCode,
    explanation: initialQuestion?.explanation || "",
    courseOutcomeId:
      initialQuestion?.courseOutcomeId || defaults.courseOutcomeId || "",
    bloomLevel: initialQuestion?.bloomLevel || defaults.bloomLevel || "Apply",
    difficulty: initialQuestion?.difficulty || defaults.difficulty || "Medium",
    topicLabel:
      initialQuestion?.topicLabel || defaults.topicLabel || "Balanced trees",
    marks: initialQuestion?.marks || defaults.marks || 3,
  };
}

function serializeQuestionItem(item, courseId, submitForModeration) {
  let finalOptions = [];
  let finalCorrect = item.modelAnswer;

  if (item.type === "MCQ") {
    finalOptions = item.options.map((o) => o.trim());
    finalCorrect = String(item.correctIndex);
  } else if (item.type === "TRUE_FALSE") {
    finalOptions = ["True", "False"];
    finalCorrect = item.tfAnswer;
  } else if (item.type === "MATCH") {
    finalOptions = item.matchPairs;
    const mapObj = {};
    item.matchPairs.forEach((p) => {
      if (p.left.trim()) mapObj[p.left.trim()] = p.right.trim();
    });
    finalCorrect = JSON.stringify(mapObj);
  }

  return {
    type: item.type,
    text: item.text.trim(),
    options: finalOptions,
    correctAnswer: finalCorrect,
    explanation: item.explanation.trim(),
    codeConfig: item.type === "CODE" ? item.codeConfig : {},
    courseId,
    courseOutcomeId: item.courseOutcomeId,
    bloomLevel: item.bloomLevel,
    difficulty: item.difficulty,
    topicLabel: item.topicLabel.trim(),
    marks: Number(item.marks) || 1,
    submitForModeration,
  };
}

export default function QuestionEditorClient({
  courses,
  existingQuestions,
  initialQuestion = null,
}) {
  const router = useRouter();
  const isEdit = Boolean(initialQuestion);

  const defaultCourse =
    courses.find((c) => c.id === initialQuestion?.courseId) || courses[0];

  const [courseId, setCourseId] = useState(defaultCourse?.id || "");
  const [defaultTags, setDefaultTags] = useState({
    courseOutcomeId:
      initialQuestion?.courseOutcomeId || defaultCourse?.outcomes?.[0]?.id || "",
    bloomLevel: initialQuestion?.bloomLevel || "Apply",
    difficulty: initialQuestion?.difficulty || "Medium",
    topicLabel: initialQuestion?.topicLabel || "Balanced trees",
    marks: initialQuestion?.marks || 3,
  });

  const [items, setItems] = useState(() => [
    createQuestionItem(
      {
        courseOutcomeId:
          initialQuestion?.courseOutcomeId ||
          defaultCourse?.outcomes?.[0]?.id ||
          "",
        bloomLevel: initialQuestion?.bloomLevel || "Apply",
        difficulty: initialQuestion?.difficulty || "Medium",
        topicLabel: initialQuestion?.topicLabel || "Balanced trees",
        marks: initialQuestion?.marks || 3,
      },
      initialQuestion
    ),
  ]);
  const [countInput, setCountInput] = useState("1");
  const [activeIndex, setActiveIndex] = useState(0);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusyIndex, setAiBusyIndex] = useState(null);
  const [aiNotice, setAiNotice] = useState("");

  const activeCourse = courses.find((c) => c.id === courseId) || courses[0];
  const outcomes = activeCourse?.outcomes || [];
  const courseTopics = activeCourse?.topics || [];

  const updateItem = (idx, updater) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? typeof updater === "function"
            ? updater(item)
            : { ...item, ...updater }
          : item
      )
    );
  };

  const applyQuestionCount = (nextCountRaw) => {
    const clamped = Math.min(
      MAX_BATCH_QUESTIONS,
      Math.max(1, Math.floor(Number(nextCountRaw) || 1))
    );
    setCountInput(String(clamped));
    setItems((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const added = Array.from({ length: clamped - prev.length }, () =>
        createQuestionItem({
          ...defaultTags,
          type: prev[0]?.type || "MCQ",
        })
      );
      return [...prev, ...added];
    });
    setActiveIndex((idx) => Math.min(idx, clamped - 1));
  };

  const handleCountInputChange = (rawValue) => {
    setCountInput(rawValue);
    if (rawValue === "") return;
    const parsed = Number(rawValue);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      applyQuestionCount(parsed);
    }
  };

  const handleCountBlur = () => {
    if (countInput === "" || Number(countInput) < 1) {
      setCountInput(String(items.length));
    }
  };

  const handleCourseChange = (nextCourseId) => {
    const nextCourse = courses.find((c) => c.id === nextCourseId);
    const firstCoId = nextCourse?.outcomes?.[0]?.id || "";
    const validIds = new Set((nextCourse?.outcomes || []).map((o) => o.id));
    setCourseId(nextCourseId);
    setDefaultTags((prev) => ({ ...prev, courseOutcomeId: firstCoId }));
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        courseOutcomeId: validIds.has(item.courseOutcomeId)
          ? item.courseOutcomeId
          : firstCoId,
      }))
    );
  };

  const handleDefaultTagChange = (field, value) => {
    setDefaultTags((prev) => ({ ...prev, [field]: value }));
    if (items.length === 1) {
      updateItem(0, { [field]: value });
    }
  };

  const applyDefaultsToAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, ...defaultTags })));
    setAiNotice(`Applied default tags to all ${items.length} questions.`);
  };

  const applyDraftToItem = (prev, d) => {
    const patch = {
      ...prev,
      text: d.text || "",
      explanation: d.explanation || prev.explanation,
      courseOutcomeId: d.courseOutcomeId || prev.courseOutcomeId,
      bloomLevel: d.bloomLevel || prev.bloomLevel,
      difficulty: d.difficulty || prev.difficulty,
      topicLabel: d.topicLabel || prev.topicLabel,
      marks: d.marks || prev.marks,
    };
    if (prev.type === "MCQ" && Array.isArray(d.options) && d.options.length) {
      patch.options = d.options;
      patch.correctIndex = Number(d.correctAnswer || 0);
    } else if (prev.type === "TRUE_FALSE") {
      patch.tfAnswer = d.correctAnswer === "False" ? "False" : "True";
    } else if (
      prev.type === "MATCH" &&
      Array.isArray(d.options) &&
      d.options.length
    ) {
      patch.matchPairs = d.options;
    } else if (prev.type === "CODE") {
      patch.codeConfig = {
        ...prev.codeConfig,
        language: d.language || prev.codeConfig.language,
        timeLimitSec: Number(d.timeLimitSec) || prev.codeConfig.timeLimitSec,
        starterCode: d.starterCode || prev.codeConfig.starterCode,
        testCases:
          Array.isArray(d.testCases) && d.testCases.length
            ? d.testCases
            : prev.codeConfig.testCases,
      };
      patch.modelAnswer = d.correctAnswer || "";
    } else {
      patch.modelAnswer = d.correctAnswer || "";
    }
    return patch;
  };

  async function handleAiGenerateAllDrafts() {
    setError("");
    setAiNotice("");
    setAiBusyIndex("ALL");
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUESTION_GENERATE_BATCH",
          courseId,
          prompt: aiPrompt || items[0]?.topicLabel || defaultTags.topicLabel,
          slots: items.map((it, idx) => ({ index: idx, type: it.type })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "AI batch draft failed.");
      } else if (Array.isArray(data.drafts) && data.drafts.length) {
        setItems((prev) =>
          prev.map((item, idx) =>
            data.drafts[idx] ? applyDraftToItem(item, data.drafts[idx]) : item
          )
        );
        const first = data.drafts[0];
        if (items.length === 1 && first) {
          setDefaultTags((prev) => ({
            ...prev,
            courseOutcomeId: first.courseOutcomeId || prev.courseOutcomeId,
            bloomLevel: first.bloomLevel || prev.bloomLevel,
            difficulty: first.difficulty || prev.difficulty,
            topicLabel: first.topicLabel || prev.topicLabel,
            marks: first.marks || prev.marks,
          }));
        }
        setAiNotice(
          `Generated complete draft(s) across all ${items.length} question form${items.length > 1 ? "s" : ""} (${
            data.mode === "groq" ? "Groq Live" : "Smart Offline AI"
          }). Review and adjust before saving.`
        );
      }
    } catch {
      setError("Network error calling AI authoring assistant.");
    } finally {
      setAiBusyIndex(null);
    }
  }

  async function handleAiGenerateDraft(targetIdx = activeIndex) {
    const item = items[targetIdx];
    if (!item) return;
    setError("");
    setAiNotice("");
    setAiBusyIndex(targetIdx);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUESTION_GENERATE_DRAFT",
          courseId,
          type: item.type,
          prompt: aiPrompt || item.topicLabel || defaultTags.topicLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "AI draft failed.");
      } else if (data.draft) {
        const d = data.draft;
        updateItem(targetIdx, (prev) => applyDraftToItem(prev, d));
        if (items.length === 1) {
          setDefaultTags((prev) => ({
            ...prev,
            courseOutcomeId: d.courseOutcomeId || prev.courseOutcomeId,
            bloomLevel: d.bloomLevel || prev.bloomLevel,
            difficulty: d.difficulty || prev.difficulty,
            topicLabel: d.topicLabel || prev.topicLabel,
            marks: d.marks || prev.marks,
          }));
        }
        setAiNotice(
          `Draft generated for Question #${targetIdx + 1} (${
            data.mode === "groq" ? "Groq Live" : "Smart Offline AI"
          }). Review and adjust before saving.`
        );
      }
    } catch {
      setError("Network error calling AI authoring assistant.");
    } finally {
      setAiBusyIndex(null);
    }
  }

  async function handleAiAutoTag(targetIdx = activeIndex) {
    const item = items[targetIdx];
    if (!item || !item.text.trim()) {
      setError(
        `Type Question #${targetIdx + 1} text first so AI can suggest its tags and scheme.`
      );
      return;
    }
    setError("");
    setAiNotice("");
    setAiBusyIndex(targetIdx);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUESTION_SUGGEST_TAGS",
          courseId,
          type: item.type,
          existingText: item.text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "AI auto-tag failed.");
      } else if (data.suggestion) {
        const s = data.suggestion;
        updateItem(targetIdx, (prev) => ({
          ...prev,
          courseOutcomeId: s.courseOutcomeId || prev.courseOutcomeId,
          bloomLevel: s.bloomLevel || prev.bloomLevel,
          difficulty: s.difficulty || prev.difficulty,
          topicLabel: s.topicLabel || prev.topicLabel,
          marks: s.marks || prev.marks,
          explanation:
            s.explanation && !prev.explanation.trim()
              ? s.explanation
              : prev.explanation,
        }));
        if (items.length === 1) {
          setDefaultTags((prev) => ({
            ...prev,
            courseOutcomeId: s.courseOutcomeId || prev.courseOutcomeId,
            bloomLevel: s.bloomLevel || prev.bloomLevel,
            difficulty: s.difficulty || prev.difficulty,
            topicLabel: s.topicLabel || prev.topicLabel,
            marks: s.marks || prev.marks,
          }));
        }
        setAiNotice(
          `Tags & marking scheme suggested for Question #${targetIdx + 1} (${
            data.mode === "groq" ? "Groq Live" : "Smart Offline AI"
          }).`
        );
      }
    } catch {
      setError("Network error calling AI auto-tagger.");
    } finally {
      setAiBusyIndex(null);
    }
  }

  const activeText = items[activeIndex]?.text || "";
  const similarMatches = useMemo(() => {
    const tokens = activeText
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    if (tokens.length === 0) {
      return existingQuestions.slice(0, 1);
    }
    const scored = existingQuestions
      .filter((q) => q.id !== initialQuestion?.id)
      .map((q) => {
        const lower = q.text.toLowerCase();
        const hits = tokens.filter((t) => lower.includes(t)).length;
        return { q, hits };
      })
      .filter((item) => item.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    return scored.slice(0, 2).map((s) => s.q);
  }, [activeText, existingQuestions, initialQuestion?.id]);

  async function saveQuestions(submitForModeration) {
    setError("");
    const multi = items.length > 1;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const prefix = multi ? `Question #${i + 1}: ` : "";
      if (!item.text.trim()) {
        setError(`${prefix}Please enter the question text.`);
        setActiveIndex(i);
        return;
      }
      if (
        submitForModeration &&
        (!courseId ||
          !item.courseOutcomeId ||
          !item.bloomLevel ||
          !item.difficulty ||
          !item.topicLabel.trim())
      ) {
        setError(`${prefix}All four mandatory tags and course are required to submit.`);
        setActiveIndex(i);
        return;
      }
      if (item.type === "MCQ" && submitForModeration) {
        const trimmed = item.options.map((o) => o.trim());
        if (trimmed.some((o) => !o)) {
          setError(`${prefix}Please fill all 4 MCQ options before submitting.`);
          setActiveIndex(i);
          return;
        }
      }
    }

    setBusy(true);
    try {
      const endpoint = isEdit
        ? `/api/questions/${initialQuestion.id}`
        : "/api/questions";
      const method = isEdit ? "PATCH" : "POST";

      const payload =
        isEdit || items.length === 1
          ? serializeQuestionItem(items[0], courseId, submitForModeration)
          : {
              submitForModeration,
              questions: items.map((it) =>
                serializeQuestionItem(it, courseId, submitForModeration)
              ),
            };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save question(s).");
        setBusy(false);
        return;
      }

      router.push(submitForModeration ? "/moderation" : "/question-bank");
      router.refresh();
    } catch {
      setError("Network error while saving question(s).");
      setBusy(false);
    }
  }

  const sidebarTags = items.length === 1 ? items[0] : defaultTags;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          {isEdit
            ? "Edit question"
            : items.length > 1
              ? `New questions (${items.length})`
              : "New question"}
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {!isEdit ? (
            <div className="flex items-center gap-2 bg-white border border-gray-300 rounded-full px-3 py-1">
              <label
                htmlFor="batch-question-count"
                className="text-xs font-medium text-gray-700 whitespace-nowrap"
              >
                No. of questions
              </label>
              <button
                type="button"
                aria-label="Decrease number of questions"
                disabled={items.length <= 1 || busy}
                onClick={() => applyQuestionCount(items.length - 1)}
                className="w-6 h-6 rounded-full border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40"
              >
                -
              </button>
              <input
                id="batch-question-count"
                type="number"
                min={1}
                max={MAX_BATCH_QUESTIONS}
                value={countInput}
                onChange={(e) => handleCountInputChange(e.target.value)}
                onBlur={handleCountBlur}
                className="w-12 text-center text-xs sm:text-sm font-semibold text-gray-900 border-0 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase number of questions"
                disabled={items.length >= MAX_BATCH_QUESTIONS || busy}
                onClick={() => applyQuestionCount(items.length + 1)}
                className="w-6 h-6 rounded-full border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40"
              >
                +
              </button>
            </div>
          ) : null}

          <Link
            href="/question-bank"
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveQuestions(false)}
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {items.length > 1 ? `Save ${items.length} drafts` : "Save draft"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveQuestions(true)}
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
          >
            {busy
              ? "Submitting..."
              : items.length > 1
                ? `Submit ${items.length} for moderation`
                : "Submit for moderation"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {/* AI Authoring Assistant Bar */}
      <div className="bg-white border border-blue-200/80 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#162A6E] text-white text-xs font-semibold">
            ✦ AI Authoring
          </span>
          {items.length > 1 ? (
            <span className="text-[11px] font-medium text-gray-600">
              All {items.length} forms
            </span>
          ) : null}
        </div>
        <input
          type="text"
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="Topic or concept (e.g. AVL tree rotations, SQL BCNF, cycle detection)..."
          className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs sm:text-sm"
        />
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={aiBusyIndex !== null}
            onClick={handleAiGenerateAllDrafts}
            className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium disabled:opacity-50"
          >
            {aiBusyIndex === "ALL"
              ? "Generating..."
              : items.length > 1
                ? `✦ Generate all ${items.length} drafts`
                : "✦ Generate draft"}
          </button>
          <button
            type="button"
            disabled={aiBusyIndex !== null}
            onClick={() => handleAiAutoTag(activeIndex)}
            className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {items.length > 1
              ? `✦ Auto-tag Q#${activeIndex + 1}`
              : "✦ Auto-tag & scheme"}
          </button>
        </div>
      </div>
      {aiNotice ? (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
          {aiNotice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Authoring Cards (1..N) */}
        <div className="lg:col-span-8 space-y-6">
          {items.map((item, qIdx) => {
            const isSelected = items.length > 1 && activeIndex === qIdx;
            return (
              <div
                key={qIdx}
                onClick={() => setActiveIndex(qIdx)}
                className={`bg-white rounded-xl p-6 space-y-6 shadow-2xs border transition-colors ${
                  isSelected
                    ? "border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20"
                    : "border-gray-200"
                }`}
              >
                {items.length > 1 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#162A6E] text-white text-xs font-semibold">
                        Question #{qIdx + 1}
                      </span>
                      <span className="text-xs text-gray-500">
                        {QUESTION_TYPES.find((t) => t.key === item.type)?.label} ·{" "}
                        {item.marks} mark{Number(item.marks) === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={aiBusyIndex !== null}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveIndex(qIdx);
                          handleAiGenerateDraft(qIdx);
                        }}
                        className="px-2.5 py-1 rounded-md bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 text-[11px] font-medium disabled:opacity-50"
                      >
                        {aiBusyIndex === qIdx ? "Working..." : "✦ AI draft"}
                      </button>
                      <button
                        type="button"
                        disabled={aiBusyIndex !== null}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveIndex(qIdx);
                          handleAiAutoTag(qIdx);
                        }}
                        className="px-2.5 py-1 rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50 text-[11px] font-medium disabled:opacity-50"
                      >
                        ✦ Auto-tag
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = items.filter((_, i) => i !== qIdx);
                          setItems(next);
                          setCountInput(String(next.length));
                          setActiveIndex((cur) => Math.min(cur, next.length - 1));
                        }}
                        className="px-2 py-1 rounded-md text-[11px] text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Question Type Pills */}
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2.5">
                    Question type
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUESTION_TYPES.map((qt) => {
                      const active = item.type === qt.key;
                      return (
                        <button
                          key={qt.key}
                          type="button"
                          onClick={() => updateItem(qIdx, { type: qt.key })}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                            active
                              ? "bg-[#162A6E] text-white border-[#162A6E]"
                              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          {qt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Question Text */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Question text
                  </label>
                  <textarea
                    rows={items.length > 1 ? 3 : 4}
                    value={item.text}
                    onFocus={() => setActiveIndex(qIdx)}
                    onChange={(e) => updateItem(qIdx, { text: e.target.value })}
                    placeholder="Type the question. Math, images and code blocks are supported."
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                {/* Type-specific builders */}
                {item.type === "MCQ" ? (
                  <div className="space-y-2.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      Options (Select the correct answer)
                    </span>
                    {item.options.map((opt, optIdx) => (
                      <div key={optIdx} className="space-y-1">
                        <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                          <input
                            type="radio"
                            name={`mcq-correct-${qIdx}`}
                            checked={item.correctIndex === optIdx}
                            onChange={() =>
                              updateItem(qIdx, { correctIndex: optIdx })
                            }
                            className="text-[#1D4ED8] focus:ring-[#1D4ED8]"
                          />
                          Correct option {String.fromCharCode(65 + optIdx)}
                        </label>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...item.options];
                            nextOpts[optIdx] = e.target.value;
                            updateItem(qIdx, { options: nextOpts });
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}

                {item.type === "TRUE_FALSE" ? (
                  <div className="space-y-2">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      Correct answer
                    </span>
                    <div className="flex gap-4">
                      {["True", "False"].map((val) => (
                        <label
                          key={val}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`tf-answer-${qIdx}`}
                            checked={item.tfAnswer === val}
                            onChange={() => updateItem(qIdx, { tfAnswer: val })}
                          />
                          {val}
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}

                {item.type === "SHORT" || item.type === "LONG" ? (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Model answer / Expected key points
                    </label>
                    <textarea
                      rows={item.type === "LONG" ? 4 : 2}
                      value={item.modelAnswer}
                      onChange={(e) =>
                        updateItem(qIdx, { modelAnswer: e.target.value })
                      }
                      placeholder="Key points expected in student's response..."
                      className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                ) : null}

                {item.type === "MATCH" ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        Match pairs (Left ↔ Right)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(qIdx, {
                            matchPairs: [
                              ...item.matchPairs,
                              { left: "", right: "" },
                            ],
                          })
                        }
                        className="text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        + Add pair
                      </button>
                    </div>
                    {item.matchPairs.map((pair, pIdx) => (
                      <div key={pIdx} className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={pair.left}
                          onChange={(e) => {
                            const nextPairs = [...item.matchPairs];
                            nextPairs[pIdx] = {
                              ...nextPairs[pIdx],
                              left: e.target.value,
                            };
                            updateItem(qIdx, { matchPairs: nextPairs });
                          }}
                          placeholder={`Prompt ${pIdx + 1}`}
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={pair.right}
                          onChange={(e) => {
                            const nextPairs = [...item.matchPairs];
                            nextPairs[pIdx] = {
                              ...nextPairs[pIdx],
                              right: e.target.value,
                            };
                            updateItem(qIdx, { matchPairs: nextPairs });
                          }}
                          placeholder={`Match ${pIdx + 1}`}
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Code Questions Only Panel — shown ONLY when Question Type is CODE */}
                {item.type === "CODE" ? (
                  <div className="space-y-2">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      Code questions only
                    </span>
                    <div className="rounded-xl bg-[#0F172A] text-emerald-300 p-4 font-mono text-xs space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            language:
                          </label>
                          <select
                            value={item.codeConfig.language}
                            onChange={(e) =>
                              updateItem(qIdx, {
                                codeConfig: {
                                  ...item.codeConfig,
                                  language: e.target.value,
                                },
                              })
                            }
                            className="w-full rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-emerald-300 text-xs"
                          >
                            <option value="python 3">python 3</option>
                            <option value="javascript">javascript (node)</option>
                            <option value="cpp">c++ 17</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            time limit (s):
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={item.codeConfig.timeLimitSec}
                            onChange={(e) =>
                              updateItem(qIdx, {
                                codeConfig: {
                                  ...item.codeConfig,
                                  timeLimitSec: Number(e.target.value) || 2,
                                },
                              })
                            }
                            className="w-full rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-emerald-300 text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            starter code:
                          </label>
                          <textarea
                            rows={3}
                            value={item.codeConfig.starterCode}
                            onChange={(e) =>
                              updateItem(qIdx, {
                                codeConfig: {
                                  ...item.codeConfig,
                                  starterCode: e.target.value,
                                },
                              })
                            }
                            className="w-full rounded bg-slate-800 border border-slate-700 p-2 text-slate-100 text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-400">
                              test cases:
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(qIdx, {
                                  codeConfig: {
                                    ...item.codeConfig,
                                    testCases: [
                                      ...(item.codeConfig.testCases || []),
                                      {
                                        input: "",
                                        expectedOutput: "",
                                        hidden: false,
                                      },
                                    ],
                                  },
                                })
                              }
                              className="text-[11px] text-blue-300 hover:underline"
                            >
                              + add test case
                            </button>
                          </div>
                          {(item.codeConfig.testCases || []).map((tc, tcIdx) => (
                            <div
                              key={tcIdx}
                              className="grid grid-cols-12 gap-2 items-center"
                            >
                              <input
                                type="text"
                                value={tc.input}
                                onChange={(e) => {
                                  const nextCases = [...item.codeConfig.testCases];
                                  nextCases[tcIdx] = {
                                    ...nextCases[tcIdx],
                                    input: e.target.value,
                                  };
                                  updateItem(qIdx, {
                                    codeConfig: {
                                      ...item.codeConfig,
                                      testCases: nextCases,
                                    },
                                  });
                                }}
                                placeholder="input"
                                className="col-span-5 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-100"
                              />
                              <input
                                type="text"
                                value={tc.expectedOutput}
                                onChange={(e) => {
                                  const nextCases = [...item.codeConfig.testCases];
                                  nextCases[tcIdx] = {
                                    ...nextCases[tcIdx],
                                    expectedOutput: e.target.value,
                                  };
                                  updateItem(qIdx, {
                                    codeConfig: {
                                      ...item.codeConfig,
                                      testCases: nextCases,
                                    },
                                  });
                                }}
                                placeholder="expected output"
                                className="col-span-5 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-100"
                              />
                              <label className="col-span-2 flex items-center gap-1 text-[10px] text-slate-300">
                                <input
                                  type="checkbox"
                                  checked={tc.hidden}
                                  onChange={(e) => {
                                    const nextCases = [
                                      ...item.codeConfig.testCases,
                                    ];
                                    nextCases[tcIdx] = {
                                      ...nextCases[tcIdx],
                                      hidden: e.target.checked,
                                    };
                                    updateItem(qIdx, {
                                      codeConfig: {
                                        ...item.codeConfig,
                                        testCases: nextCases,
                                      },
                                    });
                                  }}
                                />
                                hidden
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Explanation / Marking scheme */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Explanation / Marking scheme
                  </label>
                  <textarea
                    rows={2}
                    value={item.explanation}
                    onChange={(e) =>
                      updateItem(qIdx, { explanation: e.target.value })
                    }
                    placeholder="Shown to moderators and, if released, to students"
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                {/* Per-question tags when creating multiple questions */}
                {items.length > 1 ? (
                  <div className="pt-2 border-t border-gray-100 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Outcome
                      </label>
                      <select
                        value={item.courseOutcomeId}
                        onChange={(e) =>
                          updateItem(qIdx, { courseOutcomeId: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs"
                      >
                        {outcomes.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Bloom
                      </label>
                      <select
                        value={item.bloomLevel}
                        onChange={(e) =>
                          updateItem(qIdx, { bloomLevel: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs"
                      >
                        {BLOOM_LEVELS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Difficulty
                      </label>
                      <select
                        value={item.difficulty}
                        onChange={(e) =>
                          updateItem(qIdx, { difficulty: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs"
                      >
                        {DIFFICULTIES.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Topic
                      </label>
                      <input
                        type="text"
                        list="course-topic-suggestions"
                        value={item.topicLabel}
                        onChange={(e) =>
                          updateItem(qIdx, { topicLabel: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Marks
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={item.marks}
                        onChange={(e) =>
                          updateItem(qIdx, { marks: e.target.value })
                        }
                        className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Right Sidebar: Mandatory Tags + Similar Questions */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                {items.length > 1 ? "Batch defaults & course" : "Mandatory tags"}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {items.length > 1
                  ? "Shared course and default tags for new cards."
                  : "All four are required to submit."}
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Course
              </label>
              <select
                value={courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Course outcome
              </label>
              <select
                value={sidebarTags.courseOutcomeId}
                onChange={(e) =>
                  handleDefaultTagChange("courseOutcomeId", e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {outcomes.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} · {o.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Bloom level
              </label>
              <select
                value={sidebarTags.bloomLevel}
                onChange={(e) =>
                  handleDefaultTagChange("bloomLevel", e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {BLOOM_LEVELS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Difficulty
              </label>
              <select
                value={sidebarTags.difficulty}
                onChange={(e) =>
                  handleDefaultTagChange("difficulty", e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Topic
              </label>
              <input
                type="text"
                list="course-topic-suggestions"
                value={sidebarTags.topicLabel}
                onChange={(e) =>
                  handleDefaultTagChange("topicLabel", e.target.value)
                }
                placeholder="e.g. Balanced trees"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs sm:text-sm"
              />
              <datalist id="course-topic-suggestions">
                {courseTopics.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Marks
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={sidebarTags.marks}
                onChange={(e) => handleDefaultTagChange("marks", e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            {items.length > 1 ? (
              <button
                type="button"
                onClick={applyDefaultsToAll}
                className="w-full px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 text-xs font-semibold"
              >
                Apply defaults to all {items.length} questions
              </button>
            ) : null}
          </div>

          {/* Similar questions duplicate detector */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Similar questions
                {items.length > 1 ? ` (Q#${activeIndex + 1})` : ""}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {similarMatches.length > 0
                  ? "A possible duplicate was found while you typed."
                  : "No duplicate questions detected yet."}
              </p>
            </div>
            {similarMatches.map((m) => (
              <div
                key={m.id}
                className="rounded-lg bg-[#F7F4EE] border border-gray-200 p-3 space-y-2"
              >
                <p className="text-xs font-semibold text-gray-900 leading-snug">
                  &ldquo;{m.text}&rdquo;
                </p>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    value={m.courseOutcome?.code || "CO2"}
                    variant="CO"
                  />
                  <StatusBadge value={m.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
