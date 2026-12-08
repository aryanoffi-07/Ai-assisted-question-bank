"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import PortalAiCopilot from "@/components/PortalAiCopilot";
import { canAccessPath, getInitials, ROLE_LABELS } from "@/lib/rbac";
import { getDictionary } from "@/lib/i18n";

export default function PortalShell({ user, initialLocale = "en", children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [locale, setLocale] = useState(initialLocale);
  const t = getDictionary(locale);

  const navGroups = [
    {
      heading: t.workspace,
      items: [
        { href: "/dashboard", label: t.dashboard },
        { href: "/question-bank", label: t.questionBank },
        { href: "/blueprints", label: t.blueprints },
        { href: "/papers", label: t.papers },
        { href: "/moderation", label: t.moderation },
      ],
    },
    {
      heading: t.assessment,
      items: [
        { href: "/assessments", label: t.assessments },
        { href: "/results", label: t.results },
        { href: "/item-analysis", label: t.itemAnalysis },
      ],
    },
    {
      heading: t.administration,
      items: [{ href: "/users-courses", label: t.usersCourses }],
    },
    {
      heading: t.account,
      items: [{ href: "/profile", label: t.profile }],
    },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function toggleLocale() {
    const next = locale === "en" ? "hi" : "en";
    setLocale(next);
    document.cookie = `qbank_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full spatial-glass-dark text-white w-60 lg:w-64 shrink-0 select-none rounded-3xl overflow-hidden">
      <div className="px-5 pt-6 pb-5 border-b border-white/15">
        <BrandLogo href="/dashboard" dark stacked />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) =>
            canAccessPath(user?.role, item.href)
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.heading}>
              <p className="px-3 mb-2 text-[10px] font-semibold tracking-widest uppercase text-blue-200/70">
                {group.heading}
              </p>
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`block px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                          isActive
                            ? "bg-white/20 text-white border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-8px_rgba(0,0,0,0.45)]"
                            : "text-blue-100/80 border border-transparent hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-white/15 bg-white/5 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2 text-blue-100/90 px-1">
          <Link
            href="/profile"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0 flex-1 rounded-xl p-1 -m-1 hover:bg-white/10 transition-colors"
            title="Open My Profile"
          >
            <div className="w-7 h-7 rounded-full overflow-hidden border border-white/25 bg-white/15 flex items-center justify-center shrink-0 text-[10px] font-bold text-white">
              {user?.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={user.avatarUrl}
                  alt={user?.name || "Profile"}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(user?.name, user?.role)
              )}
            </div>
            <span className="truncate font-medium">
              {user?.name} ({ROLE_LABELS[user?.role] || user?.role})
            </span>
          </Link>
          <button
            type="button"
            onClick={toggleLocale}
            title="Switch language (EN / HI)"
            className="spatial-pill px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 hover:bg-white/25 text-[10px] font-bold uppercase text-white shrink-0"
          >
            {locale.toUpperCase()}
          </button>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full text-left px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 hover:bg-white/20 text-blue-100 hover:text-white font-medium transition-all"
        >
          {t.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Floating Spatial Sidebar */}
      <aside className="hidden lg:block sticky top-4 h-[calc(100vh-2rem)] ml-4 my-4 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex p-3 bg-slate-950/45 backdrop-blur-md no-print">
          <div
            className="fixed inset-0"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Spatial Top Bar */}
        <div className="lg:hidden m-3 mb-0 rounded-2xl spatial-glass-dark text-white px-4 py-3 flex items-center justify-between no-print">
          <BrandLogo href="/dashboard" dark />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="spatial-pill px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-medium"
          >
            Menu
          </button>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
      <PortalAiCopilot user={user} />
    </div>
  );
}
