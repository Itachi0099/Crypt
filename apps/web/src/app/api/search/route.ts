import { searchDemoCatalog } from "@crypt/discovery";
import { NextResponse } from "next/server";

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.slice(0, 200) ?? "";
  return NextResponse.json(searchDemoCatalog(query));
}
