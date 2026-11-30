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
        setModeLabel(data.modelUsed || (data.mode === "gemini" ? "Gemini Live" : "Offline AI"));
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
      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-full bg-[#162A6E] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shadow-lg border border-white/15 flex items-center gap-2 transition-colors"
      >
        <span>✦</span>
        <span>QBank AI</span>
      </button>

      {/* Floating Copilot Drawer */}
      {open ? (
        <div className="fixed bottom-16 right-5 z-50 w-[92vw] max-w-sm bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[72vh]">
          <div className="bg-[#162A6E] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold flex items-center gap-1.5">
                <span>✦</span> QBank AI Assistant
              </p>
              <p className="text-[10px] text-blue-200">
                {user?.role} workspace · {modeLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-blue-100 hover:text-white px-2 py-1 rounded bg-white/10"
            >
              Close
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F4EE]/60">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === "user"
                    ? "bg-[#1D4ED8] text-white ml-8"
                    : "bg-white border border-gray-200 text-gray-800 mr-6"
                }`}
              >
                {m.content}
              </div>
            ))}
            {busy ? (
              <div className="bg-white border border-gray-200 text-gray-500 rounded-xl px-3.5 py-2 text-xs mr-6 animate-pulse">
                Thinking...
              </div>
            ) : null}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-t border-gray-100 bg-white flex flex-wrap gap-1.5">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={busy}
                onClick={() => sendMessage(p)}
                className="px-2.5 py-1 rounded-full bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 text-[11px] font-medium transition-colors"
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
            className="p-3 border-t border-gray-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask QBank AI..."
              className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
