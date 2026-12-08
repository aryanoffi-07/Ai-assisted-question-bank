import Image from "next/image";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import ContactForm from "@/components/ContactForm";

export const metadata = {
  title: "Contact & Request Demo",
  description:
    "Request a departmental walkthrough of LPU QBank or reach the INT257 project team.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen text-[#0F172A] flex flex-col">
      <div className="bg-gradient-to-br from-[#111C3D] via-[#162A6E] to-[#0A1438] text-white">
        <PublicNavbar activePath="/contact" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            Institutional Support
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            Contact &amp; Demo Request
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Want a walkthrough for your department? Tell us about your courses
            and outcome framework, and we will set up a tailored demonstration.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="relative rounded-3xl overflow-hidden spatial-glass p-2 aspect-[16/10]">
            <div className="relative w-full h-full rounded-2xl overflow-hidden">
              <Image
                src="/images/role-admin.jpg"
                alt="Examination Cell Control Office"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </div>
          <div className="spatial-glass-strong rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">
              Examination Cell &amp; Academic Office
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Email
                </p>
                <p className="text-gray-900 font-medium mt-1">
                  qbank.support@lpu.edu.in
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Phone
                </p>
                <p className="text-gray-900 font-medium mt-1">
                  +91 1824 517 000
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Institution
                </p>
                <p className="text-gray-700 mt-1">
                  School of Computer Science &amp; Engineering, Lovely
                  Professional University, Phagwara, Punjab
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 spatial-glass-dark text-white rounded-3xl p-6 sm:p-8">
          <h2 className="text-xl font-bold mb-2">Send us a message</h2>
          <p className="text-xs sm:text-sm text-slate-300 mb-6">
            Submitted inquiries are persisted directly to SQLite via a Next.js
            Server Action.
          </p>
          <ContactForm />
        </div>
      </main>

      <PublicFooter showContact={false} />
    </div>
  );
}
