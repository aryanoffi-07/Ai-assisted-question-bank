import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F7F4EE] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-gray-200 rounded-xl p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] mb-2">
          404 · Not Found
        </p>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Page not found
        </h1>
        <p className="text-sm text-gray-600 mb-6">
          The requested question, paper, or workspace route could not be located.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF]"
          >
            Open Dashboard
          </Link>
          <Link
            href="/"
            className="px-4 py-2 rounded-full border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Public Home
          </Link>
        </div>
      </div>
    </div>
  );
}
