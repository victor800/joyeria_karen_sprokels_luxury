import { NextRequest } from "next/server";
import { hoyISO } from "@/lib/caja/calc";
import { handle, ok } from "@/lib/caja/http";
import { abrirCaja, resumenDia } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

// GET /api/caja/dia?fecha=YYYY-MM-DD  → apertura, cierre, ventas y resumen del día
export function GET(req: NextRequest) {
  return handle(async () => {
    const fecha = req.nextUrl.searchParams.get("fecha") || hoyISO();
    return ok({ fecha, ...(await resumenDia(fecha)) });
  });
}

// POST /api/caja/dia  { base, usuario? }  → abre la caja de HOY
export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const apertura = await abrirCaja(hoyISO(), Number(body.base), body.usuario || "admin");
    return ok(apertura, 201);
  });
}