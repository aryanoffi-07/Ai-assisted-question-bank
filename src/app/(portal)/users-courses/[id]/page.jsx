import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getUserProfileWithStats } from "@/lib/profileStats";
import ProfileClient from "@/components/ProfileClient";

export const metadata = {
  title: "User Profile",
};

export const dynamic = "force-dynamic";

export default async function AdminUserProfilePage({ params }) {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/dashboard?denied=1");
  }

  const { id } = await params;
  const result = await getUserProfileWithStats(id);
  if (!result) {
    notFound();
  }

  return (
    <ProfileClient
      initialUser={result.user}
      stats={result.stats}
      readOnly
      backHref="/users-courses"
    />
  );
}
