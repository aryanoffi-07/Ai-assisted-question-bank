import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSessionUser, hashPassword } from "@/lib/auth";
import {
  formatFirstPassword,
  formatLoginEmail,
  generateUniqueUserId,
  isValidUniqueIdForRole,
  UNIQUE_ID_RANGES,
} from "@/lib/uniqueId";
import { logError } from "@/lib/logger";

export async function POST(request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await request.json();
    const name = String(body.name || "").trim();
    const role = String(body.role || "STUDENT").toUpperCase();
    const department = String(body.department || "Computer Science").trim();
    const rollNumber = body.rollNumber ? String(body.rollNumber).trim() : null;
    const status = String(body.status || "ACTIVE").toUpperCase();

    if (!name || !department) {
      return NextResponse.json(
        { error: "Name and department are required." },
        { status: 400 }
      );
    }

    if (!["ADMIN", "FACULTY", "MODERATOR", "HOD", "STUDENT"].includes(role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    if (!["ACTIVE", "INVITED", "INACTIVE"].includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const requestedUniqueId = body.uniqueId ? String(body.uniqueId).trim() : "";
    let uniqueId = "";
    if (requestedUniqueId) {
      if (!isValidUniqueIdForRole(role, requestedUniqueId)) {
        const rangeLabel = UNIQUE_ID_RANGES[role]?.label || "valid numeric format";
        return NextResponse.json(
          { error: `Unique ID for ${role} must be ${rangeLabel}.` },
          { status: 400 }
        );
      }
      uniqueId = requestedUniqueId;
    } else {
      uniqueId = await generateUniqueUserId(prisma, role);
    }

    const email = formatLoginEmail(uniqueId);
    const firstPassword = body.password
      ? String(body.password)
      : formatFirstPassword(uniqueId);

    const created = await prisma.user.create({
      data: {
        uniqueId,
        name,
        email,
        role,
        department,
        rollNumber,
        status,
        passwordHash: hashPassword(firstPassword),
      },
      select: {
        id: true,
        uniqueId: true,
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
        details: `Created user ${created.email} (ID: ${uniqueId}, ${created.role})`,
      },
    });

    revalidatePath("/users-courses");
    return NextResponse.json(
      { user: created, initialPassword: firstPassword },
      { status: 201 }
    );
  } catch (err) {
    logError("AdminUsersAPI:POST", err);
    return NextResponse.json(
      { error: "Could not create user (email or Unique ID may already exist)." },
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
        uniqueId: true,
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
