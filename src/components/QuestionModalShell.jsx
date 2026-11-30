"use client";

import { useRouter } from "next/navigation";

export default function QuestionModalShell({ children }) {
  const router = useRouter();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={() => router.back()}
    >
      <div
        className="bg-white border border-gray-200 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-3 py-1 rounded-full border border-gray-300 text-xs font-medium text-gray-600 hover:bg-gray-50"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
