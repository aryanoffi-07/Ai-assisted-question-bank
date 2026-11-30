import { getInitials, ROLE_LABELS } from "@/lib/rbac";

export default function UserBadge({ user }) {
  if (!user) return null;
  const initials = getInitials(user.name, user.role);
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  const subLabel =
    user.role === "STUDENT" && user.rollNumber
      ? user.rollNumber
      : user.department === "Computer Science"
      ? "CS Dept"
      : user.department;

  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-full bg-[#162A6E] text-white text-xs font-bold flex items-center justify-center shrink-0">
        {initials}
      </div>
      <span className="hidden sm:inline text-xs font-medium text-gray-600">
        {roleLabel} · {subLabel}
      </span>
    </div>
  );
}
