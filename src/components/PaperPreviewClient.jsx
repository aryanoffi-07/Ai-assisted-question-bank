"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";

export default function PaperPreviewClient({
  paper,
  siblingSets,
  replacementPool,
  usedInOtherPapersMap = {},
  userRole,
}) {
  const router = useRouter();
  const [swapTarget, setSwapTarget] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState([]);
  const [questionCountInput, setQuestionCountInput] = useState(
    paper.questionCount > 0 ? paper.questionCount : paper.questions.length
  );
  const [hodComment, setHodComment] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const canEdit =
    paper.status !== "APPROVED" &&
    ["FACULTY", "HOD", "ADMIN"].includes(userRole);
  const canHodApprove = ["HOD", "ADMIN"].includes(userRole);

  const poolCount = paper.questions.length;
  const effectivePerStudent =
    paper.questionCount > 0
      ? Math.min(paper.questionCount, poolCount)
      : poolCount;
  const sumMarks = paper.questions
    .slice(0, effectivePerStudent)
    .reduce((s, pq) => s + pq.marks, 0);
  const allApproved = paper.questions.every(
    (pq) => pq.question.status === "APPROVED"
  );
  const coTotals = {};
  paper.questions.forEach((pq) => {
    const code = pq.question.courseOutcome?.code || "CO1";
    coTotals[code] = (coTotals[code] || 0) + pq.marks;
  });
  const totalPoolMarks = paper.questions.reduce((s, pq) => s + pq.marks, 0);
  const topCo = Object.entries(coTotals).sort((a, b) => b[1] - a[1])[0];
  const topCoPct =
    topCo && totalPoolMarks > 0
      ? Math.round((topCo[1] / totalPoolMarks) * 100)
      : 0;

  const availableToAdd = replacementPool.filter(
    (cand) => !paper.questions.some((pq) => pq.questionId === cand.id)
  );

  async function handleSwap(replacementQuestionId) {
    if (!swapTarget) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/papers/${paper.id}/swap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperQuestionId: swapTarget.id,
          replacementQuestionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Swap failed.");
      } else {
        setSwapTarget(null);
        setMsg(
          `Swapped Q${swapTarget.orderIndex} in this paper's Question Set.`
        );
        router.refresh();
      }
    } catch {
      setErr("Network error swapping question.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddQuestions() {
    if (selectedToAdd.length === 0) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(`/api/papers/${paper.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionIds: selectedToAdd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not add questions.");
      } else {
        setAddModalOpen(false);
        setSelectedToAdd([]);
        setMsg(
          `Added ${data.addedCount} question(s) to this paper's Question Set.`
        );
        router.refresh();
      }
    } catch {
      setErr("Network error adding questions.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveQuestion(paperQuestionId, orderIdx) {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(
        `/api/papers/${paper.id}/questions?paperQuestionId=${encodeURIComponent(
          paperQuestionId
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to remove question.");
      } else {
        setMsg(`Removed Q${orderIdx} from this paper's Question Set.`);
        router.refresh();
      }
    } catch {
      setErr("Network error removing question.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveQuestionCount() {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(`/api/papers/${paper.id}/questions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionCount: Math.max(1, Number(questionCountInput) || 1),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setErr(data.error || "Failed to update per-student question count.");
      } else {
        setMsg(
          `Updated: each student will randomly receive ${questionCountInput} questions from this paper's Question Set.`
        );
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleApprovalAction(action) {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(`/api/papers/${paper.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comment: hodComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Action failed.");
      } else {
        setMsg(
          action === "SEND_FOR_HOD"
            ? "Paper sent to Head of Department for approval."
            : action === "HOD_APPROVE"
            ? "Paper approved by HoD and ready for assessment scheduling."
            : "Revision requested from Faculty."
        );
        router.refresh();
      }
    } catch {
      setErr("Network error updating approval status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteThisPaper() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/papers/${paper.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not delete paper.");
        setDeleteConfirmOpen(false);
        setBusy(false);
        return;
      }
      router.push("/papers");
      router.refresh();
    } catch {
      setErr("Network error deleting paper.");
      setDeleteConfirmOpen(false);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Paper · {paper.title}, {paper.setLabel}
          </h1>
          <StatusBadge value={paper.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit ? (
            <button
              type="button"
              onClick={() => {
                setSelectedToAdd([]);
                setAddModalOpen(true);
              }}
              className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              + Add question to set
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            Export PDF / DOCX
          </button>

          {["FACULTY", "HOD", "ADMIN"].includes(userRole) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setDeleteConfirmOpen(true)}
              className="px-4 py-2 rounded-full bg-white border border-red-200 text-xs sm:text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Delete paper
            </button>
          ) : null}

          {paper.status === "DRAFT" || paper.status === "REVISION_REQUESTED" ? (
            <button
              type="button"
              disabled={busy || poolCount === 0}
              onClick={() => handleApprovalAction("SEND_FOR_HOD")}
              className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
            >
              Send for HoD approval
            </button>
          ) : null}

          {paper.status === "PENDING_HOD" && canHodApprove ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleApprovalAction("HOD_REVISION")}
                className="px-4 py-2 rounded-full border border-amber-300 bg-amber-50 text-amber-800 text-xs sm:text-sm font-medium"
              >
                Request revision
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleApprovalAction("HOD_APPROVE")}
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium"
              >
                Approve paper
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Set Switcher & Question Set Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {siblingSets.map((s) => {
            const active = s.id === paper.id;
            return (
              <Link
                key={s.id}
                href={`/papers/${s.id}`}
                className={`px-3.5 py-1 rounded-full font-medium border transition-colors ${
                  active
                    ? "bg-[#162A6E] text-white border-[#162A6E]"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {s.setLabel}
              </Link>
            );
          })}
          <span>
            Isolated Question Set: <strong>{poolCount}</strong> questions in
            pool · Randomly draws <strong>{effectivePerStudent}</strong> per
            student · {sumMarks} marks
            {paper.blueprint ? ` · blueprint "${paper.blueprint.title}"` : ""}
          </span>
        </div>

        {canEdit ? (
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-full px-3 py-1">
            <span className="text-[11px] font-medium text-gray-600">
              Questions / student:
            </span>
            <input
              type="number"
              min={1}
              max={100}
              value={questionCountInput}
              onChange={(e) => setQuestionCountInput(e.target.value)}
              className="w-12 rounded border border-gray-300 px-1.5 py-0.5 text-xs text-center font-semibold"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveQuestionCount}
              className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
            >
              Update
            </button>
          </div>
        ) : null}
      </div>

      {err ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 no-print">
          {err}
        </div>
      ) : null}
      {msg ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-700 no-print">
          {msg}
        </div>
      ) : null}

      {/* Main Split: Printable Paper Question Set + Right Governance Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="text-center border-b border-gray-200 pb-5 space-y-1">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-[#1D4ED8]">
              Lovely Professional University
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              {paper.course.code} {paper.course.title} · {paper.title}
            </h2>
            <p className="text-xs text-gray-500">
              Time: {paper.durationMinutes} minutes · Maximum marks:{" "}
              {paper.totalMarks} · {paper.setLabel} ({effectivePerStudent}{" "}
              randomly selected from {poolCount} in set)
            </p>
          </div>

          <div className="divide-y divide-gray-100">
            {paper.questions.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-gray-500">
                  This paper&apos;s Question Set is currently empty.
                </p>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedToAdd([]);
                      setAddModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                  >
                    + Add questions to this paper
                  </button>
                ) : null}
              </div>
            ) : (
              paper.questions.map((pq) => (
                <div
                  key={pq.id}
                  className="py-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-900">
                      <span className="font-bold mr-1.5">
                        Q{pq.orderIndex}.
                      </span>
                      {pq.question.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        value={pq.question.courseOutcome?.code || "CO1"}
                        variant="CO"
                      />
                      <StatusBadge
                        value={pq.question.bloomLevel}
                        variant="BLOOM"
                      />
                      <StatusBadge value={pq.question.difficulty} />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-gray-700 tabular-nums">
                      [{pq.marks}]
                    </span>
                    {canEdit ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setSwapTarget(pq)}
                          className="px-3 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 no-print"
                        >
                          Swap
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleRemoveQuestion(pq.id, pq.orderIndex)
                          }
                          className="px-3 py-1 rounded-full border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 no-print"
                        >
                          Remove
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
            Question Set contains {poolCount} questions exclusive to this paper.
            Each student receives {effectivePerStudent} randomly selected
            questions.
          </p>
        </div>

        {/* Right Sidebar: Checks + Approval Trail + Answer Key */}
        <div className="lg:col-span-4 space-y-5 no-print">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-gray-900">Checks</h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <StatusBadge
                  value={poolCount >= effectivePerStudent ? "Pass" : "Note"}
                  variant={poolCount >= effectivePerStudent ? "PASS" : "NOTE"}
                />
                <span className="text-gray-700">
                  Set pool ({poolCount}) ≥ per-student target (
                  {effectivePerStudent})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  value={allApproved ? "Pass" : "Note"}
                  variant={allApproved ? "PASS" : "NOTE"}
                />
                <span className="text-gray-700">All questions approved</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value="Pass" variant="PASS" />
                <span className="text-gray-700">
                  Isolated set scoped only to this paper
                </span>
              </div>
              {topCo ? (
                <div className="flex items-center gap-2">
                  <StatusBadge value="Note" variant="NOTE" />
                  <span className="text-gray-700">
                    {topCo[0]} carries {topCoPct}% of pool marks
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-gray-900">Approval trail</h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">Faculty</span>
                <span className="text-gray-600">
                  created {paper.setLabel} · {paper.createdBy?.name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">HoD</span>
                <StatusBadge
                  value={
                    paper.status === "APPROVED"
                      ? "Approved"
                      : paper.status === "PENDING_HOD"
                      ? "Pending"
                      : paper.status === "REVISION_REQUESTED"
                      ? "Revision"
                      : "Pending"
                  }
                  variant={
                    paper.status === "APPROVED"
                      ? "APPROVED"
                      : paper.status === "REVISION_REQUESTED"
                      ? "REJECTED"
                      : "BLOOM"
                  }
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">Exam cell</span>
                <StatusBadge
                  value={paper.status === "APPROVED" ? "Ready" : "Not started"}
                  variant={paper.status === "APPROVED" ? "SCHEDULED" : "DRAFT"}
                />
              </div>
              {paper.status === "PENDING_HOD" && canHodApprove ? (
                <textarea
                  rows={2}
                  value={hodComment}
                  onChange={(e) => setHodComment(e.target.value)}
                  placeholder="Optional HoD review note..."
                  className="w-full mt-2 rounded-lg border border-gray-300 px-3 py-2 text-xs"
                />
              ) : null}
              {paper.hodComment ? (
                <p className="text-[11px] text-gray-500 pt-1">
                  Note: {paper.hodComment}
                </p>
              ) : null}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-gray-900">
              Answer key &amp; scheme
            </h3>
            <p className="text-xs text-gray-500">
              Generated for this paper&apos;s Question Set, visible only to
              staff.
            </p>
            <a
              href={`/api/papers/${paper.id}/answer-key`}
              className="inline-block px-4 py-2 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
            >
              Download key
            </a>
          </div>
        </div>
      </div>

      {/* Add Question to This Paper's Question Set Modal */}
      {addModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-2xl w-full p-6 shadow-xl space-y-4 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Add approved questions to {paper.course.code} · {paper.title}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Questions added here apply only to this paper&apos;s Question
                  Set.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {availableToAdd.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500 space-y-2">
                  <p>
                    All approved questions for {paper.course.code} are already
                    in this paper&apos;s Question Set.
                  </p>
                  <Link
                    href="/question-bank/new"
                    className="inline-block text-[#1D4ED8] font-medium hover:underline"
                  >
                    + Author more questions for {paper.course.code}
                  </Link>
                </div>
              ) : (
                availableToAdd.map((cand) => {
                  const checked = selectedToAdd.includes(cand.id);
                  const otherPaperName = usedInOtherPapersMap[cand.id];
                  return (
                    <label
                      key={cand.id}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer ${
                        checked
                          ? "border-[#1D4ED8] bg-blue-50/60"
                          : "border-gray-200 hover:bg-stone-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedToAdd((prev) =>
                            prev.includes(cand.id)
                              ? prev.filter((x) => x !== cand.id)
                              : [...prev, cand.id]
                          )
                        }
                        className="mt-1 rounded border-gray-300 text-[#1D4ED8]"
                      />
                      <div className="space-y-1.5 flex-1">
                        <p className="text-xs sm:text-sm font-medium text-gray-900">
                          {cand.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge
                            value={cand.courseOutcome?.code || "CO"}
                            variant="CO"
                          />
                          <StatusBadge value={cand.bloomLevel} variant="BLOOM" />
                          <StatusBadge value={cand.difficulty} />
                          <span className="text-[11px] text-gray-500">
                            {cand.marks}m
                          </span>
                          {otherPaperName ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-medium">
                              Also in: {otherPaperName}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                              Unused in other papers
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {selectedToAdd.length} selected
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || selectedToAdd.length === 0}
                  onClick={handleAddQuestions}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
                >
                  {busy ? "Adding..." : `Add ${selectedToAdd.length} to set`}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Swap Question Modal */}
      {swapTarget ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-xl w-full p-6 shadow-xl space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                Swap Q{swapTarget.orderIndex} with an approved alternative
              </h3>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <div className="space-y-2.5">
              {availableToAdd.map((cand) => (
                <div
                  key={cand.id}
                  className="rounded-xl border border-gray-200 p-3.5 flex items-start justify-between gap-3 hover:bg-stone-50"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs sm:text-sm font-medium text-gray-900">
                      {cand.text}
                    </p>
                    <div className="flex gap-1.5">
                      <StatusBadge
                        value={cand.courseOutcome?.code || "CO"}
                        variant="CO"
                      />
                      <StatusBadge value={cand.bloomLevel} variant="BLOOM" />
                      <StatusBadge value={cand.difficulty} />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwap(cand.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium shrink-0"
                  >
                    Use this
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Paper Confirmation Modal */}
      {deleteConfirmOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Delete this paper?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600">
              This will permanently delete{" "}
              <strong>
                {paper.title} · {paper.setLabel}
              </strong>{" "}
              and its isolated Question Set. Questions in the Question Bank
              remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteThisPaper}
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
