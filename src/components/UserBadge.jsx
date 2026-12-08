import Link from "next/link";
import { getInitials, ROLE_LABELS } from "@/lib/rbac";

export default function UserBadge({ user, href = null }) {
  if (!user) return null;
  const initials = getInitials(user.name, user.role);
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  const subLabel =
    user.role === "STUDENT" && user.rollNumber
      ? user.rollNumber
      : user.department === "Computer Science"
      ? "CS Dept"
      : user.department;

  const content = (
    <div className="inline-flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-full overflow-hidden bg-[#162A6E] text-white text-xs font-bold flex items-center justify-center shrink-0 border border-white/40 shadow-xs">
        {user.avatarUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={user.avatarUrl}
            alt={user.name || "User avatar"}
            className="w-full h-full object-cover"
          />
        ) : (
          initials
        )}
      </div>
      <span className="hidden sm:inline text-xs font-medium text-gray-600">
        {roleLabel} · {subLabel}
      </span>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="inline-flex items-center rounded-full px-2 py-1 hover:bg-white/60 transition-colors"
        title="View & edit profile"
      >
        {content}
      </Link>
    );
  }

  return content;
}
