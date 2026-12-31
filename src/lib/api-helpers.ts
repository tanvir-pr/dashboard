import { NextResponse } from "next/server";
import { errorResponse } from "./errors";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleRoute(fn: () => Promise<NextResponse>) {
  return fn().catch((err) => {
    const { status, body } = errorResponse(err);
    return NextResponse.json(body, { status });
  });
}