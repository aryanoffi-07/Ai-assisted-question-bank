"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getInitials, ROLE_LABELS } from "@/lib/rbac";

function resizeImageToDataUrl(file, maxDim = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.onerror = () => reject(new Error("Could not read selected image."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export default function ProfileClient({
  initialUser,
  stats = [],
  readOnly = false,
  backHref = null,
}) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);

  // Editable personal fields (name, role, email, department, status, rollNumber remain locked)
  const [avatarUrl, setAvatarUrl] = useState(initialUser.avatarUrl || "");
  const [avatarUrlInput, setAvatarUrlInput] = useState(
    initialUser.avatarUrl && !initialUser.avatarUrl.startsWith("data:")
      ? initialUser.avatarUrl
      : ""
  );
  const [phone, setPhone] = useState(initialUser.phone || "");
  const [designation, setDesignation] = useState(initialUser.designation || "");
  const [location, setLocation] = useState(initialUser.location || "");
  const [dateOfBirth, setDateOfBirth] = useState(initialUser.dateOfBirth || "");
  const [qualification, setQualification] = useState(
    initialUser.qualification || ""
  );
  const [bio, setBio] = useState(initialUser.bio || "");

  // Optional password update
  const [showPasswordBox, setShowPasswordBox] = useState(true);
  const [showPwText, setShowPwText] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwNotice, setPwNotice] = useState("");

  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const initials = getInitials(user.name, user.role);
  const roleLabel = ROLE_LABELS[user.role] || user.role;

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");
    if (!file.type.startsWith("image/")) {
      setError("Please select a PNG, JPG, or WebP image file.");
      return;
    }
    setImageBusy(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setAvatarUrl(dataUrl);
      setAvatarUrlInput("");
      setNotice("Preview updated — click Save profile changes to persist.");
    } catch (err) {
      setError(err.message || "Could not process image.");
    } finally {
      setImageBusy(false);
      e.target.value = "";
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatarUrl,
          phone,
          designation,
          location,
          dateOfBirth,
          qualification,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update profile.");
      } else if (data.user) {
        setUser(data.user);
        setAvatarUrl(data.user.avatarUrl || "");
        setNotice("Profile updated successfully.");
        router.refresh();
      }
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError("");
    setPwNotice("");

    if (!currentPassword) {
      setPwError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPwError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirm password do not match.");
      return;
    }

    setPwBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHANGE_PASSWORD",
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || "Could not update password.");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPwNotice(data.message || "Password updated successfully.");
      }
    } catch {
      setPwError("Network error while updating password.");
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {backHref ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="spatial-pill inline-flex items-center gap-2 px-4 py-2 rounded-full spatial-glass-strong text-xs sm:text-sm font-medium text-gray-800 hover:text-[#1D4ED8]"
          >
            ← Back to Users &amp; Courses
          </Link>
          <span className="px-3 py-1 rounded-full bg-blue-50/90 border border-blue-200/80 text-[11px] font-semibold text-[#1D4ED8]">
            Admin Profile View
          </span>
        </div>
      ) : null}

      {/* Spatial Profile Header Card */}
      <div className="spatial-glass-dark text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-white/35 bg-white/15 flex items-center justify-center shrink-0 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={`${user.name} profile`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-bold text-white tracking-wide">
                {initials}
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                {user.name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                {roleLabel}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-[10px] font-semibold uppercase text-emerald-200">
                {user.status}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100/90">
              {designation || `${roleLabel} · ${user.department}`}
            </p>
            <p className="text-xs text-blue-200/80">
              {user.uniqueId ? `ID: ${user.uniqueId} · ` : ""}
              {user.email}
              {user.rollNumber ? ` · Reg/Roll: ${user.rollNumber}` : ""}
            </p>
          </div>
        </div>

        {stats.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-center backdrop-blur-md"
              >
                <p className="text-lg sm:text-xl font-bold tabular-nums text-white">
                  {s.value}
                </p>
                <p className="text-[10px] text-blue-200 uppercase tracking-wider">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-2xl bg-red-50/90 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Profile Picture (when editable) + Institutional Identity */}
        <div className="lg:col-span-4 space-y-5">
          {!readOnly ? (
            <div className="spatial-glass-strong rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Profile photo</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Upload a headshot or paste an image URL.
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden border border-gray-200 bg-[#162A6E] text-white flex items-center justify-center shrink-0">
                  {avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-bold">{initials}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="spatial-pill cursor-pointer px-3.5 py-1.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium">
                    {imageBusy ? "Processing..." : "Upload photo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>
                  {avatarUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarUrl("");
                        setAvatarUrlInput("");
                      }}
                      className="px-3 py-1.5 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Or image URL (https://)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="flex-1 rounded-xl border border-gray-300 bg-white/85 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (avatarUrlInput.trim()) {
                        setAvatarUrl(avatarUrlInput.trim());
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Read-only Institutional Identity */}
          <div className="spatial-glass-strong rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-gray-900">
                Institutional identity
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                Locked
              </span>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              {readOnly
                ? "Verified institutional details for this user account."
                : "Name, role, email, and registration details are managed by Admin and cannot be edited here."}
            </p>

            {[
              { label: "Unique ID", value: user.uniqueId || "—" },
              { label: "Full name", value: user.name },
              { label: "Role", value: roleLabel },
              { label: "Institutional email", value: user.email },
              { label: "Department", value: user.department },
              ...(user.rollNumber
                ? [{ label: "Roll / Registration No.", value: user.rollNumber }]
                : []),
              { label: "Account status", value: user.status },
              ...(user.createdAt
                ? [
                    {
                      label: "Joined",
                      value: new Date(user.createdAt).toLocaleDateString(),
                    },
                  ]
                : []),
            ].map((field) => (
              <div
                key={field.label}
                className="spatial-subcard rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-gray-500">{field.label}</span>
                <span className="font-semibold text-gray-900 text-right truncate">
                  {field.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Personal Details + Optional Security */}
        <div className="lg:col-span-8 space-y-5">
          {readOnly ? (
            <div className="spatial-glass-strong rounded-3xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Personal details submitted by user
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Contact details, academic title, location, and bio provided in
                  their profile.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: "Phone number", value: user.phone },
                  {
                    label: "Designation / Academic title",
                    value: user.designation,
                  },
                  { label: "Office / Campus location", value: user.location },
                  { label: "Date of birth", value: user.dateOfBirth },
                  {
                    label: "Qualification / Specialization",
                    value: user.qualification,
                    wide: true,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`spatial-subcard rounded-2xl p-4 space-y-1 ${
                      item.wide ? "sm:col-span-2" : ""
                    }`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      {item.label}
                    </p>
                    <p
                      className={`text-sm font-medium ${
                        item.value ? "text-gray-900" : "text-gray-400 italic"
                      }`}
                    >
                      {item.value || "Not provided yet"}
                    </p>
                  </div>
                ))}

                <div className="spatial-subcard rounded-2xl p-4 space-y-1.5 sm:col-span-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                    Bio / About
                  </p>
                  <p
                    className={`text-sm leading-relaxed whitespace-pre-line ${
                      user.bio ? "text-gray-800" : "text-gray-400 italic"
                    }`}
                  >
                    {user.bio || "No bio added yet."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleSave}
                className="spatial-glass-strong rounded-3xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      Personal details
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Customize your contact details, academic title, and bio.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="spatial-pill px-5 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium disabled:opacity-50"
                  >
                    {busy ? "Saving..." : "Save profile changes"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Phone number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Designation / Academic title
                    </label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder={
                        user.role === "STUDENT"
                          ? "e.g. B.Tech CSE · Semester 4"
                          : "e.g. Assistant Professor, CSE"
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Office / Campus location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Block 34, Room 408 / Hostel BH-3"
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Date of birth
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                      Qualification / Specialization
                    </label>
                    <input
                      type="text"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. M.Tech CSE · Algorithms, Distributed Systems & Web Architecture"
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        Bio / About
                      </label>
                      <span className="text-[11px] text-gray-400">
                        {bio.length}/500
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      maxLength={500}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Share a short academic profile, teaching focus, or learning goals..."
                      className="w-full rounded-xl border border-gray-300 bg-white/85 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>
              </form>

              {/* Change Password Card */}
              <form
                onSubmit={handleChangePassword}
                className="spatial-glass-strong rounded-3xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      Change password
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      First login password follows{" "}
                      <code className="text-[11px] font-semibold">
                        {user.uniqueId ? `${user.uniqueId}@edu` : "UNIQUE_ID@edu"}
                      </code>
                      . Update it anytime below.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPwText((v) => !v)}
                      className="px-3 py-1.5 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      {showPwText ? "Hide text" : "Show text"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPasswordBox((v) => !v)}
                      className="px-3 py-1.5 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      {showPasswordBox ? "Collapse" : "Expand"}
                    </button>
                  </div>
                </div>

                {pwError ? (
                  <div className="rounded-2xl bg-red-50/90 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                    {pwError}
                  </div>
                ) : null}

                {pwNotice ? (
                  <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                    {pwNotice}
                  </div>
                ) : null}

                {showPasswordBox ? (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                          Current password
                        </label>
                        <input
                          type={showPwText ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder={
                            user.uniqueId
                              ? `e.g. ${user.uniqueId}@edu`
                              : "Current password"
                          }
                          className="w-full rounded-xl border border-gray-300 bg-white/85 px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                          New password
                        </label>
                        <input
                          type={showPwText ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          className="w-full rounded-xl border border-gray-300 bg-white/85 px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                          Confirm password
                        </label>
                        <input
                          type={showPwText ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className="w-full rounded-xl border border-gray-300 bg-white/85 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={pwBusy}
                        className="spatial-pill px-5 py-2 rounded-full bg-[#162A6E] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
                      >
                        {pwBusy ? "Updating..." : "Update password"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
