import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "@/lib/api-error";

function requestId() {
  return `req_${crypto.randomUUID()}`;
}

export function ok<T>(data: T, status = 200, meta: Record<string, unknown> = {}) {
  return NextResponse.json({ data, error: null, meta: { requestId: requestId(), ...meta } }, { status });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({
      data: null,
      error: { code: "VALIDATION_ERROR", message: "请求参数不正确", fieldErrors: error.flatten().fieldErrors },
      meta: { requestId: requestId() },
    }, { status: 400 });
  }
  if (error instanceof ApiError) {
    return NextResponse.json({
      data: null,
      error: { code: error.code, message: error.message, ...(error.fieldErrors && { fieldErrors: error.fieldErrors }) },
      meta: { requestId: requestId() },
    }, { status: error.status });
  }
  console.error("Unhandled API error", error);
  return NextResponse.json({
    data: null,
    error: { code: "INTERNAL_ERROR", message: "服务暂时不可用" },
    meta: { requestId: requestId() },
  }, { status: 500 });
}
