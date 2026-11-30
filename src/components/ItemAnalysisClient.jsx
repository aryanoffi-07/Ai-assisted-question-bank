"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import ProgressBar from "@/components/ProgressBar";
import UserBadge from "@/components/UserBadge";

export default function ItemAnalysisClient({
  assessment,
  allAssessments,
  stats,
  user,
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");

  async function handleFlagAction(questionId, actionType) {
    setBusyId(questionId);
    setNotice("");
    try {
      const res = await fetch("/api/item-analysis/flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, actionType }),
      });
      if (res.ok) {
        setNotice(
          actionType === "Send to review"
            ? "Question sent back to Moderation queue for key verification."
            : "Question flagged for difficulty recalibration."
        );
        router.refresh();
      }
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Item analysis · {assessment?.course?.code || "CS201"}{" "}
            {assessment?.title || "Mid Sem"}
          </h1>
          {allAssessments.length > 1 ? (
            <select
              value={assessment?.id || ""}
              onChange={(e) =>
                router.push(`/item-analysis?assessmentId=${e.target.value}`)
              }
              className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700"
            >
              {allAssessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.course.code} · {a.title}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          {assessment ? (
            <a
              href={`/api/item-analysis/export?assessmentId=${assessment.id}`}
              className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              Export report
            </a>
          ) : null}
          <UserBadge user={user} />
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-700">
          {notice}
        </div>
      ) : null}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {stats.studentCount}
          </p>
          <p className="text-xs text-gray-500 mt-1">Students</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {stats.averageScorePct}%
          </p>
          <p className="text-xs text-gray-500 mt-1">Average score</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {stats.reliability}
          </p>
          <p className="text-xs text-gray-500 mt-1">Reliability (KR-20)</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs">
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
            {stats.flaggedCount}
          </p>
          <p className="text-xs text-gray-500 mt-1">Flagged questions</p>
        </div>
      </div>

      {/* Question Performance Table */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-gray-900">
            Question performance
          </h2>
          <p className="text-xs text-gray-500">
            Difficulty index = share answering correctly · Discrimination = top
            group vs bottom group
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-2.5 pr-4">Question</th>
                <th className="py-2.5 pr-3">Outcome</th>
                <th className="py-2.5 pr-3">Difficulty index</th>
                <th className="py-2.5 pr-3">Discrimination</th>
                <th className="py-2.5 pr-3">Distractors</th>
                <th className="py-2.5 pr-3">Flag</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">
                    No evaluated attempts available for analysis yet.
                  </td>
                </tr>
              ) : (
                stats.items.map((it) => (
                  <tr key={it.questionId} className="hover:bg-stone-50/70">
                    <td className="py-3.5 pr-4 font-semibold text-gray-900">
                      {it.title}
                    </td>
                    <td className="py-3.5 pr-3">
                      <StatusBadge value={it.outcomeCode} variant="CO" />
                    </td>
                    <td className="py-3.5 pr-3 tabular-nums text-gray-700">
                      {it.difficultyIndex.toFixed(2)}
                    </td>
                    <td className="py-3.5 pr-3 tabular-nums text-gray-700">
                      {it.discrimination.toFixed(2)}
                    </td>
                    <td className="py-3.5 pr-3 text-gray-600">
                      {it.distractors}
                    </td>
                    <td className="py-3.5 pr-3">
                      <StatusBadge value={it.flag} />
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      {it.actionLabel !== "—" ? (
                        <button
                          type="button"
                          disabled={busyId === it.questionId}
                          onClick={() =>
                            handleFlagAction(it.questionId, it.actionLabel)
                          }
                          className="px-3.5 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                        >
                          {busyId === it.questionId
                            ? "Updating..."
                            : it.flagged
                            ? `${it.actionLabel} ✓`
                            : it.actionLabel}
                        </button>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2 Charts: CO Attainment & Bloom Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900">
              Course outcome attainment
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Share of students at or above target (60%)
            </p>
          </div>
          <div className="space-y-3.5">
            {stats.coAttainment.map((co) => (
              <ProgressBar
                key={co.code}
                label={co.code}
                valueText={`${co.pct}%`}
                percent={co.pct}
                tone={co.pct < 55 ? "amber" : "blue"}
              />
            ))}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900">
              Performance by Bloom level
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Average score</p>
          </div>
          <div className="space-y-3.5">
            {stats.bloomPerformance.map((b) => (
              <ProgressBar
                key={b.level}
                label={b.level}
                valueText={`${b.pct}%`}
                percent={b.pct}
                tone={b.pct < 55 ? "amber" : "blue"}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
