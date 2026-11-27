import { NextRequest, NextResponse } from "next/server";
import { searchAccraPlaces } from "@/lib/ghana-post-gps";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  const places = searchAccraPlaces(query);
  return NextResponse.json({ places });
}
