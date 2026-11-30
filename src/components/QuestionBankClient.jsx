"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";

const BLOOM_LEVELS = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const STATUSES = [
  { value: "ALL", label: "All statuses" },
  { value: "APPROVED", label: "Approved" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "CHANGES_REQUESTED", label: "Changes requested" },
  { value: "DRAFT", label: "Draft" },
  { value: "REJECTED", label: "Rejected" },
];

export default function QuestionBankClient({
  initialQuestions,
  courses,
  canAuthor,
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState(initialQuestions);
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [outcomeId, setOutcomeId] = useState("");
  const [bloom, setBloom] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Modals
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importStatus, setImportStatus] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBloom, setBulkBloom] = useState("");
  const [bulkDifficulty, setBulkDifficulty] = useState("");
  const [bulkTopic, setBulkTopic] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const selectedCourse = courses.find((c) => c.id === courseId);
  const outcomes = selectedCourse?.outcomes || [];

  const availableTopics = useMemo(() => {
    const set = new Set(
      questions
        .filter((q) => !courseId || q.courseId === courseId)
        .map((q) => q.topicLabel)
        .filter(Boolean)
    );
    return Array.from(set).sort();
  }, [questions, courseId]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (courseId && q.courseId !== courseId) return false;
      if (outcomeId && q.courseOutcomeId !== outcomeId) return false;
      if (bloom && q.bloomLevel !== bloom) return false;
      if (difficulty && q.difficulty !== difficulty) return false;
      if (topic && q.topicLabel !== topic) return false;
      if (status !== "ALL" && q.status !== status) return false;
      if (
        qLower &&
        !q.text.toLowerCase().includes(qLower) &&
        !(q.topicLabel || "").toLowerCase().includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [questions, courseId, outcomeId, bloom, difficulty, topic, status, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function toggleSelect(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    const pageIds = paginated.map((q) => q.id);
    const allSelected =
      pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }

  async function refreshQuestions() {
    const res = await fetch("/api/questions?limit=100");
    if (res.ok) {
      const data = await res.json();
      setQuestions(data.items || []);
    }
  }

  async function handleCsvImport(e) {
    e.preventDefault();
    if (!importFile) {
      setImportStatus("Please select a .csv file first.");
      return;
    }
    setActionBusy(true);
    setImportStatus("");
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      const res = await fetch("/api/questions/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setImportStatus(data.error || "Import failed.");
      } else {
        setImportStatus(
          `Successfully imported ${data.importedCount} questions into Moderation queue.`
        );
        await refreshQuestions();
        router.refresh();
      }
    } catch {
      setImportStatus("Network error during CSV upload.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBulkTag(e) {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/questions/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedIds,
          bloomLevel: bulkBloom || undefined,
          difficulty: bulkDifficulty || undefined,
          topicLabel: bulkTopic || undefined,
        }),
      });
      if (res.ok) {
        await refreshQuestions();
        setSelectedIds([]);
        setBulkOpen(false);
        setBulkBloom("");
        setBulkDifficulty("");
        setBulkTopic("");
        router.refresh();
      }
    } finally {
      setActionBusy(false);
    }
  }

  function downloadSampleCsv() {
    const sample = [
      "courseCode,outcomeCode,bloomLevel,difficulty,topic,type,marks,text,optionsPipe,correctAnswer,explanation",
      'CS201,CO1,Remember,Easy,Trees,MCQ,1,"What is the maximum number of children a binary tree node can have?","1|2|3|4",1,"Every node in a binary tree has at most 2 children."',
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qbank-sample-import.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Question Bank
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {canAuthor ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportStatus("");
                  setImportOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors"
              >
                Import CSV / Excel
              </button>
              <Link
                href="/question-bank/new"
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium transition-colors"
              >
                + New question
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {/* Main Filter + Table Card */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-5">
        {/* 6 Dropdown Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
              Course
            </label>
            <select
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setOutcomeId("");
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
              Outcome
            </label>
            <select
              value={outcomeId}
              onChange={(e) => {
                setOutcomeId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="">All COs</option>
              {outcomes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} · {o.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
              Bloom Level
            </label>
            <select
              value={bloom}
              onChange={(e) => {
                setBloom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="">All levels</option>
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
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="">All</option>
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
            <select
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="">All topics</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input */}
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
            Search
          </label>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search question text"
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        {/* Questions Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="py-2.5 pr-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all on page"
                    checked={
                      paginated.length > 0 &&
                      paginated.every((q) => selectedIds.includes(q.id))
                    }
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 text-[#1D4ED8]"
                  />
                </th>
                <th className="py-2.5 pr-4">Question</th>
                <th className="py-2.5 pr-3">Outcome</th>
                <th className="py-2.5 pr-3">Bloom</th>
                <th className="py-2.5 pr-3">Difficulty</th>
                <th className="py-2.5 pr-3">Topic</th>
                <th className="py-2.5 pr-3">Type</th>
                <th className="py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-gray-500">
                    No questions match your current filters.
                  </td>
                </tr>
              ) : (
                paginated.map((q) => (
                  <tr key={q.id} className="hover:bg-stone-50/70">
                    <td className="py-3.5 pr-3 align-top">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(q.id)}
                        onChange={() => toggleSelect(q.id)}
                        className="rounded border-gray-300 text-[#1D4ED8]"
                      />
                    </td>
                    <td className="py-3.5 pr-4 max-w-md">
                      <Link
                        href={`/question-bank/preview/${q.id}`}
                        className="font-semibold text-gray-900 hover:text-[#1D4ED8] transition-colors line-clamp-2"
                      >
                        {q.text}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-3 whitespace-nowrap">
                      <StatusBadge
                        value={q.courseOutcome?.code || "CO1"}
                        variant="CO"
                      />
                    </td>
                    <td className="py-3.5 pr-3 whitespace-nowrap">
                      <StatusBadge value={q.bloomLevel} variant="BLOOM" />
                    </td>
                    <td className="py-3.5 pr-3 whitespace-nowrap">
                      <StatusBadge value={q.difficulty} />
                    </td>
                    <td className="py-3.5 pr-3 text-gray-600">
                      {q.topicLabel}
                    </td>
                    <td className="py-3.5 pr-3 text-gray-700 font-medium whitespace-nowrap">
                      {q.type === "TRUE_FALSE"
                        ? "T/F"
                        : q.type === "SHORT"
                        ? "Short"
                        : q.type === "LONG"
                        ? "Long"
                        : q.type === "CODE"
                        ? "Code"
                        : q.type === "MATCH"
                        ? "Match"
                        : "MCQ"}
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <StatusBadge value={q.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Bar */}
        <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
          <span>
            {paginated.length} of {filtered.length} shown · {selectedIds.length}{" "}
            selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {canAuthor ? (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setBulkOpen(true)}
                className="px-3.5 py-1.5 rounded-full border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-40"
              >
                Bulk tag
              </button>
            ) : null}
            <a
              href={`/api/questions/export?courseId=${encodeURIComponent(
                courseId
              )}&status=${encodeURIComponent(status)}`}
              className="px-3.5 py-1.5 rounded-full border border-gray-300 text-gray-700 font-medium hover:bg-gray-50"
            >
              Export
            </a>
            {safePage > 1 ? (
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 rounded-full border border-gray-300 text-gray-700 font-medium hover:bg-gray-50"
              >
                Prev page
              </button>
            ) : null}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-full border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-40"
            >
              Next page
            </button>
          </div>
        </div>
      </div>

      <p className="text-xs text-gray-500">
        Only Approved questions can be used when generating a paper.
      </p>

      {/* CSV Import Modal */}
      {importOpen ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                Import questions via CSV
              </h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-gray-600">
              Upload a CSV file containing tagged questions. Imported items
              enter the moderation queue automatically.
            </p>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="text-xs text-[#1D4ED8] hover:underline font-medium"
            >
              Download sample CSV template
            </button>
            <form onSubmit={handleCsvImport} className="space-y-4">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-[#1D4ED8] file:font-medium"
              />
              {importStatus ? (
                <p className="text-xs text-gray-700 bg-stone-50 border border-gray-200 rounded-lg p-2.5">
                  {importStatus}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
                >
                  {actionBusy ? "Importing..." : "Upload CSV"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Bulk Tag Modal */}
      {bulkOpen ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Bulk tag {selectedIds.length} selected questions
            </h3>
            <form onSubmit={handleBulkTag} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Bloom Level (optional)
                </label>
                <select
                  value={bulkBloom}
                  onChange={(e) => setBulkBloom(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                >
                  <option value="">Keep existing</option>
                  {BLOOM_LEVELS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Difficulty (optional)
                </label>
                <select
                  value={bulkDifficulty}
                  onChange={(e) => setBulkDifficulty(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                >
                  <option value="">Keep existing</option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Topic label (optional)
                </label>
                <input
                  type="text"
                  value={bulkTopic}
                  onChange={(e) => setBulkTopic(e.target.value)}
                  placeholder="Leave blank to keep existing"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  {actionBusy ? "Updating..." : "Apply tags"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
