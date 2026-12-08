"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const ROLES = [
  { key: "FACULTY", label: "Faculty", demoEmail: "40001@edu.in", demoPass: "40001@edu" },
  { key: "MODERATOR", label: "Moderator", demoEmail: "1001@edu.in", demoPass: "1001@edu" },
  { key: "HOD", label: "HoD", demoEmail: "10001@edu.in", demoPass: "10001@edu" },
  { key: "ADMIN", label: "Admin", demoEmail: "101@edu.in", demoPass: "101@edu" },
  { key: "STUDENT", label: "Student", demoEmail: "100001@edu.in", demoPass: "100001@edu" },
];

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = ROLES.some((r) => r.key === searchParams.get("role"))
    ? searchParams.get("role")
    : "FACULTY";

  const initialRoleObj =
    ROLES.find((r) => r.key === initialRole) || ROLES[0];

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState(initialRoleObj.demoEmail);
  const [password, setPassword] = useState(initialRoleObj.demoPass);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const activeRoleObj = ROLES.find((r) => r.key === selectedRole) || ROLES[0];

  function handleRoleSelect(roleObj) {
    setSelectedRole(roleObj.key);
    setEmail(roleObj.demoEmail);
    setPassword(roleObj.demoPass);
    setError("");
    setInfo("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!email.trim() || !password) {
      setError("Please provide both institutional login ID and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role: selectedRole,
          rememberMe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }

      const nextPath = searchParams.get("next") || "/dashboard";
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md spatial-glass-strong rounded-3xl p-7 sm:p-8">
      <h1 className="text-2xl font-bold text-gray-900">Sign in</h1>
      <p className="text-xs sm:text-sm text-gray-500 mt-1">
        Choose your role and use your institutional account.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {/* Role Pills */}
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
            Role
          </span>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((role) => {
              const active = selectedRole === role.key;
              return (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => handleRoleSelect(role)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-[#162A6E] text-white border-[#162A6E]"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Login ID */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5"
          >
            Login ID (UNIQUE_ID@edu.in)
          </label>
          <input
            id="login-email"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. 40001@edu.in"
            required
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-transparent"
          />
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="login-password"
            className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-transparent"
          />
        </div>

        {/* Remember me + Forgot password */}
        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-gray-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            Remember me
          </label>
          <button
            type="button"
            onClick={() =>
              setInfo(
                `First-time password format is UNIQUE_ID@edu (e.g. ${activeRoleObj.demoPass}). You can change your password anytime from My Profile.`
              )
            }
            className="text-[#1D4ED8] hover:underline font-medium"
          >
            Forgot password?
          </button>
        </div>

        {error ? (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        ) : null}

        {info ? (
          <div className="rounded-lg bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-800">
            {info}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors disabled:opacity-60"
        >
          {loading ? "Signing in..." : `Sign in as ${activeRoleObj.label}`}
        </button>

        <div className="pt-2 border-t border-gray-100 text-[11px] text-gray-500 text-center space-y-1">
          <p>Need access? Contact your department administrator.</p>
          <p className="text-gray-400">
            First password format: <code>UNIQUE_ID@edu</code> (e.g.{" "}
            <code>{activeRoleObj.demoPass}</code>). Update anytime in My Profile.
          </p>
        </div>
      </form>
    </div>
  );
}
