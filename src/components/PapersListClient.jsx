"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";

export default function PapersListClient({
  papers,
  courses,
  blueprints,
  canCreate,
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [title, setTitle] = useState("");
  const [setLabel, setSetLabel] = useState("Question Set 1");
  const [blueprintId, setBlueprintId] = useState("");
  const [questionCount, setQuestionCount] = useState(20);
  const [poolSize, setPoolSize] = useState(25);
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [autoPopulate, setAutoPopulate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [listError, setListError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const courseBlueprints = blueprints.filter((b) => b.courseId === courseId);

  async function handleDeletePaper() {
    if (!deleteTarget) return;
    setBusy(true);
    setListError("");
    try {
      const res = await fetch(`/api/papers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setListError(data.error || "Could not delete paper.");
      } else {
        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      setListError("Network error deleting paper.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePaper(e) {
    e.preventDefault();
    setErr("");
    if (!title.trim()) {
      setErr("Please enter a paper title.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          title: title.trim(),
          setLabel: setLabel.trim() || "Question Set 1",
          blueprintId: blueprintId || null,
          questionCount: Number(questionCount) || 20,
          poolSize: Math.max(Number(questionCount) || 1, Number(poolSize) || 20),
          durationMinutes: Number(durationMinutes) || 90,
          autoPopulate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to create paper.");
        setBusy(false);
        return;
      }
      setModalOpen(false);
      router.push(`/papers/${data.paper.id}`);
      router.refresh();
    } catch {
      setErr("Network error creating paper.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Generated Exam Papers &amp; Question Sets
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Each paper owns its own isolated Question Set. Add, remove, or swap
            questions per paper and configure random per-student selection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/blueprints"
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            Open Blueprints
          </Link>
          {canCreate ? (
            <button
              type="button"
              onClick={() => {
                setErr("");
                setModalOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
            >
              + New paper / question set
            </button>
          ) : null}
        </div>
      </div>

      {listError ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {listError}
        </div>
      ) : null}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-3 px-5">Paper &amp; Set</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Question Set Pool</th>
                <th className="py-3 px-4">Per Student</th>
                <th className="py-3 px-4">Marks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {papers.map((p) => {
                const poolTotal = p._count.questions;
                const perStudent =
                  p.questionCount > 0
                    ? Math.min(p.questionCount, poolTotal)
                    : poolTotal;
                return (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="py-3.5 px-5 font-semibold text-gray-900">
                      {p.title} · {p.setLabel}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {p.course.code} {p.course.title}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 tabular-nums">
                      {poolTotal} in set
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 tabular-nums">
                      {perStudent} random
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 tabular-nums">
                      {p.totalMarks}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/papers/${p.id}`}
                        className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
                      >
                        Manage set &amp; preview
                      </Link>
                      {canCreate ? (
                        <button
                          type="button"
                          onClick={() => {
                            setListError("");
                            setDeleteTarget(p);
                          }}
                          className="px-3 py-1.5 rounded-full border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          Delete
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

      {/* Create New Paper + Isolated Question Set Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                Create paper &amp; isolated question set
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Each paper gets its own Question Set (not shared with other papers,
              even within the same course). Questions unused in other papers of
              this course are picked first.
            </p>
            <form onSubmit={handleCreatePaper} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Course
                  </label>
                  <select
                    value={courseId}
                    onChange={(e) => {
                      setCourseId(e.target.value);
                      setBlueprintId("");
                    }}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Set label
                  </label>
                  <input
                    type="text"
                    value={setLabel}
                    onChange={(e) => setSetLabel(e.target.value)}
                    placeholder="e.g. Set 1 / Paper A"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Paper title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. INT257 End Term Paper 2"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Blueprint (optional)
                </label>
                <select
                  value={blueprintId}
                  onChange={(e) => setBlueprintId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Custom (no blueprint)</option>
                  {courseBlueprints.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.title} ({bp.totalMarks} marks)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Qs / student
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={questionCount}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 1;
                      setQuestionCount(val);
                      if (poolSize < val) setPoolSize(val);
                    }}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Set pool size
                  </label>
                  <input
                    type="number"
                    min={questionCount}
                    max={200}
                    value={poolSize}
                    onChange={(e) => setPoolSize(Number(e.target.value) || questionCount)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Duration (m)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 90)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPopulate}
                  onChange={(e) => setAutoPopulate(e.target.checked)}
                />
                Auto-fill initial question set from approved bank (avoids other
                papers of this course)
              </label>

              {err ? (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {err}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  {busy ? "Creating..." : "Create paper"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Paper Confirmation Modal */}
      {deleteTarget ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Delete exam paper?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600">
              This will permanently remove{" "}
              <strong>
                {deleteTarget.title} · {deleteTarget.setLabel}
              </strong>{" "}
              and its isolated Question Set. Questions in the Question Bank will
              not be deleted.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeletePaper}
                className="px-4 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-medium disabled:opacity-50"
              >
                {busy ? "Deleting..." : "Delete paper"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
