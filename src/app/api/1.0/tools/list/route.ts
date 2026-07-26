import { NextResponse } from "next/server";
import { toOpenAiToolsList } from "@/lib/medicine/tools";

export async function GET() {
  return NextResponse.json(toOpenAiToolsList());
}
