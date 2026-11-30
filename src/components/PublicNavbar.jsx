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
    <header className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
      <BrandLogo href="/" dark />
      <nav className="hidden md:flex items-center gap-7 text-xs sm:text-sm font-medium">
        {navItems.map((item) => {
          const active = activePath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`transition-colors ${
                active
                  ? "text-white font-semibold underline underline-offset-8 decoration-blue-400"
                  : "text-slate-200 hover:text-white"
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
          className="md:hidden px-3 py-1.5 rounded-lg border border-white/25 text-xs text-white"
        >
          Contact
        </Link>
        <Link
          href="/login"
          className="px-4 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-medium transition-colors"
        >
          Sign in
        </Link>
      </div>
    </header>
  );
}
