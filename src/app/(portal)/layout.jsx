import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import PortalShell from "@/components/PortalShell";

export default async function PortalLayout({ children }) {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }

  let user = session;
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        uniqueId: true,
        name: true,
        email: true,
        role: true,
        department: true,
        rollNumber: true,
        avatarUrl: true,
        designation: true,
      },
    });
    if (dbUser) {
      user = dbUser;
    }
  } catch {}

  const cookieStore = await cookies();
  const locale = cookieStore.get("qbank_locale")?.value || "en";

  return (
    <PortalShell user={user} initialLocale={locale}>
      {children}
    </PortalShell>
  );
}
