export default function PortalLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-stone-200 rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 bg-white border border-gray-200 rounded-xl"
          />
        ))}
      </div>
      <div className="h-64 bg-white border border-gray-200 rounded-xl" />
    </div>
  );
}
