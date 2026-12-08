import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { PROFILE_USER_SELECT } from "@/lib/profileStats";
import { logError, logInfo } from "@/lib/logger";

export const PROFILE_SELECT = PROFILE_USER_SELECT;

function isValidAvatarUrl(url) {
  if (!url) return true;
  if (url.length > 450000) return false;
  if (/^https?:\/\//i.test(url)) return true;
  if (url.startsWith("/images/")) return true;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(url);
}

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: PROFILE_SELECT,
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    logError("ProfileAPI:GET", err);
    return NextResponse.json(
      { error: "Failed to load profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    // Enforce read-only institutional identity fields
    if (
      body.name !== undefined ||
      body.role !== undefined ||
      body.email !== undefined ||
      body.status !== undefined ||
      body.rollNumber !== undefined ||
      body.uniqueId !== undefined
    ) {
      return NextResponse.json(
        {
          error:
            "Institutional identity fields (unique ID, name, role, email, roll number, status) are locked and cannot be edited here.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, passwordHash: true, role: true, name: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Session user not found. Please log out and sign in again." },
        { status: 401 }
      );
    }

    if (body.action === "CHANGE_PASSWORD") {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { error: "Current password and new password are required." },
          { status: 400 }
        );
      }
      if (!verifyPassword(currentPassword, existing.passwordHash)) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash: hashPassword(newPassword) },
      });
      await prisma.auditLog.create({
        data: {
          actorId: existing.id,
          actorName: existing.name,
          actorRole: existing.role,
          action: "CHANGED_PASSWORD",
          entityType: "User",
          entityId: existing.id,
          details: "Changed account password",
        },
      });
      return NextResponse.json({
        ok: true,
        message: "Password updated successfully.",
      });
    }

    const updateData = {};

    if (body.avatarUrl !== undefined) {
      const cleanAvatar = String(body.avatarUrl || "").trim();
      if (!isValidAvatarUrl(cleanAvatar)) {
        return NextResponse.json(
          {
            error:
              "Invalid profile photo. Upload a PNG/JPG/WebP image under 300 KB or provide a valid https:// image URL.",
          },
          { status: 400 }
        );
      }
      updateData.avatarUrl = cleanAvatar;
    }

    if (body.phone !== undefined) {
      updateData.phone = String(body.phone || "").trim().slice(0, 30);
    }
    if (body.designation !== undefined) {
      updateData.designation = String(body.designation || "")
        .trim()
        .slice(0, 80);
    }
    if (body.location !== undefined) {
      updateData.location = String(body.location || "").trim().slice(0, 100);
    }
    if (body.dateOfBirth !== undefined) {
      updateData.dateOfBirth = String(body.dateOfBirth || "")
        .trim()
        .slice(0, 30);
    }
    if (body.qualification !== undefined) {
      updateData.qualification = String(body.qualification || "")
        .trim()
        .slice(0, 120);
    }
    if (body.bio !== undefined) {
      updateData.bio = String(body.bio || "").trim().slice(0, 500);
    }

    if (body.newPassword) {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (!verifyPassword(currentPassword, existing.passwordHash)) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      updateData.passwordHash = hashPassword(newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: session.id },
      data: updateData,
      select: PROFILE_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: existing.id,
        actorName: existing.name,
        actorRole: existing.role,
        action: "UPDATED_PROFILE",
        entityType: "User",
        entityId: existing.id,
        details: `Updated personal profile${updateData.passwordHash ? " & password" : ""}`,
      },
    });

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    logInfo("ProfileAPI:PATCH", "Profile updated", { userId: existing.id });

    return NextResponse.json({ user: updated });
  } catch (err) {
    logError("ProfileAPI:PATCH", err);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
