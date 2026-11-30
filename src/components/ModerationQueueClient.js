"use client";

import { useState, useOptimistic, startTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import StatusBadge from "@/components/StatusBadge";
import UserBadge from "@/components/UserBadge";

// INT257 Unit V: Code splitting & lazy loading via next/dynamic
const VersionCompareModal = dynamic(
  () => import("@/components/VersionCompareModal"),
  { ssr: false }
);

export default function ModerationQueueClient({
  initialQuestions,
  user,
  canModerate,
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState(initialQuestions);
  const [selectedId, setSelectedId] = useState(initialQuestions[0]?.id || "");
  const [comment, setComment] = useState(
    "Difficulty looks Medium. Please add a test case for an empty graph."
  );
  const [tagChecks, setTagChecks] = useState({
    co: true,
    bloom: true,
    difficulty: false,
    topic: true,
  });
  const [compareOpen, setCompareOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);

  async function handleAiDraftReview() {
    if (!selected) return;
    setAiDrafting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "MODERATION_DRAFT",
          questionId: selected.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "AI review draft failed.");
      } else if (data.review) {
        setComment(data.review.comment || "");
        if (data.review.tagChecks) {
          setTagChecks(data.review.tagChecks);
        }
        setFeedbackMsg(
          `AI drafted review (${data.mode === "gemini" ? "Gemini Live" : "Smart Offline AI"}) — suggested verdict: ${data.review.verdictSuggestion}.`
        );
      }
    } catch {
      setErrorMsg("Network error calling AI review assistant.");
    } finally {
      setAiDrafting(false);
    }
  }

  // INT257 Unit III: Optimistic UI updates
  const [optimisticQuestions, applyOptimistic] = useOptimistic(
    questions,
    (state, update) =>
      state.map((q) =>
        q.id === update.id ? { ...q, status: update.status } : q
      )
  );

  const selected =
    optimisticQuestions.find((q) => q.id === selectedId) ||
    optimisticQuestions[0] ||
    null;

  const pendingCount = optimisticQuestions.filter(
    (q) => q.status === "IN_REVIEW"
  ).length;
  const changesCount = optimisticQuestions.filter(
    (q) => q.status === "CHANGES_REQUESTED"
  ).length;
  const approvedCount = optimisticQuestions.filter(
    (q) => q.status === "APPROVED"
  ).length;

  let codeConfig = {};
  let options = [];
  if (selected) {
    try {
      codeConfig = JSON.parse(selected.codeConfigJson || "{}");
      options = JSON.parse(selected.optionsJson || "[]");
    } catch {}
  }

  async function handleDecision(action) {
    if (!selected || !canModerate) return;
    setErrorMsg("");
    setFeedbackMsg("");

    if ((action === "REQUEST_CHANGES" || action === "REJECT") && !comment.trim()) {
      setErrorMsg("Please enter a comment to the author before requesting changes or rejecting.");
      return;
    }

    const nextStatus =
      action === "APPROVE"
        ? "APPROVED"
        : action === "REQUEST_CHANGES"
        ? "CHANGES_REQUESTED"
        : "REJECTED";

    setBusy(true);
    startTransition(() => {
      applyOptimistic({ id: selected.id, status: nextStatus });
    });

    try {
      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: selected.id,
          action,
          comment: comment.trim(),
          tagChecks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to submit review.");
      } else {
        setQuestions((prev) =>
          prev.map((q) =>
            q.id === selected.id ? { ...q, status: nextStatus } : q
          )
        );
        setFeedbackMsg(
          `Decision "${nextStatus.replace("_", " ")}" saved for question.`
        );
        router.refresh();
      }
    } catch {
      setErrorMsg("Network error submitting moderation decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Moderation queue
        </h1>
        <UserBadge user={user} />
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {pendingCount}
          </p>
          <p className="text-xs text-gray-500 mt-1">Pending review</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {changesCount}
          </p>
          <p className="text-xs text-gray-500 mt-1">Changes requested</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {approvedCount}
          </p>
          <p className="text-xs text-gray-500 mt-1">Approved this cycle</p>
        </div>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Queue List */}
        <div className="lg:col-span-4 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3.5 border-b border-gray-200">
            <h2 className="text-sm font-bold text-gray-900">Assigned to me</h2>
          </div>
          <div className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto">
            {optimisticQuestions.map((q) => {
              const active = selected?.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(q.id);
                    setErrorMsg("");
                    setFeedbackMsg("");
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    active ? "bg-[#EFF6FF]" : "hover:bg-stone-50"
                  }`}
                >
                  <p className="text-xs sm:text-sm font-semibold text-gray-900 line-clamp-1">
                    {q.text}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {q.type} · v{q.version} · {q.author?.name || "Faculty"}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <StatusBadge
                      value={q.courseOutcome?.code || "CO1"}
                      variant="CO"
                    />
                    <StatusBadge value={q.difficulty} />
                    <StatusBadge value={q.status} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Review Detail Panel */}
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-6 space-y-5 shadow-2xs">
          {!selected ? (
            <p className="text-sm text-gray-500">
              Select a question from the queue to inspect and moderate.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Review · {selected.topicLabel} ({selected.course?.code})
                </h2>
                <StatusBadge
                  value={`${selected.status.replace("_", " ")} · v${
                    selected.version
                  }`}
                  variant={selected.status}
                />
              </div>

              <p className="text-sm text-gray-800 leading-relaxed">
                {selected.text}
              </p>

              {selected.type === "CODE" ? (
                <pre className="rounded-xl bg-[#0F172A] text-slate-100 p-4 text-xs font-mono overflow-x-auto">
                  {codeConfig.starterCode || selected.correctAnswer}
                </pre>
              ) : null}

              {selected.type === "MCQ" && options.length > 0 ? (
                <ul className="space-y-1.5 text-xs sm:text-sm">
                  {options.map((opt, idx) => (
                    <li
                      key={idx}
                      className={`px-3 py-2 rounded-lg border ${
                        String(idx) === String(selected.correctAnswer)
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900 font-medium"
                          : "bg-stone-50 border-gray-200 text-gray-700"
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* Tag Check + History */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                    Tag check
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "co", label: selected.courseOutcome?.code || "CO" },
                      { key: "bloom", label: selected.bloomLevel },
                      { key: "difficulty", label: selected.difficulty },
                      { key: "topic", label: selected.topicLabel },
                    ].map((tag) => {
                      const ok = tagChecks[tag.key];
                      return (
                        <button
                          key={tag.key}
                          type="button"
                          onClick={() =>
                            setTagChecks((prev) => ({
                              ...prev,
                              [tag.key]: !prev[tag.key],
                            }))
                          }
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            ok
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {tag.label} {ok ? "✓" : "?"}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    History
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {selected.versions?.length
                      ? selected.versions
                          .map((v) => v.changeSummary || `v${v.version}`)
                          .reverse()
                          .join(" · ")
                      : `v${selected.version} created by ${
                          selected.author?.name || "Faculty"
                        }`}
                  </p>
                </div>
              </div>

              {/* Comment to author */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                    Comment to author
                  </label>
                  {canModerate ? (
                    <button
                      type="button"
                      disabled={aiDrafting}
                      onClick={handleAiDraftReview}
                      className="px-2.5 py-1 rounded-full bg-[#162A6E] hover:bg-[#1D4ED8] text-white text-[11px] font-medium disabled:opacity-50"
                    >
                      {aiDrafting ? "Auditing..." : "✦ Draft AI review"}
                    </button>
                  ) : null}
                </div>
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Provide constructive feedback or tag corrections..."
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {errorMsg ? (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              ) : null}
              {feedbackMsg ? (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {feedbackMsg}
                </p>
              ) : null}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy || !canModerate}
                    onClick={() => handleDecision("APPROVE")}
                    className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canModerate}
                    onClick={() => handleDecision("REQUEST_CHANGES")}
                    className="px-4 py-2 rounded-lg bg-[#A16207] hover:bg-[#854D0E] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
                  >
                    Request changes
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canModerate}
                    onClick={() => handleDecision("REJECT")}
                    className="px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="px-4 py-2 rounded-full border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Compare versions
                </button>
              </div>
              {!canModerate ? (
                <p className="text-[11px] text-gray-500">
                  Read-only view: sign in as Moderator or HoD to approve or
                  request changes.
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Lazy-loaded Compare Versions Modal */}
      {compareOpen && selected ? (
        <VersionCompareModal
          selected={selected}
          onClose={() => setCompareOpen(false)}
        />
      ) : null}
    </div>
  );
}
