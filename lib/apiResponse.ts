import { NextResponse } from "next/server";

/**
 * ErrorDetails is broad so it can accept *any unknown object*,
 * including Supabase PostgrestError, Zod issues, etc.
 * 
 * It avoids using `any` to satisfy ESLint.
 */
export type ErrorDetails =
  | Record<string, unknown>
  | unknown
  | string
  | null;

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(
  message: string,
  status = 400,
  details: ErrorDetails = null
) {
  return NextResponse.json(
    {
      success: false,
      error: { message, details }
    },
    { status }
  );
}

export function serverError(error: unknown) {
  console.error("API Error:", error);

  const details: ErrorDetails =
    error instanceof Error
      ? error.message
      : typeof error === "string"
      ? error
      : error;

  return NextResponse.json(
    {
      success: false,
      error: {
        message: "Internal server error",
        details
      }
    },
    { status: 500 }
  );
}
