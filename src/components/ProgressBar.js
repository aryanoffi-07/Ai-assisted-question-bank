export default function ProgressBar({
  label,
  valueText,
  percent = 0,
  tone = "blue",
  sublabel,
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const barColor =
    tone === "amber"
      ? "bg-[#A16207]"
      : tone === "green"
      ? "bg-emerald-600"
      : "bg-[#1D4ED8]";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs sm:text-sm">
        <span className="font-semibold text-gray-800 truncate pr-2">
          {label}
        </span>
        <span className="text-gray-500 font-medium tabular-nums shrink-0">
          {valueText}
        </span>
      </div>
      <div className="w-full h-2 bg-[#ECEAE4] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {sublabel ? (
        <p className="text-xs text-gray-500">{sublabel}</p>
      ) : null}
    </div>
  );
}
