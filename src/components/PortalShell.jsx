"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import PortalAiCopilot from "@/components/PortalAiCopilot";
import { canAccessPath, ROLE_LABELS } from "@/lib/rbac";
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
    <div className="flex flex-col h-full bg-[#162A6E] text-white w-60 shrink-0 select-none">
      <div className="px-5 pt-6 pb-5 border-b border-white/10">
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
              <p className="px-3 mb-2 text-[10px] font-semibold tracking-widest uppercase text-blue-200/60">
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
                        className={`block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-white/15 text-white shadow-xs"
                            : "text-blue-100/80 hover:bg-white/10 hover:text-white"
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

      <div className="p-4 border-t border-white/10 space-y-2.5 text-xs">
        <div className="flex items-center justify-between text-blue-100/80 px-1">
          <span className="truncate font-medium">
            {user?.name} ({ROLE_LABELS[user?.role] || user?.role})
          </span>
          <button
            type="button"
            onClick={toggleLocale}
            title="Switch language (EN / HI)"
            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold uppercase text-white"
          >
            {locale.toUpperCase()}
          </button>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-blue-100 hover:text-white font-medium transition-colors"
        >
          {t.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F4EE]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <div className="lg:hidden bg-[#162A6E] text-white px-4 py-3 flex items-center justify-between no-print">
          <BrandLogo href="/dashboard" dark />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium"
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
