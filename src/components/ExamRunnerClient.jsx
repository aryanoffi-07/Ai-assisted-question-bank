"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(s / 3600)).padStart(2, "0");
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

export default function ExamRunnerClient({ assessment, attempt, initialItems }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const elapsed = Math.floor(
      (Date.now() - new Date(attempt.startedAt).getTime()) / 1000
    );
    return Math.max(60, assessment.durationMinutes * 60 - elapsed);
  });
  const [saveLabel, setSaveLabel] = useState(
    "Saved automatically · ready"
  );
  const [submitting, setSubmitting] = useState(false);
  const [runningTests, setRunningTests] = useState(false);
  const [tabWarnings, setTabWarnings] = useState(attempt.tabSwitchCount || 0);
  const submittedRef = useRef(false);

  const current = items[currentIndex];

  const handleSubmitExam = useCallback(
    async (autoTriggered = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        const res = await fetch(`/api/assessments/${assessment.id}/attempt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SUBMIT",
            attemptId: attempt.id,
            autoTriggered,
          }),
        });
        if (res.ok) {
          router.push(`/results/${attempt.id}`);
          router.refresh();
        } else {
          submittedRef.current = false;
          setSubmitting(false);
        }
      } catch {
        submittedRef.current = false;
        setSubmitting(false);
      }
    },
    [assessment.id, attempt.id, router]
  );

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [handleSubmitExam]);

  // Tab switch / visibility loss tracking (as promised in Instructions)
  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) {
        setTabWarnings((c) => c + 1);
        fetch(`/api/assessments/${assessment.id}/attempt`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attempt.id,
            tabSwitchDelta: 1,
          }),
        }).catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [assessment.id, attempt.id]);

  async function persistAnswer(itemToSave, extra = {}) {
    setSaveLabel("Saving...");
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/attempt`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: attempt.id,
          questionId: itemToSave.questionId,
          responseText: itemToSave.responseText,
          selectedOption: itemToSave.selectedOption,
          codeText: itemToSave.codeText,
          isMarkedForReview:
            extra.isMarkedForReview ?? itemToSave.isMarkedForReview,
          isVisited: true,
        }),
      });
      if (res.ok) {
        setSaveLabel("Saved automatically · last saved a few seconds ago");
      }
    } catch {
      setSaveLabel("Offline · retrying on next edit");
    }
  }

  function updateCurrentField(patch) {
    setItems((prev) =>
      prev.map((it, idx) =>
        idx === currentIndex ? { ...it, ...patch, isVisited: true } : it
      )
    );
  }

  async function handleNavigate(nextIdx) {
    await persistAnswer(current);
    setCurrentIndex(nextIdx);
  }

  async function handleToggleMark() {
    const nextMarked = !current.isMarkedForReview;
    updateCurrentField({ isMarkedForReview: nextMarked });
    await persistAnswer(current, { isMarkedForReview: nextMarked });
  }

  async function handleRunCodeTests() {
    setRunningTests(true);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RUN_TESTS",
          attemptId: attempt.id,
          questionId: current.questionId,
          codeText: current.codeText,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        updateCurrentField({
          testResultsJson: JSON.stringify(data.results || []),
        });
      }
    } finally {
      setRunningTests(false);
    }
  }

  function isAnswered(it) {
    if (it.question.type === "MCQ" || it.question.type === "TRUE_FALSE") {
      return Boolean(it.selectedOption);
    }
    if (it.question.type === "CODE") {
      return Boolean(it.codeText && it.codeText.trim().length > 10);
    }
    return Boolean(it.responseText && it.responseText.trim().length > 0);
  }

  let options = [];
  let testResults = [];
  let matchGiven = {};
  if (current) {
    try {
      options = JSON.parse(current.question.optionsJson || "[]");
      testResults = JSON.parse(current.testResultsJson || "[]");
      if (current.question.type === "MATCH" && current.responseText) {
        matchGiven = JSON.parse(current.responseText || "{}");
      }
    } catch {}
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Floating Spatial Exam Top Bar (No Sidebar) */}
      <header className="m-3 sm:m-4 mb-0 rounded-2xl spatial-glass-dark text-white px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-200">
            {assessment.course.code} {assessment.course.title}
          </p>
          <h1 className="text-sm sm:text-lg font-bold tracking-tight">
            {assessment.title}
          </h1>
        </div>

        <div className="px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-lg sm:text-2xl font-bold tabular-nums tracking-wider">
          {formatClock(secondsLeft)}
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => handleSubmitExam(false)}
          className="spatial-pill px-4 py-2 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] border border-red-300/30 text-white text-xs sm:text-sm font-medium disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit test"}
        </button>
      </header>

      {/* Main Runner Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Question Card */}
        <div className="lg:col-span-8 spatial-glass-strong rounded-2xl p-6 sm:p-7 space-y-5">
          {current ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-gray-500">
                  Question {currentIndex + 1} of {items.length} ·{" "}
                  {current.maxMarks} mark{current.maxMarks > 1 ? "s" : ""}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] text-xs font-medium border border-blue-200">
                  {current.question.type === "SHORT"
                    ? "Short answer"
                    : current.question.type === "LONG"
                    ? "Long answer"
                    : current.question.type === "TRUE_FALSE"
                    ? "True / False"
                    : current.question.type}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-snug">
                {current.question.text}
              </h2>

              {/* Answer Input by Question Type */}
              {current.question.type === "MCQ" ? (
                <div className="space-y-2.5">
                  {options.map((opt, idx) => {
                    const checked = String(current.selectedOption) === String(idx);
                    return (
                      <label
                        key={idx}
                        className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? "border-[#1D4ED8] bg-blue-50/70"
                            : "border-gray-200 hover:bg-stone-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${current.id}`}
                          checked={checked}
                          onChange={() => {
                            const val = String(idx);
                            updateCurrentField({ selectedOption: val });
                            persistAnswer({ ...current, selectedOption: val });
                          }}
                          className="text-[#1D4ED8]"
                        />
                        <span className="text-sm text-gray-800">
                          {String.fromCharCode(65 + idx)}. {opt}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              {current.question.type === "TRUE_FALSE" ? (
                <div className="flex gap-3">
                  {["True", "False"].map((val) => {
                    const checked = current.selectedOption === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          updateCurrentField({ selectedOption: val });
                          persistAnswer({ ...current, selectedOption: val });
                        }}
                        className={`px-5 py-2.5 rounded-xl border text-sm font-medium ${
                          checked
                            ? "bg-[#162A6E] text-white border-[#162A6E]"
                            : "bg-white text-gray-700 border-gray-300"
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {current.question.type === "MATCH" ? (
                <div className="space-y-3">
                  {options.map((pair, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center p-3 rounded-xl border border-gray-200 bg-stone-50"
                    >
                      <span className="text-sm font-medium text-gray-900">
                        {pair.left}
                      </span>
                      <select
                        value={matchGiven[pair.left] || ""}
                        onChange={(e) => {
                          const nextMap = {
                            ...matchGiven,
                            [pair.left]: e.target.value,
                          };
                          const json = JSON.stringify(nextMap);
                          updateCurrentField({ responseText: json });
                          persistAnswer({ ...current, responseText: json });
                        }}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm"
                      >
                        <option value="">Select match...</option>
                        {options.map((optPair, j) => (
                          <option key={j} value={optPair.right}>
                            {optPair.right}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              ) : null}

              {(current.question.type === "SHORT" ||
                current.question.type === "LONG") && (
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Your answer
                  </label>
                  <textarea
                    rows={current.question.type === "LONG" ? 6 : 4}
                    value={current.responseText || ""}
                    onChange={(e) =>
                      updateCurrentField({ responseText: e.target.value })
                    }
                    onBlur={() => persistAnswer(current)}
                    placeholder="Type your answer here"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
              )}

              {current.question.type === "CODE" ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  <div className="md:col-span-8 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                        Code solution editor
                      </span>
                      <button
                        type="button"
                        disabled={runningTests}
                        onClick={handleRunCodeTests}
                        className="px-3 py-1 rounded-lg bg-[#162A6E] text-white text-xs font-medium hover:bg-[#1E3A8A] disabled:opacity-50"
                      >
                        {runningTests ? "Running..." : "Run test cases"}
                      </button>
                    </div>
                    <textarea
                      rows={8}
                      value={current.codeText || ""}
                      onChange={(e) =>
                        updateCurrentField({ codeText: e.target.value })
                      }
                      onBlur={() => persistAnswer(current)}
                      className="w-full rounded-xl bg-[#0F172A] text-emerald-300 font-mono text-xs p-4 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                  <div className="md:col-span-4 rounded-xl border border-gray-200 p-4 space-y-2.5 bg-white">
                    <p className="text-xs font-bold text-gray-900">Test cases</p>
                    {testResults.length === 0 ? (
                      <p className="text-xs text-gray-500">
                        Click &ldquo;Run test cases&rdquo; to evaluate your code.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {testResults.map((tr, idx) => (
                          <div key={idx}>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                tr.passed
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {tr.name} {tr.passed ? "passed" : "failed"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <p className="text-xs text-gray-500">{saveLabel}</p>

              {/* Footer Controls */}
              <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => handleNavigate(currentIndex - 1)}
                  className="px-4 py-2 rounded-full border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  ← Previous
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleToggleMark}
                    className={`px-4 py-2 rounded-full border text-xs sm:text-sm font-medium ${
                      current.isMarkedForReview
                        ? "bg-amber-50 border-amber-300 text-amber-800"
                        : "border-gray-300 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {current.isMarkedForReview
                      ? "Marked for review"
                      : "Mark for review"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (currentIndex < items.length - 1) {
                        handleNavigate(currentIndex + 1);
                      } else {
                        persistAnswer(current);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
                  >
                    {currentIndex < items.length - 1
                      ? "Save & next →"
                      : "Save answer"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-gray-500">
              No questions found in this assessment paper.
            </p>
          )}
        </div>

        {/* Right Sidebar: Question Palette + Instructions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="spatial-glass-strong rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-900">Question palette</h2>
            <div className="grid grid-cols-4 gap-2.5">
              {items.map((it, idx) => {
                const isCurrent = idx === currentIndex;
                const answered = isAnswered(it);
                const marked = it.isMarkedForReview;

                let cls =
                  "bg-[#ECEAE4] text-gray-700 border-transparent hover:bg-stone-200";
                if (isCurrent) {
                  cls = "bg-[#1D4ED8] text-white border-[#1D4ED8]";
                } else if (marked) {
                  cls = "bg-amber-100 text-amber-900 border-amber-300";
                } else if (answered) {
                  cls = "bg-emerald-100 text-emerald-800 border-emerald-300";
                }

                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => handleNavigate(idx)}
                    className={`h-10 rounded-lg border text-xs font-bold transition-colors ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-medium">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Answered
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                Marked
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECEAE4] text-gray-700">
                Not visited
              </span>
            </div>
          </div>

          <div className="spatial-glass-strong rounded-2xl p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-gray-900">Instructions</h2>
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-gray-600">
              <li>Answers are saved automatically.</li>
              <li>The test submits when time ends.</li>
              <li>Leaving full screen or tab is recorded ({tabWarnings} logged).</li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
