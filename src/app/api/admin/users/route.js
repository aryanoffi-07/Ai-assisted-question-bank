import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser, hashPassword } from "@/lib/auth";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const role = String(body.role || "STUDENT").toUpperCase();
    const department = String(body.department || "Computer Science").trim();
    const rollNumber = body.rollNumber ? String(body.rollNumber).trim() : null;
    const status = String(body.status || "ACTIVE").toUpperCase();
    const password = String(body.password || "Lpu@2026");

    if (!name || !email.includes("@")) {
      return NextResponse.json({ error: "Valid name and email required" }, { status: 400 });
    }

    const created = await prisma.user.create({
      data: {
        name,
        email,
        role,
        department,
        rollNumber,
        status,
        passwordHash: hashPassword(password),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        rollNumber: true,
        status: true,
        avatarUrl: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        actorName: admin.name,
        actorRole: admin.role,
        action: "CREATED_USER",
        entityType: "User",
        entityId: created.id,
        details: `Created user ${created.email} (${created.role})`,
      },
    });

    revalidatePath("/users-courses");
    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    logError("AdminUsersAPI:POST", err);
    return NextResponse.json(
      { error: "Could not create user (email may already exist)." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await request.json();
    const id = String(body.id || "");
    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: body.name ? String(body.name).trim() : undefined,
        role: body.role ? String(body.role).toUpperCase() : undefined,
        department: body.department ? String(body.department).trim() : undefined,
        status: body.status ? String(body.status).toUpperCase() : undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        status: true,
        avatarUrl: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        actorName: admin.name,
        actorRole: admin.role,
        action: "UPDATED_USER",
        entityType: "User",
        entityId: updated.id,
        details: `Updated ${updated.email} -> ${updated.role} (${updated.status})`,
      },
    });

    revalidatePath("/users-courses");
    return NextResponse.json({ user: updated });
  } catch (err) {
    logError("AdminUsersAPI:PATCH", err);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
