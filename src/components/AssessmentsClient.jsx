"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import UserBadge from "@/components/UserBadge";

export default function AssessmentsClient({
  assessments,
  courses,
  approvedPapers,
  myAttemptsByAssessment,
  user,
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [paperId, setPaperId] = useState(approvedPapers[0]?.id || "");
  const [scheduledAt, setScheduledAt] = useState("2026-12-20T10:00");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [shufflePerStudent, setShufflePerStudent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const canSchedule = ["FACULTY", "HOD", "ADMIN"].includes(user?.role);

  async function handleSchedule(e) {
    e.preventDefault();
    setErr("");
    if (!title.trim()) {
      setErr("Please enter an assessment title.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          courseId,
          paperId: paperId || null,
          scheduledAt,
          durationMinutes,
          shufflePerStudent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to schedule assessment.");
      } else {
        setModalOpen(false);
        setTitle("");
        router.refresh();
      }
    } catch {
      setErr("Network error scheduling assessment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Assessments
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {user?.role === "STUDENT"
              ? "Launch scheduled online tests or review your submitted attempts."
              : "Schedule online examinations using HoD-approved question papers."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canSchedule ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
            >
              + Schedule assessment
            </button>
          ) : null}
          <UserBadge user={user} />
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-3 px-5">Assessment</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Scheduled</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Paper</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {assessments.map((a) => {
                const attempt = myAttemptsByAssessment[a.id];
                const dateStr = new Date(a.scheduledAt).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                const canStart =
                  a.paperId &&
                  (a.status === "SCHEDULED" || a.status === "LIVE") &&
                  (!attempt || attempt.status === "IN_PROGRESS");

                return (
                  <tr key={a.id} className="hover:bg-stone-50/70">
                    <td className="py-3.5 px-5 font-semibold text-gray-900">
                      {a.title}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {a.course.code} {a.course.title}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                      {dateStr}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 tabular-nums">
                      {a.durationMinutes} min
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {a.paper ? `${a.paper.setLabel} (${a.paper.totalMarks}m)` : "Pending"}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={a.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {attempt && attempt.status !== "IN_PROGRESS" ? (
                        <Link
                          href={`/results/${attempt.id}`}
                          className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
                        >
                          View result
                        </Link>
                      ) : canStart ? (
                        <Link
                          href={`/assessments/${a.id}/attempt`}
                          className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium"
                        >
                          {attempt?.status === "IN_PROGRESS"
                            ? "Resume test"
                            : "Start test"}
                        </Link>
                      ) : a.status === "COMPLETED" ? (
                        <Link
                          href="/item-analysis"
                          className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Analysis
                        </Link>
                      ) : (
                        <span className="text-xs text-gray-400">
                          {a.paperId ? "Not open" : "Awaiting paper"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                Schedule online assessment
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleSchedule} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Assessment title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. End Semester Practical"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Course
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Approved Exam Paper
                </label>
                <select
                  value={paperId}
                  onChange={(e) => setPaperId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="">No paper yet (Paper pending)</option>
                  {approvedPapers
                    .filter((p) => p.courseId === courseId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} · {p.setLabel} ({p.totalMarks} marks)
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Date &amp; time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shufflePerStudent}
                  onChange={(e) => setShufflePerStudent(e.target.checked)}
                />
                Shuffle question order per student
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
                  {busy ? "Scheduling..." : "Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
