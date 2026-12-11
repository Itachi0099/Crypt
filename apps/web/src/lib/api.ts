import { NextResponse } from "next/server";

export function apiError(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function requestJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}
