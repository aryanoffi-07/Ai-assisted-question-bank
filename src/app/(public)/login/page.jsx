import { Suspense } from "react";
import BrandLogo from "@/components/BrandLogo";
import LoginForm from "@/components/LoginForm";

export const metadata = {
  title: "Sign in",
  description: "Sign in to LPU QBank with your institutional role account.",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F7F4EE]">
      {/* Left Institutional Dark Panel */}
      <div className="lg:col-span-6 bg-gradient-to-br from-[#1C2742] via-[#172859] to-[#0E1E52] text-white p-8 sm:p-12 flex flex-col justify-between min-h-[340px] lg:min-h-screen">
        <div>
          <BrandLogo href="/" dark />
        </div>

        <div className="my-10 max-w-md">
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
            Assessment built on a governed question bank
          </h2>
          <p className="mt-4 text-sm sm:text-base text-slate-200/90 leading-relaxed">
            Author, moderate, generate and deliver, with every question tagged
            by outcome, Bloom level, difficulty and topic.
          </p>
        </div>

        <div className="grid grid-cols-3 border border-white/15 rounded-lg overflow-hidden bg-white/5 divide-x divide-white/15">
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
