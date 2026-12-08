import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getUserProfileWithStats } from "@/lib/profileStats";
import ProfileClient from "@/components/ProfileClient";

export const metadata = {
  title: "My Profile",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }

  const result = await getUserProfileWithStats(session.id);
  if (!result) {
    redirect("/login");
  }

  return <ProfileClient initialUser={result.user} stats={result.stats} />;
}
