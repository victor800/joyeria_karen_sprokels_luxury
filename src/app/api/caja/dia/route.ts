// 📁 RUTA: src/app/api/caja/dia/route.ts  (REEMPLAZA TODO EL ARCHIVO)
import { NextRequest } from "next/server";
import { hoyISO } from "@/lib/caja/calc";
import { handle, ok } from "@/lib/caja/http";
import { listarMovimientos, totalSalidas } from "@/lib/caja/movimientos";
import { abrirCaja, resumenDia } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  return handle(async () => {
    const fecha = req.nextUrl.searchParams.get("fecha") || hoyISO();
    const [dia, movimientos] = await Promise.all([resumenDia(fecha), listarMovimientos(fecha)]);
    const salidas = totalSalidas(movimientos);
    const resumen = { ...dia.resumen, salidas, esperadoEnCaja: dia.resumen.esperadoEnCaja - salidas };
    return ok({ fecha, ...dia, movimientos, resumen });
  });
}

export function POST(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const apertura = await abrirCaja(hoyISO(), Number(body.base), String(body.usuario || "").trim() || "admin");
    return ok(apertura, 201);
  });
}