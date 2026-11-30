"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import ProgressBar from "@/components/ProgressBar";
import { computeBlueprintCoverage } from "@/lib/paperGenerator";

const BLOOM_LEVELS = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const QUESTION_TYPES = [
  { value: "MCQ", label: "MCQ" },
  { value: "SHORT", label: "Short" },
  { value: "LONG", label: "Long" },
  { value: "TRUE_FALSE", label: "True/False" },
  { value: "MATCH", label: "Match" },
  { value: "CODE", label: "Code" },
];

export default function BlueprintEditorClient({
  blueprint,
  allBlueprints,
  courses,
  approvedCountsByKey,
  canEdit,
}) {
  const router = useRouter();
  const [title, setTitle] = useState(blueprint?.title || "Mid Semester");
  const [courseId, setCourseId] = useState(
    blueprint?.courseId || courses[0]?.id || ""
  );
  const [totalMarks, setTotalMarks] = useState(blueprint?.totalMarks || 50);
  const [durationMinutes, setDurationMinutes] = useState(
    blueprint?.durationMinutes || 90
  );

  let initialOptions = {
    createSetsABC: true,
    avoidLastTwoExams: true,
    shuffleOrder: false,
    includeAnswerKey: true,
  };
  try {
    if (blueprint?.optionsJson) {
      initialOptions = {
        ...initialOptions,
        ...JSON.parse(blueprint.optionsJson),
      };
    }
  } catch {}

  const [options, setOptions] = useState(initialOptions);
  const activeCourse = courses.find((c) => c.id === courseId) || courses[0];
  const outcomes = useMemo(
    () => activeCourse?.outcomes || [],
    [activeCourse]
  );

  const [rows, setRows] = useState(
    blueprint?.rows?.length
      ? blueprint.rows.map((r) => ({
          id: r.id,
          courseOutcomeId: r.courseOutcomeId,
          bloomLevel: r.bloomLevel,
          difficulty: r.difficulty,
          questionType: r.questionType,
          quantity: r.quantity,
          marksEach: r.marksEach,
        }))
      : [
          {
            id: "row-1",
            courseOutcomeId: outcomes[0]?.id || "",
            bloomLevel: "Remember",
            difficulty: "Easy",
            questionType: "MCQ",
            quantity: 5,
            marksEach: 1,
          },
        ]
  );

  const [extraPoolCount, setExtraPoolCount] = useState(0);
  const [deleteBlueprintOpen, setDeleteBlueprintOpen] = useState(false);
  const [aiAdvisor, setAiAdvisor] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const coverage = useMemo(
    () => computeBlueprintCoverage(rows, outcomes, totalMarks),
    [rows, outcomes, totalMarks]
  );

  const shortageHints = useMemo(() => {
    const hints = [];
    if (coverage.unallocatedMarks > 0) {
      hints.push(`${coverage.unallocatedMarks} marks are not allocated yet.`);
    } else if (coverage.allocatedMarks > Number(totalMarks)) {
      hints.push(
        `Allocated marks (${coverage.allocatedMarks}) exceed target (${totalMarks}).`
      );
    }
    for (const r of rows) {
      const key = `${courseId}:${r.courseOutcomeId}:${r.difficulty}`;
      const avail = approvedCountsByKey[key] || 0;
      const co = outcomes.find((o) => o.id === r.courseOutcomeId);
      if (avail < Number(r.quantity || 0)) {
        hints.push(
          `Only ${avail} approved ${r.difficulty} question${
            avail === 1 ? "" : "s"
          } exist for ${co?.code || "CO"} (need ${r.quantity}).`
        );
      }
    }
    return hints;
  }, [rows, coverage, totalMarks, courseId, approvedCountsByKey, outcomes]);

  function addRow() {
    setRows([
      ...rows,
      {
        id: `new-${Date.now()}`,
        courseOutcomeId: outcomes[0]?.id || "",
        bloomLevel: "Understand",
        difficulty: "Medium",
        questionType: "SHORT",
        quantity: 1,
        marksEach: 3,
      },
    ]);
  }

  function updateRow(idx, field, value) {
    const next = [...rows];
    next[idx] = { ...next[idx], [field]: value };
    setRows(next);
  }

  function removeRow(idx) {
    if (rows.length <= 1) return;
    setRows(rows.filter((_, i) => i !== idx));
  }

  async function saveBlueprint(asNew = false) {
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      const endpoint =
        blueprint && !asNew
          ? `/api/blueprints/${blueprint.id}`
          : "/api/blueprints";
      const method = blueprint && !asNew ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          courseId,
          totalMarks: Number(totalMarks),
          durationMinutes: Number(durationMinutes),
          rows,
          options,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save blueprint.");
      } else {
        setStatusMsg("Blueprint template saved.");
        if (asNew && data.blueprint?.id) {
          router.push(`/blueprints/${data.blueprint.id}`);
        }
        router.refresh();
      }
      return data.blueprint;
    } catch {
      setErrorMsg("Network error saving blueprint.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleGeneratePaper() {
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      let bpId = blueprint?.id;
      // Persist latest edits before generating
      const saved = await saveBlueprint(!bpId);
      if (saved?.id) bpId = saved.id;
      if (!bpId) {
        setBusy(false);
        return;
      }

      const res = await fetch(`/api/blueprints/${bpId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperTitle: title,
          questionCount: coverage.totalQuestions,
          extraPoolCount: Number(extraPoolCount) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Paper generation failed.");
        setBusy(false);
        return;
      }

      router.push(`/papers/${data.paper.id}`);
      router.refresh();
    } catch {
      setErrorMsg("Network error generating paper.");
      setBusy(false);
    }
  }

  async function handleDeleteBlueprint() {
    if (!blueprint?.id) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/blueprints/${blueprint.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to delete blueprint.");
        setDeleteBlueprintOpen(false);
        setBusy(false);
        return;
      }
      setDeleteBlueprintOpen(false);
      router.push("/blueprints");
      router.refresh();
    } catch {
      setErrorMsg("Network error deleting blueprint.");
      setDeleteBlueprintOpen(false);
      setBusy(false);
    }
  }

  async function handleRunAiAdvisor() {
    setAiBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "BLUEPRINT_ADVISE",
          courseId,
          totalMarks: Number(totalMarks) || 50,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "AI advisor failed.");
      } else {
        setAiAdvisor(data);
      }
    } catch {
      setErrorMsg("Network error calling AI Blueprint Advisor.");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
              Blueprint · {title}
            </h1>
            {allBlueprints.length > 1 ? (
              <select
                value={blueprint?.id || ""}
                onChange={(e) => router.push(`/blueprints/${e.target.value}`)}
                className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700"
              >
                {allBlueprints.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.course.code} · {bp.title}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleRunAiAdvisor}
              className="px-4 py-2 rounded-full bg-[#162A6E] hover:bg-[#1D368A] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
            >
              {aiBusy ? "Analysing bank..." : "✦ AI Blueprint Advisor"}
            </button>
            {blueprint ? (
              <>
                <Link
                  href="/blueprints/new"
                  className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  + New blueprint
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteBlueprintOpen(true)}
                  className="px-4 py-2 rounded-full bg-white border border-red-200 text-xs sm:text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete blueprint
                </button>
              </>
            ) : null}
            <button
              type="button"
              disabled={busy}
              onClick={() => saveBlueprint(false)}
              className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
            >
              Save as template
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleGeneratePaper}
              className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
            >
              {busy ? "Generating..." : "Generate paper"}
            </button>
          </div>
        ) : (
          <Link
            href="/papers"
            className="px-4 py-2 rounded-full border border-gray-300 text-xs font-medium text-gray-700 bg-white"
          >
            View papers
          </Link>
        )}
      </div>

      {errorMsg ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {errorMsg}
        </div>
      ) : null}
      {statusMsg ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-700">
          {statusMsg}
        </div>
      ) : null}

      {aiAdvisor ? (
        <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#162A6E] text-white text-xs font-semibold">
                ✦ AI Blueprint Advisor ({aiAdvisor.mode === "gemini" ? "Gemini Live" : "Offline AI"})
              </span>
            </div>
            <div className="flex items-center gap-2">
              {aiAdvisor.recommendedRows?.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setRows(aiAdvisor.recommendedRows);
                    setStatusMsg("Applied AI-recommended blueprint rows.");
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium"
                >
                  Apply recommended rows
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setAiAdvisor(null)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Dismiss
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-gray-700">{aiAdvisor.summary}</p>
          {aiAdvisor.gaps?.length ? (
            <ul className="list-disc pl-5 text-xs text-amber-800 space-y-1">
              {aiAdvisor.gaps.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* Top 3 Metadata Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-2xs">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
            Course
          </label>
          <select
            value={courseId}
            disabled={!canEdit}
            onChange={(e) => {
              const nextCourse = courses.find((c) => c.id === e.target.value);
              setCourseId(e.target.value);
              if (nextCourse?.outcomes?.length) {
                setRows(
                  rows.map((r) => ({
                    ...r,
                    courseOutcomeId: nextCourse.outcomes[0].id,
                  }))
                );
              }
            }}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-2xs">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
            Total marks
          </label>
          <input
            type="number"
            min={10}
            max={200}
            disabled={!canEdit}
            value={totalMarks}
            onChange={(e) => setTotalMarks(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
          />
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-2xs">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
            Duration (minutes)
          </label>
          <input
            type="number"
            min={15}
            max={240}
            disabled={!canEdit}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
          />
        </div>
      </div>

      {/* Main Split: Blueprint Rows + Coverage & Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-sm sm:text-base font-bold text-gray-900">
                Blueprint rows
              </h2>
              <input
                type="text"
                value={title}
                disabled={!canEdit}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Blueprint title"
                className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-700"
              />
            </div>
            {canEdit ? (
              <button
                type="button"
                onClick={addRow}
                className="px-3.5 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
              >
                + Add row
              </button>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="py-2 pr-2">Outcome</th>
                  <th className="py-2 pr-2">Bloom</th>
                  <th className="py-2 pr-2">Difficulty</th>
                  <th className="py-2 pr-2">Type</th>
                  <th className="py-2 pr-2">Qty</th>
                  <th className="py-2 pr-2">Marks each</th>
                  <th className="py-2 text-right">Total</th>
                  {canEdit ? <th className="py-2 pl-2" /> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r, idx) => {
                  const rowTotal =
                    Number(r.quantity || 0) * Number(r.marksEach || 0);
                  return (
                    <tr key={r.id || idx}>
                      <td className="py-2.5 pr-2">
                        <select
                          disabled={!canEdit}
                          value={r.courseOutcomeId}
                          onChange={(e) =>
                            updateRow(idx, "courseOutcomeId", e.target.value)
                          }
                          className="rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 text-xs font-medium"
                        >
                          {outcomes.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.code}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 pr-2">
                        <select
                          disabled={!canEdit}
                          value={r.bloomLevel}
                          onChange={(e) =>
                            updateRow(idx, "bloomLevel", e.target.value)
                          }
                          className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                        >
                          {BLOOM_LEVELS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 pr-2">
                        <select
                          disabled={!canEdit}
                          value={r.difficulty}
                          onChange={(e) =>
                            updateRow(idx, "difficulty", e.target.value)
                          }
                          className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                        >
                          {DIFFICULTIES.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 pr-2">
                        <select
                          disabled={!canEdit}
                          value={r.questionType}
                          onChange={(e) =>
                            updateRow(idx, "questionType", e.target.value)
                          }
                          className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                        >
                          {QUESTION_TYPES.map((qt) => (
                            <option key={qt.value} value={qt.value}>
                              {qt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 pr-2">
                        <input
                          type="number"
                          min={1}
                          max={50}
                          disabled={!canEdit}
                          value={r.quantity}
                          onChange={(e) =>
                            updateRow(idx, "quantity", Number(e.target.value))
                          }
                          className="w-14 rounded-lg border border-gray-200 px-2 py-1 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 pr-2">
                        <input
                          type="number"
                          min={1}
                          max={25}
                          disabled={!canEdit}
                          value={r.marksEach}
                          onChange={(e) =>
                            updateRow(idx, "marksEach", Number(e.target.value))
                          }
                          className="w-14 rounded-lg border border-gray-200 px-2 py-1 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 text-right font-bold text-gray-900 tabular-nums">
                        {rowTotal}
                      </td>
                      {canEdit ? (
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="text-xs text-gray-400 hover:text-red-600"
                            title="Remove row"
                          >
                            ✕
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-200 font-bold text-gray-900">
                  <td colSpan={4} className="py-3">
                    Total
                  </td>
                  <td className="py-3 tabular-nums">
                    {coverage.totalQuestions}
                  </td>
                  <td />
                  <td className="py-3 text-right tabular-nums">
                    {coverage.allocatedMarks} / {totalMarks}
                  </td>
                  {canEdit ? <td /> : null}
                </tr>
              </tfoot>
            </table>
          </div>

          {shortageHints.length > 0 ? (
            <div className="rounded-xl bg-[#FEF7E0] border border-[#F2DF9F] px-4 py-3 text-xs text-[#6B4E00]">
              {shortageHints.join(" ")}
            </div>
          ) : (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
              <StatusBadge value="Pass" variant="PASS" />
              All {totalMarks} marks allocated with sufficient approved questions in bank.
            </div>
          )}
        </div>

        {/* Right Sidebar: Coverage & Generation Options */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Coverage by outcome
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">Share of total marks</p>
            </div>
            <div className="space-y-3">
              {coverage.byOutcome.map((co) => (
                <ProgressBar
                  key={co.courseOutcomeId}
                  label={co.code}
                  valueText={`${co.share}%`}
                  percent={co.share}
                  tone="blue"
                />
              ))}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <h2 className="text-sm font-bold text-gray-900">
              Generation options
            </h2>
            <div className="space-y-2.5 text-xs sm:text-sm text-gray-700">
              {[
                { key: "createSetsABC", label: "Create sets A, B and C" },
                {
                  key: "avoidLastTwoExams",
                  label: "Avoid questions used in the last 2 exams",
                },
                {
                  key: "shuffleOrder",
                  label: "Shuffle question order per student",
                },
                {
                  key: "includeAnswerKey",
                  label: "Include answer key and scheme",
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(options[opt.key])}
                    onChange={(e) =>
                      setOptions({ ...options, [opt.key]: e.target.checked })
                    }
                    className="rounded border-gray-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="pt-3 border-t border-gray-100 space-y-1.5">
              <label className="block text-xs font-medium text-gray-700">
                Extra pool questions for random student draw
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={50}
                  disabled={!canEdit}
                  value={extraPoolCount}
                  onChange={(e) => setExtraPoolCount(Number(e.target.value) || 0)}
                  className="w-20 rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold"
                />
                <span className="text-[11px] text-gray-500">
                  Set size: {coverage.totalQuestions + (Number(extraPoolCount) || 0)} · Picks {coverage.totalQuestions}/student
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Blueprint Confirmation Modal */}
      {deleteBlueprintOpen && blueprint ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Delete blueprint?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600">
              This will permanently delete blueprint{" "}
              <strong>{blueprint.title}</strong>. Any exam papers already
              generated from it will remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteBlueprintOpen(false)}
                className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteBlueprint}
                className="px-4 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-medium disabled:opacity-50"
              >
                {busy ? "Deleting..." : "Delete blueprint"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
