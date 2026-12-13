import { NextResponse } from "next/server";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    const err = e as { status?: number; message?: string };
    console.error("[caja]", err?.message);
    return NextResponse.json(
      { error: err?.message || "Error interno" },
      { status: err?.status || 500 }
    );
  }
}