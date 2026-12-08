import Link from "next/link";
import ContactForm from "@/components/ContactForm";

export default function PublicFooter({ showContact = true }) {
  return (
    <footer className="spatial-glass-dark text-white mt-auto border-t border-white/15">
      {showContact ? (
        <div
          id="contact"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10 border-b border-white/10"
        >
          <div className="md:col-span-4 space-y-3">
            <h2 className="text-2xl font-bold">Contact</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Want a walkthrough for your department? Tell us about your courses
              and we will set up a demonstration.
            </p>
            <div className="flex flex-wrap gap-3 pt-2 text-xs text-blue-200">
              <Link href="/about" className="hover:text-white underline">
                About
              </Link>
              <Link href="/features" className="hover:text-white underline">
                Features
              </Link>
              <Link href="/how-it-works" className="hover:text-white underline">
                How it works
              </Link>
              <Link href="/roles" className="hover:text-white underline">
                Roles
              </Link>
            </div>
          </div>
          <div className="md:col-span-4 space-y-4 text-xs sm:text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Email
              </p>
              <p className="text-white mt-1">qbank.support@lpu.edu.in</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Phone
              </p>
              <p className="text-white mt-1">+91 1824 517 000</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Coursework
              </p>
              <p className="text-slate-200 mt-1">
                INT257 · Modern Web Application Development
              </p>
            </div>
          </div>
          <div className="md:col-span-4">
            <ContactForm />
          </div>
        </div>
      ) : null}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-300 gap-2">
        <p>© 2026 Lovely Professional University · QBank Platform.</p>
        <p>Built with Next.js App Router, Tailwind CSS &amp; Prisma ORM.</p>
      </div>
    </footer>
  );
}
