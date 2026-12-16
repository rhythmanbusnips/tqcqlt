// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { NextResponse } from "next/server";
import { health } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(health());
}
