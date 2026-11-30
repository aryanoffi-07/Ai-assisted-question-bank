const VARIANT_CLASSES = {
  // Outcome pills
  CO: "bg-blue-50 text-blue-700 border-blue-200/80",
  // Positive / Green
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  SCHEDULED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  LIVE: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  PASS: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  CORRECT: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  GOOD: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  EASY: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  // Warning / Amber
  IN_REVIEW: "bg-amber-50 text-amber-800 border-amber-200/80",
  PENDING_HOD: "bg-amber-50 text-amber-800 border-amber-200/80",
  PAPER_PENDING: "bg-amber-50 text-amber-800 border-amber-200/80",
  CHANGES_REQUESTED: "bg-amber-50 text-amber-800 border-amber-200/80",
  REVISION_REQUESTED: "bg-amber-50 text-amber-800 border-amber-200/80",
  MEDIUM: "bg-amber-50 text-amber-800 border-amber-200/80",
  PARTIAL: "bg-amber-50 text-amber-800 border-amber-200/80",
  TOO_EASY: "bg-amber-50 text-amber-800 border-amber-200/80",
  MODERATOR: "bg-amber-50 text-amber-800 border-amber-200/80",
  // Negative / Red
  HARD: "bg-red-50 text-red-700 border-red-200/80",
  REJECTED: "bg-red-50 text-red-700 border-red-200/80",
  CHECK_KEY: "bg-red-50 text-red-700 border-red-200/80",
  FAILED: "bg-red-50 text-red-700 border-red-200/80",
  FLAG: "bg-red-50 text-red-700 border-red-200/80",
  // Role / Info Blue
  FACULTY: "bg-blue-50 text-blue-700 border-blue-200/80",
  PAPER: "bg-blue-50 text-blue-700 border-blue-200/80",
  ADMIN: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  // Neutral / Cream / Grey
  DRAFT: "bg-stone-100 text-stone-700 border-stone-200",
  INVITED: "bg-stone-100 text-stone-700 border-stone-200",
  HOD: "bg-stone-100 text-stone-800 border-stone-200",
  STUDENT: "bg-stone-100 text-stone-700 border-stone-200",
  BLOOM: "bg-[#F4EFE4] text-[#5C4B2A] border-[#E6DEC8]",
  NOTE: "bg-[#F4EFE4] text-[#5C4B2A] border-[#E6DEC8]",
};

const LABEL_MAP = {
  IN_REVIEW: "In review",
  CHANGES_REQUESTED: "Changes requested",
  PENDING_HOD: "Pending HoD",
  PAPER_PENDING: "Paper pending",
  REVISION_REQUESTED: "Revision requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  LIVE: "Live",
  COMPLETED: "Completed",
  ACTIVE: "Active",
  INVITED: "Invited",
  CHECK_KEY: "Check key",
  TOO_EASY: "Too easy",
};

export default function StatusBadge({ value, variant, className = "" }) {
  const key = (variant || value || "DRAFT")
    .toString()
    .toUpperCase()
    .replace(/\s+/g, "_");
  const styles = VARIANT_CLASSES[key] || VARIANT_CLASSES.BLOOM;
  const label = LABEL_MAP[key] || value;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${styles} ${className}`}
    >
      {label}
    </span>
  );
}
