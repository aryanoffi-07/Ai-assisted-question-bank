export default function GlobalLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="spatial-glass-strong rounded-2xl px-6 py-5 flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium text-gray-700">
          Loading QBank workspace...
        </span>
      </div>
    </div>
  );
}
