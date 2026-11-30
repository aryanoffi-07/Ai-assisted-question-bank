"use server";

import prisma from "@/lib/prisma";
import { logError, logInfo } from "@/lib/logger";

export async function submitContactInquiry(prevState, formData) {
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const message = String(formData.get("message") || "").trim();

  if (fullName.length < 2) {
    return {
      ok: false,
      error: "Please enter your full name (at least 2 characters).",
    };
  }
  if (!email.includes("@") || !email.includes(".")) {
    return {
      ok: false,
      error: "Please enter a valid institutional email address.",
    };
  }
  if (message.length < 10) {
    return {
      ok: false,
      error: "Please describe your institution or course needs (min 10 characters).",
    };
  }

  try {
    await prisma.contactInquiry.create({
      data: { fullName, email, message },
    });
    logInfo("ContactAction", "Demo inquiry submitted", { email });
    return {
      ok: true,
      message:
        "Thank you! Your institutional walkthrough request has been recorded.",
    };
  } catch (err) {
    logError("ContactAction", err);
    return {
      ok: false,
      error: "Could not submit your inquiry right now. Please try again.",
    };
  }
}
