"use client";

import { useActionState } from "react";
import { submitContactInquiry } from "@/actions/publicActions";

const initialState = { ok: false, error: null, message: null };

export default function ContactForm() {
  const [state, formAction, isPending] = useActionState(
    submitContactInquiry,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label
          htmlFor="fullName"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
        >
          Full Name
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          required
          placeholder="Your name"
          className="w-full rounded-lg bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      <div>
        <label
          htmlFor="email"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="you@lpu.edu.in"
          className="w-full rounded-lg bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      <div>
        <label
          htmlFor="message"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
        >
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          required
          placeholder="Tell us about your institution"
          className="w-full rounded-lg bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      {state?.error ? (
        <p className="text-xs text-red-300 bg-red-950/50 border border-red-700/60 rounded-lg px-3 py-2">
          {state.error}
        </p>
      ) : null}

      {state?.ok ? (
        <p className="text-xs text-emerald-200 bg-emerald-950/60 border border-emerald-700/60 rounded-lg px-3 py-2">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors disabled:opacity-60"
      >
        {isPending ? "Sending..." : "Send"}
      </button>
    </form>
  );
}
