"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import { getInitials } from "@/lib/rbac";

const TABS = [
  { key: "users", label: "Users" },
  { key: "courses", label: "Courses & outcomes" },
  { key: "scales", label: "Bloom & difficulty scales" },
  { key: "audit", label: "Audit log" },
  { key: "ai", label: "✦ AI Model" },
];

const AI_PROVIDERS = [
  { key: "groq", label: "Groq AI (Live)", defaultModel: "qwen/qwen3.8-27b" },
  { key: "offline", label: "Offline AI Engine", defaultModel: "qbank-offline-engine" },
];

export default function UsersCoursesClient({
  users,
  courses,
  bloomLevels,
  difficultyScales,
  auditLogs,
  initialAiConfig,
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("users");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");

  // Modals
  const [userModal, setUserModal] = useState(null); // null | { mode: 'add' | 'edit', data }
  const [outcomeModal, setOutcomeModal] = useState(false);
  const [courseModal, setCourseModal] = useState(false);

  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState("FACULTY");
  const [formDept, setFormDept] = useState("Computer Science");
  const [formStatus, setFormStatus] = useState("ACTIVE");
  const [formRoll, setFormRoll] = useState("");

  const [selectedCourseId, setSelectedCourseId] = useState(
    courses[0]?.id || ""
  );
  const [coCode, setCoCode] = useState("CO5");
  const [coTitle, setCoTitle] = useState("");

  const [newCourseCode, setNewCourseCode] = useState("");
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseSem, setNewCourseSem] = useState("Semester 5");
  const [newCourseCredits, setNewCourseCredits] = useState(4);
  const [newCourseCoCount, setNewCourseCoCount] = useState(4);
  const [newCourseOutcomes, setNewCourseOutcomes] = useState([
    "Foundational concepts",
    "Applied problem solving",
    "Analysis and design",
    "Evaluation and implementation",
  ]);

  function handleCoCountChange(nextCountRaw) {
    const count = Math.max(1, Math.min(10, Number(nextCountRaw) || 1));
    setNewCourseCoCount(count);
    setNewCourseOutcomes((prev) => {
      const next = [];
      for (let i = 0; i < count; i++) {
        next.push(prev[i] !== undefined ? prev[i] : `Course Outcome ${i + 1}`);
      }
      return next;
    });
  }

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Groq AI Model Config State (3 API key slots for automatic failover)
  const [aiProvider, setAiProvider] = useState(
    initialAiConfig?.provider === "offline" ? "offline" : "groq"
  );
  const [aiModel, setAiModel] = useState(
    initialAiConfig?.provider === "groq"
      ? initialAiConfig.model || "qwen/qwen3.8-27b"
      : "qwen/qwen3.8-27b"
  );
  const [groqKeys, setGroqKeys] = useState(["", "", ""]);
  const [keySlots, setKeySlots] = useState(
    initialAiConfig?.keySlots || [
      { hasKey: false, masked: "" },
      { hasKey: false, masked: "" },
      { hasKey: false, masked: "" },
    ]
  );
  const [aiTestResult, setAiTestResult] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);

  async function handleSaveAiConfig(e) {
    e.preventDefault();
    setAiBusy(true);
    setAiTestResult(null);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/ai-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: aiProvider,
          model: aiModel,
          apiKeys: groqKeys,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to save Groq AI configuration.");
      } else {
        setGroqKeys(["", "", ""]);
        if (data.keySlots) setKeySlots(data.keySlots);
        setMsg(`Active AI updated: ${data.provider.toUpperCase()} (${data.model}).`);
        router.refresh();
      }
    } finally {
      setAiBusy(false);
    }
  }

  async function handleTestAiConnection() {
    setAiBusy(true);
    setAiTestResult(null);
    try {
      const res = await fetch("/api/admin/ai-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: aiProvider,
          model: aiModel,
          apiKeys: groqKeys,
        }),
      });
      const data = await res.json();
      setAiTestResult(data);
    } finally {
      setAiBusy(false);
    }
  }

  const departments = useMemo(() => {
    const s = new Set(users.map((u) => u.department).filter(Boolean));
    return Array.from(s).sort();
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (deptFilter !== "ALL" && u.department !== deptFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.uniqueId || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, roleFilter, deptFilter]);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) || courses[0];

  function openAddUser() {
    setFormName("");
    setFormEmail("");
    setFormRole("FACULTY");
    setFormDept("Computer Science");
    setFormStatus("ACTIVE");
    setFormRoll("");
    setErr("");
    setUserModal({ mode: "add" });
  }

  function openEditUser(u) {
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormDept(u.department);
    setFormStatus(u.status);
    setFormRoll(u.rollNumber || "");
    setErr("");
    setUserModal({ mode: "edit", id: u.id });
  }

  async function submitUserModal(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const isEdit = userModal?.mode === "edit";
      const res = await fetch("/api/admin/users", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                id: userModal?.id,
                name: formName,
                role: formRole,
                department: formDept,
                status: formStatus,
                rollNumber: formRoll || null,
              }
            : {
                name: formName,
                role: formRole,
                department: formDept,
                status: formStatus,
                rollNumber: formRoll || null,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to save user.");
      } else {
        setUserModal(null);
        setMsg(
          isEdit
            ? "User updated."
            : `Created ${data.user?.name || "user"} · Login ID: ${data.user?.email || "—"} · Unique ID: ${data.user?.uniqueId || "—"} · First password: ${data.initialPassword || "UNIQUE_ID@edu"}`
        );
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitOutcome(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "OUTCOME",
          courseId: activeCourse?.id,
          code: coCode,
          title: coTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to add outcome.");
      } else {
        setOutcomeModal(false);
        setCoTitle("");
        setMsg("Course outcome added.");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitCourse(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCourseCode,
          title: newCourseTitle,
          semester: newCourseSem,
          credits: newCourseCredits,
          outcomesCount: newCourseCoCount,
          outcomes: newCourseOutcomes.map((title, idx) => ({
            code: `CO${idx + 1}`,
            title,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to create course.");
      } else {
        setCourseModal(false);
        setNewCourseCode("");
        setNewCourseTitle("");
        handleCoCountChange(4);
        setMsg(`Course ${data.course.code} added with ${data.course.outcomes.length} course outcomes.`);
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
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Users &amp; Courses
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCourseModal(true)}
            className="px-4 py-2 rounded-full bg-white border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            + Add course
          </button>
          <button
            type="button"
            onClick={openAddUser}
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
          >
            + Add user
          </button>
        </div>
      </div>

      {/* 4 Pill Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${active
                ? "bg-[#162A6E] text-white border-[#162A6E]"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {msg ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-700">
          {msg}
        </div>
      ) : null}

      {/* Tab 1: Users */}
      {activeTab === "users" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 spatial-glass-strong rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Search users
                </label>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or email"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Role
                </label>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-xs sm:text-sm bg-white"
                >
                  <option value="ALL">All roles</option>
                  <option value="FACULTY">Faculty</option>
                  <option value="MODERATOR">Moderator</option>
                  <option value="HOD">HoD</option>
                  <option value="ADMIN">Admin</option>
                  <option value="STUDENT">Student</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Department
                </label>
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-xs sm:text-sm bg-white"
                >
                  <option value="ALL">All</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-3">Role</th>
                    <th className="py-2.5 pr-3">Department</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredUsers.map((u) => (
                    <tr
                      key={u.id}
                      onClick={() => router.push(`/users-courses/${u.id}`)}
                      className="group cursor-pointer hover:bg-blue-50/50 transition-colors"
                    >
                      <td className="py-3 pr-4">
                        <Link
                          href={`/users-courses/${u.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-3"
                        >
                          <div className="w-9 h-9 rounded-full overflow-hidden bg-[#162A6E] text-white text-xs font-bold flex items-center justify-center shrink-0 border border-white/60 shadow-xs">
                            {u.avatarUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getInitials(u.name, u.role)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 group-hover:text-[#1D4ED8] truncate transition-colors">
                              {u.name}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {u.email}
                              {u.uniqueId ? (
                                <span className="ml-2 font-mono font-semibold text-[#162A6E]">
                                  ID: {u.uniqueId}
                                </span>
                              ) : null}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={u.role} />
                      </td>
                      <td className="py-3 pr-3 text-gray-600">{u.department}</td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={u.status} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditUser(u);
                          }}
                          className="px-3.5 py-1 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Column: CS201 Course Outcomes + Role Permissions */}
          <div className="lg:col-span-4 space-y-5">
            <div className="spatial-glass-strong rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    {activeCourse?.code || "CS201"} · Course outcomes
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Used as a mandatory tag on every question
                  </p>
                </div>
                <select
                  value={activeCourse?.id || ""}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 pt-1">
                {(activeCourse?.outcomes || []).map((co) => (
                  <div key={co.id} className="flex items-center gap-2.5 text-xs">
                    <StatusBadge value={co.code} variant="CO" />
                    <span className="text-gray-700">{co.title}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setErr("");
                    setOutcomeModal(true);
                  }}
                  className="px-3.5 py-1.5 rounded-full border border-gray-300 text-xs font-medium text-gray-800 hover:bg-gray-50"
                >
                  + Add outcome
                </button>
              </div>
            </div>

            <div className="spatial-glass-strong rounded-2xl p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-gray-900">
                Role permissions
              </h2>
              <div className="space-y-1.5 text-xs text-gray-600">
                <p>
                  <strong className="text-gray-900">Faculty</strong> author,
                  blueprint, schedule
                </p>
                <p>
                  <strong className="text-gray-900">Moderator</strong> review
                  and approve
                </p>
                <p>
                  <strong className="text-gray-900">HoD</strong> approve papers,
                  analytics
                </p>
                <p>
                  <strong className="text-gray-900">Admin</strong> users,
                  courses, audit
                </p>
                <p>
                  <strong className="text-gray-900">Student</strong> attempt and
                  results
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Courses & Outcomes */}
      {activeTab === "courses" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((c) => (
            <div
              key={c.id}
              className="spatial-glass-strong rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] text-xs font-bold">
                  {c.code}
                </span>
                <span className="text-xs text-gray-500">
                  {c.semester} · {c.credits} Credits
                </span>
              </div>
              <h3 className="text-base font-bold text-gray-900">{c.title}</h3>
              <div className="space-y-1.5 pt-1">
                {c.outcomes.map((o) => (
                  <div key={o.id} className="flex items-center gap-2 text-xs">
                    <StatusBadge value={o.code} variant="CO" />
                    <span className="text-gray-700">{o.title}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(c.id);
                    setCoCode(`CO${c.outcomes.length + 1}`);
                    setCoTitle("");
                    setErr("");
                    setOutcomeModal(true);
                  }}
                  className="px-3 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  + Add outcome
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Tab 3: Bloom & Difficulty Scales */}
      {activeTab === "scales" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="spatial-glass-strong rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900">
              Bloom&apos;s Taxonomy Cognitive Levels
            </h2>
            <div className="divide-y divide-gray-100 text-xs sm:text-sm">
              {bloomLevels.map((b) => (
                <div
                  key={b.level}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{b.level}</p>
                    <p className="text-xs text-gray-500">{b.description}</p>
                  </div>
                  <StatusBadge value={`Level ${b.weight}`} variant="BLOOM" />
                </div>
              ))}
            </div>
          </div>

          <div className="spatial-glass-strong rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900">
              Difficulty Calibration Bands
            </h2>
            <div className="divide-y divide-gray-100 text-xs sm:text-sm">
              {difficultyScales.map((d) => (
                <div
                  key={d.label}
                  className="py-3 flex items-center justify-between"
                >
                  <StatusBadge value={d.label} />
                  <span className="text-gray-600 tabular-nums">
                    Target Difficulty Index: {d.targetSuccessMin} –{" "}
                    {d.targetSuccessMax}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 4: Audit Log */}
      {activeTab === "audit" ? (
        <div className="spatial-glass-strong rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="py-3 px-5">Actor</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-5 font-semibold text-gray-900">
                      {log.actorName}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={log.actorRole} />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-gray-700">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-gray-600">{log.details}</td>
                    <td className="py-3 px-5 text-right text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Tab 5: Groq AI Model Configuration */}
      {activeTab === "ai" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveAiConfig}
            className="lg:col-span-8 spatial-glass-strong rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Configure Groq AI Model (3-Key Rotation)
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                QBank uses <strong>Groq AI</strong> with automatic multi-key
                failover across up to 3 Groq API keys (and falls back to the
                built-in Offline AI Engine if unreachable).
              </p>
            </div>

            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Mode
              </span>
              <div className="flex flex-wrap gap-2">
                {AI_PROVIDERS.map((p) => {
                  const active = aiProvider === p.key;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setAiProvider(p.key);
                        setAiModel(p.defaultModel);
                        setAiTestResult(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${active
                        ? "bg-[#162A6E] text-white border-[#162A6E]"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                        }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {aiProvider === "groq" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Groq Model name
                  </label>
                  <input
                    type="text"
                    required
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder="e.g. qwen/qwen3.8-27b"
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm"
                  />
                  {Array.isArray(initialAiConfig?.presets) ? (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {initialAiConfig.presets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAiModel(preset)}
                          className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 text-[11px] font-medium"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {[0, 1, 2].map((idx) => {
                    const slot = keySlots[idx] || { hasKey: false, masked: "" };
                    return (
                      <div key={idx}>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                          Groq API Key {idx + 1}{" "}
                          {idx === 0 ? "(Primary)" : `(Failover #${idx})`}{" "}
                          {slot.hasKey ? (
                            <span className="text-emerald-700 font-normal">
                              · Saved: {slot.masked}
                            </span>
                          ) : null}
                        </label>
                        <input
                          type="password"
                          value={groqKeys[idx]}
                          onChange={(e) => {
                            const next = [...groqKeys];
                            next[idx] = e.target.value;
                            setGroqKeys(next);
                          }}
                          placeholder={
                            slot.hasKey
                              ? "Leave blank to keep saved key, or paste new gsk_... key"
                              : `Paste Groq API key #${idx + 1} (gsk_...)`
                          }
                          className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl spatial-subcard p-4 text-xs text-gray-700">
                Built-in <strong>Offline AI Engine</strong> runs locally with
                zero API keys or internet access—ideal for offline viva demos.
              </div>
            )}

            {aiTestResult ? (
              <div
                className={`rounded-xl border px-4 py-3 text-xs ${aiTestResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
                  }`}
              >
                {aiTestResult.ok ? (
                  <>
                    <strong>Connected ({aiTestResult.modelUsed})</strong> in{" "}
                    {aiTestResult.latencyMs}ms: &ldquo;{aiTestResult.reply}
                    &rdquo;
                  </>
                ) : (
                  aiTestResult.error
                )}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleTestAiConnection}
                className="px-4 py-2 rounded-full border border-gray-300 text-xs sm:text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
              >
                {aiBusy ? "Testing..." : "Test Groq keys"}
              </button>
              <button
                type="submit"
                disabled={aiBusy}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
              >
                {aiBusy ? "Saving..." : "Save Groq config"}
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 spatial-glass-strong rounded-2xl p-5 space-y-3 text-xs text-gray-600">
            <h3 className="text-sm font-bold text-gray-900">
              Groq AI 3-Key Failover
            </h3>
            <p>
              <strong className="text-gray-900">Automatic Rotation:</strong>{" "}
              QBank tries Key 1 first. If Key 1 hits a rate limit (429) or
              fails, it automatically switches to Key 2 and then Key 3.
            </p>
            <p>
              <strong className="text-gray-900">Recommended Models:</strong>{" "}
              <code className="text-[11px]">qwen/qwen3.8-27b</code> for fast,
              accurate chat &amp; JSON generation, or{" "}
              <code className="text-[11px]">openai/gpt-oss-120b</code> /{" "}
              <code className="text-[11px]">openai/gpt-oss-20b</code>.
            </p>
            <p>
              <strong className="text-gray-900">Offline Safety:</strong> If
              internet is unavailable during classroom viva, QBank seamlessly
              uses the built-in Offline AI Engine.
            </p>
          </div>
        </div>
      ) : null}

      {/* Add/Edit User Modal */}
      {userModal ? (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="spatial-glass-strong rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              {userModal.mode === "edit" ? "Edit user" : "Add institutional user"}
            </h3>
            <form onSubmit={submitUserModal} className="space-y-3">
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="FACULTY">Faculty</option>
                  <option value="MODERATOR">Moderator</option>
                  <option value="HOD">HoD</option>
                  <option value="ADMIN">Admin</option>
                  <option value="STUDENT">Student</option>
                </select>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INVITED">Invited</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={formDept}
                onChange={(e) => setFormDept(e.target.value)}
                placeholder="Department"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              {formRole === "STUDENT" ? (
                <input
                  type="text"
                  value={formRoll}
                  onChange={(e) => setFormRoll(e.target.value)}
                  placeholder="Roll number (optional)"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              ) : null}
              {userModal.mode === "add" ? (
                <p className="text-[11px] text-gray-500 bg-blue-50/70 border border-blue-200/70 rounded-xl px-3 py-2 leading-relaxed">
                  Auto-generates Unique ID (Admin: 3-digit, Moderator: 4-digit,
                  HoD: 5-digit 10000–39999, Faculty: 5-digit 40000–99999,
                  Student: 6-digit+), Login ID{" "}
                  <code className="font-semibold">UNIQUE_ID@edu.in</code>, and
                  first password{" "}
                  <code className="font-semibold">UNIQUE_ID@edu</code>.
                </p>
              ) : null}
              {err ? (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {err}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModal(null)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  {busy ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add Outcome Modal */}
      {outcomeModal ? (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="spatial-glass-strong rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Add outcome to {activeCourse?.code}
            </h3>
            <form onSubmit={submitOutcome} className="space-y-3">
              <input
                type="text"
                required
                value={coCode}
                onChange={(e) => setCoCode(e.target.value)}
                placeholder="CO5"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={coTitle}
                onChange={(e) => setCoTitle(e.target.value)}
                placeholder="Outcome title"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              {userModal.mode === "add" ? (
                <p className="text-[11px] text-gray-500 bg-blue-50/70 border border-blue-200/70 rounded-xl px-3 py-2 leading-relaxed">
                  Auto-assigns a role-based Unique ID (Admin: 3-digit, Moderator:
                  4-digit, HoD: 5-digit 10000–39999, Faculty: 5-digit
                  40000–99999, Student: 6-digit+) and sets the first password to{" "}
                  <code className="font-semibold">UNIQUE_ID@edu</code>.
                </p>
              ) : null}
              {err ? (
                <p className="text-xs text-red-700">{err}</p>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOutcomeModal(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  Add outcome
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add Course Modal */}
      {courseModal ? (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="spatial-glass-strong rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Create new course
            </h3>
            <form onSubmit={submitCourse} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Course code
                  </label>
                  <input
                    type="text"
                    required
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    placeholder="e.g. INT257"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Course title
                  </label>
                  <input
                    type="text"
                    required
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    placeholder="e.g. Modern Web Development"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    value={newCourseSem}
                    onChange={(e) => setNewCourseSem(e.target.value)}
                    placeholder="Semester 5"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    Credits
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newCourseCredits}
                    onChange={(e) =>
                      setNewCourseCredits(Number(e.target.value) || 4)
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                    No. of COs
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newCourseCoCount}
                    onChange={(e) => handleCoCountChange(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  Course Outcomes (CO1 – CO{newCourseCoCount})
                </span>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {newCourseOutcomes.map((coTitleVal, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold shrink-0">
                        CO{idx + 1}
                      </span>
                      <input
                        type="text"
                        required
                        value={coTitleVal}
                        onChange={(e) => {
                          const next = [...newCourseOutcomes];
                          next[idx] = e.target.value;
                          setNewCourseOutcomes(next);
                        }}
                        placeholder={`Title for CO${idx + 1}`}
                        className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-xs sm:text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {err ? <p className="text-xs text-red-700">{err}</p> : null}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCourseModal(false)}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
                >
                  {busy ? "Creating..." : "Create course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
