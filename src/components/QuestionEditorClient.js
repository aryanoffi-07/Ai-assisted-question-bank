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

export default function QuestionEditorClient({
  courses,
  existingQuestions,
  initialQuestion = null,
}) {
  const router = useRouter();
  const isEdit = Boolean(initialQuestion);

  let parsedOptions = ["", "", "", ""];
  let parsedMatchPairs = [
    { left: "", right: "" },
    { left: "", right: "" },
  ];
  let parsedCode = {
    language: "python 3",
    timeLimitSec: 2,
    starterCode: "def solve(data):\n    # Write solution\n    pass",
    testCases: [
      { input: "sample_input", expectedOutput: "expected_output", hidden: false },
      { input: "edge_case", expectedOutput: "edge_output", hidden: true },
    ],
  };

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

  const defaultCourse =
    courses.find((c) => c.id === initialQuestion?.courseId) || courses[0];

  const [type, setType] = useState(initialQuestion?.type || "MCQ");
  const [text, setText] = useState(initialQuestion?.text || "");
  const [options, setOptions] = useState(parsedOptions);
  const [correctIndex, setCorrectIndex] = useState(
    initialQuestion?.type === "MCQ"
      ? Number(initialQuestion?.correctAnswer || 0)
      : 0
  );
  const [tfAnswer, setTfAnswer] = useState(
    initialQuestion?.type === "TRUE_FALSE"
      ? initialQuestion?.correctAnswer || "True"
      : "True"
  );
  const [modelAnswer, setModelAnswer] = useState(
    initialQuestion && !["MCQ", "TRUE_FALSE", "MATCH"].includes(initialQuestion.type)
      ? initialQuestion.correctAnswer
      : ""
  );
  const [matchPairs, setMatchPairs] = useState(parsedMatchPairs);
  const [codeConfig, setCodeConfig] = useState(parsedCode);
  const [explanation, setExplanation] = useState(
    initialQuestion?.explanation || ""
  );

  // Mandatory tags
  const [courseId, setCourseId] = useState(defaultCourse?.id || "");
  const [courseOutcomeId, setCourseOutcomeId] = useState(
    initialQuestion?.courseOutcomeId || defaultCourse?.outcomes?.[0]?.id || ""
  );
  const [bloomLevel, setBloomLevel] = useState(
    initialQuestion?.bloomLevel || "Apply"
  );
  const [difficulty, setDifficulty] = useState(
    initialQuestion?.difficulty || "Medium"
  );
  const [topicLabel, setTopicLabel] = useState(
    initialQuestion?.topicLabel || "Balanced trees"
  );
  const [marks, setMarks] = useState(initialQuestion?.marks || 3);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState("");

  async function handleAiGenerateDraft() {
    setError("");
    setAiNotice("");
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUESTION_GENERATE_DRAFT",
          courseId,
          type,
          prompt: aiPrompt || topicLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "AI draft failed.");
      } else if (data.draft) {
        const d = data.draft;
        setText(d.text || "");
        if (type === "MCQ" && Array.isArray(d.options) && d.options.length) {
          setOptions(d.options);
          setCorrectIndex(Number(d.correctAnswer || 0));
        } else if (type === "TRUE_FALSE") {
          setTfAnswer(d.correctAnswer === "False" ? "False" : "True");
        } else if (type === "MATCH" && Array.isArray(d.options) && d.options.length) {
          setMatchPairs(d.options);
        } else if (type === "CODE") {
          setCodeConfig((prev) => ({
            ...prev,
            starterCode: d.starterCode || prev.starterCode,
            testCases: Array.isArray(d.testCases) && d.testCases.length ? d.testCases : prev.testCases,
          }));
          setModelAnswer(d.correctAnswer || "");
        } else {
          setModelAnswer(d.correctAnswer || "");
        }
        if (d.explanation) setExplanation(d.explanation);
        if (d.courseOutcomeId) setCourseOutcomeId(d.courseOutcomeId);
        if (d.bloomLevel) setBloomLevel(d.bloomLevel);
        if (d.difficulty) setDifficulty(d.difficulty);
        if (d.topicLabel) setTopicLabel(d.topicLabel);
        if (d.marks) setMarks(d.marks);
        setAiNotice(
          `Draft generated (${data.mode === "gemini" ? "Gemini Live" : "Smart Offline AI"}). Review and adjust before saving.`
        );
      }
    } catch {
      setError("Network error calling AI authoring assistant.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleAiAutoTag() {
    if (!text.trim()) {
      setError("Type a question first so AI can suggest its tags and scheme.");
      return;
    }
    setError("");
    setAiNotice("");
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUESTION_SUGGEST_TAGS",
          courseId,
          type,
          existingText: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "AI auto-tag failed.");
      } else if (data.suggestion) {
        const s = data.suggestion;
        if (s.courseOutcomeId) setCourseOutcomeId(s.courseOutcomeId);
        if (s.bloomLevel) setBloomLevel(s.bloomLevel);
        if (s.difficulty) setDifficulty(s.difficulty);
        if (s.topicLabel) setTopicLabel(s.topicLabel);
        if (s.marks) setMarks(s.marks);
        if (s.explanation && !explanation.trim()) setExplanation(s.explanation);
        setAiNotice(
          `Tags & marking scheme suggested (${data.mode === "gemini" ? "Gemini Live" : "Smart Offline AI"}).`
        );
      }
    } catch {
      setError("Network error calling AI auto-tagger.");
    } finally {
      setAiBusy(false);
    }
  }

  const activeCourse = courses.find((c) => c.id === courseId) || courses[0];
  const outcomes = activeCourse?.outcomes || [];
  const courseTopics = activeCourse?.topics || [];

  // Live duplicate detector
  const similarMatches = useMemo(() => {
    const tokens = text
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
  }, [text, existingQuestions, initialQuestion?.id]);

  async function saveQuestion(submitForModeration) {
    setError("");
    if (!text.trim()) {
      setError("Please enter the question text.");
      return;
    }

    if (
      submitForModeration &&
      (!courseId || !courseOutcomeId || !bloomLevel || !difficulty || !topicLabel.trim())
    ) {
      setError("All four mandatory tags and course are required to submit.");
      return;
    }

    let finalOptions = [];
    let finalCorrect = modelAnswer;

    if (type === "MCQ") {
      finalOptions = options.map((o) => o.trim());
      if (submitForModeration && finalOptions.some((o) => !o)) {
        setError("Please fill all 4 MCQ options before submitting.");
        return;
      }
      finalCorrect = String(correctIndex);
    } else if (type === "TRUE_FALSE") {
      finalOptions = ["True", "False"];
      finalCorrect = tfAnswer;
    } else if (type === "MATCH") {
      finalOptions = matchPairs;
      const mapObj = {};
      matchPairs.forEach((p) => {
        if (p.left.trim()) mapObj[p.left.trim()] = p.right.trim();
      });
      finalCorrect = JSON.stringify(mapObj);
    }

    setBusy(true);
    try {
      const endpoint = isEdit
        ? `/api/questions/${initialQuestion.id}`
        : "/api/questions";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          text: text.trim(),
          options: finalOptions,
          correctAnswer: finalCorrect,
          explanation: explanation.trim(),
          codeConfig: type === "CODE" ? codeConfig : {},
          courseId,
          courseOutcomeId,
          bloomLevel,
          difficulty,
          topicLabel: topicLabel.trim(),
          marks: Number(marks) || 1,
          submitForModeration,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save question.");
        setBusy(false);
        return;
      }

      router.push(submitForModeration ? "/moderation" : "/question-bank");
      router.refresh();
    } catch {
      setError("Network error while saving question.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          {isEdit ? "Edit question" : "New question"}
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/question-bank"
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveQuestion(false)}
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveQuestion(true)}
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
          >
            {busy ? "Submitting..." : "Submit for moderation"}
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
            disabled={aiBusy}
            onClick={handleAiGenerateDraft}
            className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium disabled:opacity-50"
          >
            {aiBusy ? "Working..." : "✦ Generate draft"}
          </button>
          <button
            type="button"
            disabled={aiBusy}
            onClick={handleAiAutoTag}
            className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            ✦ Auto-tag &amp; scheme
          </button>
        </div>
      </div>
      {aiNotice ? (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
          {aiNotice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Authoring Card */}
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-6 space-y-6 shadow-2xs">
          {/* Question Type Pills */}
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2.5">
              Question type
            </span>
            <div className="flex flex-wrap gap-2">
              {QUESTION_TYPES.map((qt) => {
                const active = type === qt.key;
                return (
                  <button
                    key={qt.key}
                    type="button"
                    onClick={() => setType(qt.key)}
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
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type the question. Math, images and code blocks are supported."
              className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          {/* Type-specific builders */}
          {type === "MCQ" ? (
            <div className="space-y-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Options (Select the correct answer)
              </span>
              {options.map((opt, idx) => (
                <div key={idx} className="space-y-1">
                  <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                    <input
                      type="radio"
                      name="mcq-correct"
                      checked={correctIndex === idx}
                      onChange={() => setCorrectIndex(idx)}
                      className="text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    Correct option {String.fromCharCode(65 + idx)}
                  </label>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...options];
                      next[idx] = e.target.value;
                      setOptions(next);
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
              ))}
            </div>
          ) : null}

          {type === "TRUE_FALSE" ? (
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
                      name="tf-answer"
                      checked={tfAnswer === val}
                      onChange={() => setTfAnswer(val)}
                    />
                    {val}
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {type === "SHORT" || type === "LONG" ? (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Model answer / Expected key points
              </label>
              <textarea
                rows={type === "LONG" ? 4 : 2}
                value={modelAnswer}
                onChange={(e) => setModelAnswer(e.target.value)}
                placeholder="Key points expected in student's response..."
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          ) : null}

          {type === "MATCH" ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  Match pairs (Left ↔ Right)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMatchPairs([...matchPairs, { left: "", right: "" }])
                  }
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  + Add pair
                </button>
              </div>
              {matchPairs.map((pair, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={pair.left}
                    onChange={(e) => {
                      const next = [...matchPairs];
                      next[idx] = { ...next[idx], left: e.target.value };
                      setMatchPairs(next);
                    }}
                    placeholder={`Prompt ${idx + 1}`}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={pair.right}
                    onChange={(e) => {
                      const next = [...matchPairs];
                      next[idx] = { ...next[idx], right: e.target.value };
                      setMatchPairs(next);
                    }}
                    placeholder={`Match ${idx + 1}`}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          ) : null}

          {/* Explanation / Marking scheme */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Explanation / Marking scheme
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Shown to moderators and, if released, to students"
              className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          {/* Code Questions Only Panel */}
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
                    value={codeConfig.language}
                    onChange={(e) =>
                      setCodeConfig({ ...codeConfig, language: e.target.value })
                    }
                    disabled={type !== "CODE"}
                    className="w-full rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-emerald-300 text-xs disabled:opacity-60"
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
                    disabled={type !== "CODE"}
                    value={codeConfig.timeLimitSec}
                    onChange={(e) =>
                      setCodeConfig({
                        ...codeConfig,
                        timeLimitSec: Number(e.target.value) || 2,
                      })
                    }
                    className="w-full rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-emerald-300 text-xs disabled:opacity-60"
                  />
                </div>
              </div>

              {type === "CODE" ? (
                <div className="space-y-2 pt-1">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      starter code:
                    </label>
                    <textarea
                      rows={3}
                      value={codeConfig.starterCode}
                      onChange={(e) =>
                        setCodeConfig({
                          ...codeConfig,
                          starterCode: e.target.value,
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
                          setCodeConfig({
                            ...codeConfig,
                            testCases: [
                              ...(codeConfig.testCases || []),
                              {
                                input: "",
                                expectedOutput: "",
                                hidden: false,
                              },
                            ],
                          })
                        }
                        className="text-[11px] text-blue-300 hover:underline"
                      >
                        + add test case
                      </button>
                    </div>
                    {(codeConfig.testCases || []).map((tc, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={tc.input}
                          onChange={(e) => {
                            const next = [...codeConfig.testCases];
                            next[idx] = { ...next[idx], input: e.target.value };
                            setCodeConfig({ ...codeConfig, testCases: next });
                          }}
                          placeholder="input"
                          className="col-span-5 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-100"
                        />
                        <input
                          type="text"
                          value={tc.expectedOutput}
                          onChange={(e) => {
                            const next = [...codeConfig.testCases];
                            next[idx] = {
                              ...next[idx],
                              expectedOutput: e.target.value,
                            };
                            setCodeConfig({ ...codeConfig, testCases: next });
                          }}
                          placeholder="expected output"
                          className="col-span-5 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-100"
                        />
                        <label className="col-span-2 flex items-center gap-1 text-[10px] text-slate-300">
                          <input
                            type="checkbox"
                            checked={tc.hidden}
                            onChange={(e) => {
                              const next = [...codeConfig.testCases];
                              next[idx] = {
                                ...next[idx],
                                hidden: e.target.checked,
                              };
                              setCodeConfig({ ...codeConfig, testCases: next });
                            }}
                          />
                          hidden
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-emerald-400/80 space-y-0.5">
                  <p>language: python 3</p>
                  <p>time limit: 2 s</p>
                  <p>test case 1: input → expected output</p>
                  <p>test case 2: (hidden)</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Mandatory Tags + Similar Questions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Mandatory tags</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                All four are required to submit.
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                Course
              </label>
              <select
                value={courseId}
                onChange={(e) => {
                  const nextCourse = courses.find(
                    (c) => c.id === e.target.value
                  );
                  setCourseId(e.target.value);
                  setCourseOutcomeId(nextCourse?.outcomes?.[0]?.id || "");
                }}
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
                value={courseOutcomeId}
                onChange={(e) => setCourseOutcomeId(e.target.value)}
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
                value={bloomLevel}
                onChange={(e) => setBloomLevel(e.target.value)}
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
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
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
                value={topicLabel}
                onChange={(e) => setTopicLabel(e.target.value)}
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
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Similar questions duplicate detector */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Similar questions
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
