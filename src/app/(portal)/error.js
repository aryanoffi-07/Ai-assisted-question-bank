"use client";

import Link from "next/link";

export default function PortalError({ error, reset }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-lg mx-auto my-12 text-center shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Workspace Error</h2>
      <p className="text-sm text-gray-600 mt-2 mb-5">
        {error?.message || "Failed to load this module."}
      </p>
      <div className="flex justify-center gap-3">
        <button
          onClick={() => reset()}
          className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF]"
        >
          Retry
        </button>
        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-full border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
