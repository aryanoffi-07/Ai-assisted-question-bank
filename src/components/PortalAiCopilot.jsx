"use client";

import { useState } from "react";

const ROLE_PROMPTS = {
  FACULTY: [
    "Where are my CO coverage gaps?",
    "How many questions are awaiting moderation?",
    "Summarize my current papers & blueprints",
  ],
  MODERATOR: [
    "How many questions are pending review?",
    "Check CO coverage across courses",
  ],
  HOD: [
    "How many papers await HoD approval?",
    "Where are our CO coverage gaps?",
  ],
  ADMIN: [
    "Give me a live platform summary",
    "Check CO coverage across courses",
  ],
  STUDENT: [
    "Which CO is my weakest area?",
    "Summarize my assessment progress",
  ],
};

export default function PortalAiCopilot({ user }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [modeLabel, setModeLabel] = useState("Ready");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: `Hi ${user?.name || "there"}! I'm QBank AI. Ask me about CO coverage gaps, blueprints, moderation backlog, or exam results.`,
    },
  ]);

  const prompts = ROLE_PROMPTS[user?.role] || ROLE_PROMPTS.FACULTY;

  async function sendMessage(textToSend) {
    const clean = (textToSend ?? input).trim();
    if (!clean || busy) return;

    const nextHistory = [...messages, { role: "user", content: clean }];
    setMessages(nextHistory);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          history: nextHistory.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.error || "Could not get a reply." },
        ]);
      } else {
        setModeLabel(data.modelUsed || (data.mode === "groq" ? "Groq Live" : "Offline AI"));
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.reply },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Network error contacting QBank AI." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print">
      {/* Floating Spatial Trigger Pill */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-40 spatial-pill px-4 py-2.5 rounded-full spatial-glass-dark hover:brightness-110 text-white text-xs sm:text-sm font-semibold flex items-center gap-2"
      >
        <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]" />
        <span>✦ QBank AI</span>
      </button>

      {/* Floating Spatial Glass Copilot Drawer */}
      {open ? (
        <div className="fixed bottom-16 right-5 z-50 w-[92vw] max-w-sm spatial-glass-strong rounded-3xl shadow-[0_30px_70px_-15px_rgba(15,23,42,0.38)] overflow-hidden flex flex-col max-h-[72vh]">
          <div className="spatial-glass-dark text-white px-4 py-3.5 flex items-center justify-between border-b border-white/15">
            <div>
              <p className="text-sm font-bold flex items-center gap-1.5">
                <span>✦</span> QBank AI Assistant
              </p>
              <p className="text-[10px] text-blue-200/90">
                {user?.role} workspace · {modeLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="spatial-pill text-xs text-blue-100 hover:text-white px-3 py-1 rounded-full bg-white/15 border border-white/20"
            >
              Close
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-slate-50/50 to-blue-50/40">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === "user"
                    ? "bg-[#1D4ED8] text-white ml-8 shadow-[0_10px_24px_-8px_rgba(29,78,216,0.55)]"
                    : "spatial-glass-strong text-gray-800 mr-6"
                }`}
              >
                {m.content}
              </div>
            ))}
            {busy ? (
              <div className="spatial-glass-strong text-gray-500 rounded-2xl px-3.5 py-2 text-xs mr-6 animate-pulse">
                Thinking...
              </div>
            ) : null}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-t border-white/60 bg-white/55 backdrop-blur-md flex flex-wrap gap-1.5">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={busy}
                onClick={() => sendMessage(p)}
                className="px-2.5 py-1 rounded-full bg-blue-50/90 border border-blue-200/70 text-[#1D4ED8] hover:bg-blue-100 text-[11px] font-medium transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-white/60 bg-white/75 backdrop-blur-md flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask QBank AI..."
              className="flex-1 rounded-xl border border-gray-300/80 bg-white/85 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="spatial-pill px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
