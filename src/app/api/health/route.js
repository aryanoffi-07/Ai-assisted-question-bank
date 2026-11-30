import { NextResponse } from "next/server";

export const runtime = "edge"; // INT257 Unit VI: Edge Runtime

export async function GET(request) {
  const locale = request.headers.get("x-qbank-locale") || "en";
  return NextResponse.json({
    status: "ok",
    platform: "LPU QBank",
    runtime: "edge",
    locale,
    timestamp: new Date().toISOString(),
  });
}
