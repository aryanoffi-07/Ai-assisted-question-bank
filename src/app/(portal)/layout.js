import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import PortalShell from "@/components/PortalShell";

export default async function PortalLayout({ children }) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  const cookieStore = await cookies();
  const locale = cookieStore.get("qbank_locale")?.value || "en";

  return (
    <PortalShell user={user} initialLocale={locale}>
      {children}
    </PortalShell>
  );
}
