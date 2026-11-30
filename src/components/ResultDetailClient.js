"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import ProgressBar from "@/components/ProgressBar";
import UserBadge from "@/components/UserBadge";

export default function ResultDetailClient({
  attempt,
  rankBand,
  canGrade,
  otherAttempts = [],
}) {
  const router = useRouter();
  const [gradingItem, setGradingItem] = useState(null);
  const [scoreInput, setScoreInput] = useState(0);
  const [feedbackInput, setFeedbackInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiCoaching, setAiCoaching] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  async function handleGenerateStudyPlan() {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "STUDENT_STUDY_COACH",
          attemptId: attempt.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.coachingText) {
        setAiCoaching(data.coachingText);
      }
    } finally {
      setAiBusy(false);
    }
  }

  const answers = attempt.answers || [];
  const attemptedCount = answers.filter(
    (a) =>
      a.selectedOption ||
      (a.responseText && a.responseText.trim()) ||
      (a.codeText && a.codeText.trim().length > 10)
  ).length;
  const scorePct =
    attempt.maxScore > 0
      ? Math.round((attempt.totalScore / attempt.maxScore) * 100)
      : 0;

  // Performance by CO
  const coGroups = {};
  for (const ans of answers) {
    const co = ans.question.courseOutcome;
    const key = co?.code || "CO1";
    if (!coGroups[key]) {
      coGroups[key] = {
        code: key,
        title: co?.title || "",
        earned: 0,
        max: 0,
      };
    }
    coGroups[key].earned += ans.manualScore ?? ans.autoScore ?? 0;
    coGroups[key].max += ans.maxMarks;
  }
  const coList = Object.values(coGroups).sort((a, b) =>
    a.code.localeCompare(b.code)
  );
  const weakestCo = coList.reduce(
    (min, c) =>
      !min ||
      (c.max > 0 ? c.earned / c.max : 1) <
        (min.max > 0 ? min.earned / min.max : 1)
        ? c
        : min,
    null
  );

  async function submitGrade(e) {
    e.preventDefault();
    if (!gradingItem) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/results/${attempt.id}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerId: gradingItem.id,
          manualScore: Number(scoreInput),
          feedback: feedbackInput,
        }),
      });
      if (res.ok) {
        setGradingItem(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Result · {attempt.assessment.title}
          </h1>
          {otherAttempts.length > 1 ? (
            <select
              value={attempt.id}
              onChange={(e) => router.push(`/results/${e.target.value}`)}
              className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700"
            >
              {otherAttempts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.student.name} · {a.assessment.title}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <UserBadge user={attempt.student} />
      </div>

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Dark Navy Score Card */}
        <div className="bg-[#162A6E] text-white rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <p className="text-xs text-blue-200 font-medium">Your score</p>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-4xl font-bold tabular-nums">
              {attempt.totalScore}
            </span>
            <span className="text-lg text-blue-200 font-medium tabular-nums">
              /{attempt.maxScore}
            </span>
          </div>
          <div className="mt-3">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-semibold text-white">
              {scorePct}%
            </span>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-2xs flex flex-col justify-center">
          <p className="text-3xl font-bold text-gray-900 tabular-nums">
            {attemptedCount} / {answers.length}
          </p>
          <p className="text-xs text-gray-500 mt-1.5">Questions attempted</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-2xs flex flex-col justify-center">
          <p className="text-3xl font-bold text-gray-900">{rankBand}</p>
          <p className="text-xs text-gray-500 mt-1.5">Class rank band</p>
        </div>
      </div>

      {/* Performance by CO + Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900">
              Performance by course outcome
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Marks scored out of marks available
            </p>
          </div>
          <div className="space-y-3.5">
            {coList.map((co) => {
              const pct = co.max > 0 ? Math.round((co.earned / co.max) * 100) : 0;
              return (
                <ProgressBar
                  key={co.code}
                  label={`${co.code} · ${co.title}`}
                  valueText={`${co.earned} / ${co.max}`}
                  percent={pct}
                  tone={pct < 60 ? "amber" : "blue"}
                />
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-gray-900">
              Feedback
            </h2>
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleGenerateStudyPlan}
              className="px-3 py-1 rounded-full bg-[#162A6E] hover:bg-[#1D4ED8] text-white text-[11px] font-medium disabled:opacity-50"
            >
              {aiBusy ? "Analysing..." : "✦ AI study plan"}
            </button>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {scorePct >= 75
              ? `Strong overall performance (${scorePct}%). `
              : `Completed ${attemptedCount} of ${answers.length} items. `}
            {weakestCo
              ? `Focus practice on ${weakestCo.code} (${weakestCo.title}), where marks can improve most.`
              : "Review question-level explanations below."}
          </p>
          {aiCoaching ? (
            <div className="rounded-xl bg-[#F7F4EE] border border-blue-200/80 p-3.5 text-xs text-gray-800 whitespace-pre-line leading-relaxed">
              {aiCoaching}
            </div>
          ) : null}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-gray-500">
              Suggested practice
            </p>
            <div className="flex flex-wrap gap-2">
              {weakestCo ? (
                <StatusBadge value={weakestCo.code} variant="CO" />
              ) : null}
              <StatusBadge value="Create" variant="BLOOM" />
              <StatusBadge value="Evaluate" variant="BLOOM" />
            </div>
          </div>
        </div>
      </div>

      {/* Question Review Table */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-gray-900">
            Question review
          </h2>
          <span className="text-xs text-gray-500">
            {attempt.assessment.releaseAnswers
              ? "Correct answers released by faculty"
              : "Marks summary"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-2.5 pr-3">#</th>
                <th className="py-2.5 pr-4">Question</th>
                <th className="py-2.5 pr-3">Outcome</th>
                <th className="py-2.5 pr-3">Your marks</th>
                <th className="py-2.5 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {answers.map((ans, idx) => {
                const earned = ans.manualScore ?? ans.autoScore ?? 0;
                let badgeLabel = "Partial";
                let badgeVariant = "PARTIAL";

                if (ans.question.type === "CODE") {
                  let tests = [];
                  try {
                    tests = JSON.parse(ans.testResultsJson || "[]");
                  } catch {}
                  const passed = tests.filter((t) => t.passed).length;
                  badgeLabel = tests.length
                    ? `${passed} of ${tests.length} tests`
                    : `${earned}/${ans.maxMarks}`;
                  badgeVariant =
                    tests.length && passed === tests.length
                      ? "CORRECT"
                      : "PARTIAL";
                } else if (earned >= ans.maxMarks) {
                  badgeLabel = "Correct";
                  badgeVariant = "CORRECT";
                } else if (earned === 0) {
                  badgeLabel = "Incorrect";
                  badgeVariant = "REJECTED";
                }

                return (
                  <tr key={ans.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-3 text-gray-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 pr-4 max-w-md">
                      <p className="font-semibold text-gray-900 line-clamp-1">
                        {ans.question.text}
                      </p>
                      {ans.feedback ? (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Feedback: {ans.feedback}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge
                        value={ans.question.courseOutcome?.code || "CO1"}
                        variant="CO"
                      />
                    </td>
                    <td className="py-3 pr-3 font-medium text-gray-800 tabular-nums">
                      {earned} / {ans.maxMarks}
                    </td>
                    <td className="py-3 text-right space-x-2 whitespace-nowrap">
                      <StatusBadge value={badgeLabel} variant={badgeVariant} />
                      {canGrade &&
                      ["SHORT", "LONG"].includes(ans.question.type) ? (
                        <button
                          type="button"
                          onClick={() => {
                            setGradingItem(ans);
                            setScoreInput(earned);
                            setFeedbackInput(ans.feedback || "");
                          }}
                          className="px-2.5 py-1 rounded-full border border-gray-300 text-[11px] font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Grade
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rubric Grading Modal for Faculty */}
      {gradingItem ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-lg w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Rubric Grading · Max {gradingItem.maxMarks} marks
            </h3>
            <p className="text-xs text-gray-700 font-medium">
              {gradingItem.question.text}
            </p>
            <div className="rounded-lg bg-stone-50 border border-gray-200 p-3 text-xs text-gray-700">
              <p className="font-semibold text-gray-900 mb-1">
                Student response:
              </p>
              <p>{gradingItem.responseText || "(No response submitted)"}</p>
            </div>
            <form onSubmit={submitGrade} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Marks awarded (0 – {gradingItem.maxMarks})
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={gradingItem.maxMarks}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Rubric feedback
                </label>
                <textarea
                  rows={2}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGradingItem(null)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  {busy ? "Saving..." : "Save grade"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
