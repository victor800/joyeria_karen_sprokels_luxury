import { NextRequest } from "next/server";
import { hoyISO } from "@/lib/caja/calc";
import { handle, ok } from "@/lib/caja/http";
import { liquidacionSemana, pagarLiquidacion } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

// GET ?semana=YYYY-MM-DD (cualquier fecha de la semana)
export function GET(req: NextRequest) {
  return handle(async () =>
    ok(await liquidacionSemana(req.nextUrl.searchParams.get("semana") || hoyISO()))
  );
}

// POST { semana, artesano, usuario? } → marca la liquidación como pagada
export function POST(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    await pagarLiquidacion(String(b.semana), String(b.artesano), b.usuario || "admin");
    return ok({ ok: true }, 201);
  });
}