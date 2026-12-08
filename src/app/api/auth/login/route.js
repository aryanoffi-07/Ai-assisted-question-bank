import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { logError, logInfo } from "@/lib/logger";

export async function POST(request) {
  try {
    const body = await request.json();
    const loginInput = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const requestedRole = body.role ? String(body.role).toUpperCase() : null;
    const rememberMe = Boolean(body.rememberMe ?? true);

    if (!loginInput || !password) {
      return NextResponse.json(
        { error: "Login ID and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: loginInput }, { uniqueId: loginInput }],
      },
    });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid login ID or password." },
        { status: 401 }
      );
    }

    if (user.status === "INACTIVE") {
      return NextResponse.json(
        { error: "Account is deactivated. Contact Admin." },
        { status: 403 }
      );
    }

    if (requestedRole && user.role !== requestedRole) {
      return NextResponse.json(
        {
          error: `This account is registered as ${user.role}, not ${requestedRole}. Select the matching role pill.`,
        },
        { status: 403 }
      );
    }

    await setSessionCookie(user, rememberMe);
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "USER_LOGIN",
        entityType: "Session",
        details: `Signed in as ${user.role}`,
      },
    });
    logInfo("AuthAPI", "User signed in", { userId: user.id, role: user.role });

    return NextResponse.json({
      user: {
        id: user.id,
        uniqueId: user.uniqueId || null,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        rollNumber: user.rollNumber,
      },
    });
  } catch (err) {
    logError("AuthAPI:login", err);
    return NextResponse.json(
      { error: "Authentication service error." },
      { status: 500 }
    );
  }
}
