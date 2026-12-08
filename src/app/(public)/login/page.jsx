import { Suspense } from "react";
import BrandLogo from "@/components/BrandLogo";
import LoginForm from "@/components/LoginForm";

export const metadata = {
  title: "Sign in",
  description: "Sign in to LPU QBank with your institutional role account.",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left Institutional Spatial Dark Panel */}
      <div className="lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#162A6E] to-[#0A1438] text-white p-8 sm:p-12 flex flex-col justify-between min-h-[340px] lg:min-h-screen">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none"
        />
        <div className="relative z-10">
          <BrandLogo href="/" dark />
        </div>

        <div className="relative z-10 my-10 max-w-md">
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
            Assessment built on a governed question bank
          </h2>
          <p className="mt-4 text-sm sm:text-base text-slate-200/90 leading-relaxed">
            Author, moderate, generate and deliver, with every question tagged
            by outcome, Bloom level, difficulty and topic.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 border border-white/20 rounded-2xl overflow-hidden bg-white/10 backdrop-blur-xl divide-x divide-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
          <div className="p-4">
            <p className="text-xs sm:text-sm font-semibold text-white">
              Governed bank
            </p>
            <p className="text-[11px] text-slate-300 mt-1">
              Tagged and moderated
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs sm:text-sm font-semibold text-white">
              Blueprint papers
            </p>
            <p className="text-[11px] text-slate-300 mt-1">
              Balanced by design
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs sm:text-sm font-semibold text-white">
              Online tests
            </p>
            <p className="text-[11px] text-slate-300 mt-1">Auto-evaluated</p>
          </div>
        </div>
      </div>

      {/* Right Sign In Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <Suspense
          fallback={
            <div className="w-full max-w-md h-96 bg-white rounded-2xl border border-gray-200 animate-pulse" />
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
