import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

export default function PublicNavbar({ activePath = "/" }) {
  const navItems = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/features", label: "Features" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/roles", label: "Roles" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <header className="rounded-full bg-white/10 backdrop-blur-2xl border border-white/20 px-4 sm:px-6 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_18px_40px_-14px_rgba(0,0,0,0.35)] flex items-center justify-between gap-4">
        <BrandLogo href="/" dark />
        <nav className="hidden md:flex items-center gap-2 text-xs sm:text-sm font-medium">
          {navItems.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full transition-all ${
                  active
                    ? "bg-white/20 text-white font-semibold border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                    : "text-slate-200 hover:text-white hover:bg-white/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2.5">
          <Link
            href="/contact"
            className="md:hidden px-3 py-1.5 rounded-full bg-white/10 border border-white/25 text-xs text-white"
          >
            Contact
          </Link>
          <Link
            href="/login"
            className="spatial-pill px-4 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] border border-blue-300/35 text-white text-xs sm:text-sm font-medium"
          >
            Sign in
          </Link>
        </div>
      </header>
    </div>
  );
}
