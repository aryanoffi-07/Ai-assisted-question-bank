export const UNIQUE_ID_RANGES = {
  ADMIN: { min: 100, max: 999, label: "3-digit (100–999)" },
  MODERATOR: { min: 1000, max: 9999, label: "4-digit (1000–9999)" },
  HOD: { min: 10000, max: 39999, label: "5-digit reserved (10000–39999)" },
  FACULTY: { min: 40000, max: 99999, label: "5-digit (40000–99999)" },
  STUDENT: { min: 100000, max: null, label: "6-digit+ (100000+)" },
};

export function formatLoginEmail(uniqueId) {
  return `${uniqueId}@edu.in`;
}

export function formatFirstPassword(uniqueId) {
  return `${uniqueId}@edu`;
}

export function isValidUniqueIdForRole(role, value) {
  const str = String(value || "").trim();
  if (!/^\d+$/.test(str)) return false;
  const upperRole = String(role || "STUDENT").toUpperCase();
  const range = UNIQUE_ID_RANGES[upperRole];
  if (!range) return str.length >= 3;

  if (upperRole === "STUDENT") {
    return str.length >= 6 && Number(str) >= range.min;
  }

  const num = Number(str);
  const expectedLen = String(range.min).length;
  return str.length === expectedLen && num >= range.min && num <= range.max;
}

export async function generateUniqueUserId(prisma, role = "STUDENT") {
  const upperRole = String(role || "STUDENT").toUpperCase();
  const range = UNIQUE_ID_RANGES[upperRole] || UNIQUE_ID_RANGES.STUDENT;
  const min = range.min;
  const max = range.max || 999999;

  const existingUsers = await prisma.user.findMany({
    where: { uniqueId: { not: null } },
    select: { uniqueId: true },
  });
  const used = new Set(existingUsers.map((u) => u.uniqueId));

  // Sequential search inside the role's exact range guarantees compact, non-colliding IDs
  const start = min + (upperRole === "ADMIN" ? 1 : 1);
  for (let n = start; n <= max; n++) {
    const candidate = String(n);
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  // Fallback for STUDENT (6-digit+ grows past 999999 if ever needed)
  if (upperRole === "STUDENT") {
    let n = 1000000;
    while (used.has(String(n))) n++;
    return String(n);
  }

  throw new Error(`No available Unique ID left in range for role ${upperRole}`);
}
