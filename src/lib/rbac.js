export const ROLES = {
  ADMIN: "ADMIN",
  FACULTY: "FACULTY",
  MODERATOR: "MODERATOR",
  HOD: "HOD",
  STUDENT: "STUDENT",
};

export const ROLE_LABELS = {
  ADMIN: "Admin",
  FACULTY: "Faculty",
  MODERATOR: "Moderator",
  HOD: "HoD",
  STUDENT: "Student",
};

export const ROLE_NAV_ACCESS = {
  ADMIN: [
    "/dashboard",
    "/question-bank",
    "/blueprints",
    "/papers",
    "/moderation",
    "/assessments",
    "/results",
    "/item-analysis",
    "/users-courses",
  ],
  FACULTY: [
    "/dashboard",
    "/question-bank",
    "/blueprints",
    "/papers",
    "/moderation",
    "/assessments",
    "/results",
    "/item-analysis",
  ],
  MODERATOR: [
    "/dashboard",
    "/question-bank",
    "/papers",
    "/moderation",
    "/item-analysis",
  ],
  HOD: [
    "/dashboard",
    "/question-bank",
    "/blueprints",
    "/papers",
    "/moderation",
    "/assessments",
    "/results",
    "/item-analysis",
  ],
  STUDENT: ["/dashboard", "/assessments", "/results"],
};

export function canAccessPath(role, pathname) {
  if (!role) return false;
  const allowed = ROLE_NAV_ACCESS[role] || [];
  return allowed.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getInitials(name, role) {
  if (role === "FACULTY") return "FA";
  if (role === "MODERATOR") return "MO";
  if (role === "HOD") return "HD";
  if (role === "ADMIN") return "AD";
  if (role === "STUDENT") return "ST";
  return (name || "QB").slice(0, 2).toUpperCase();
}
