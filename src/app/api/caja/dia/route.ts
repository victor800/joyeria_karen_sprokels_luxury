// 📁 RUTA: src/app/api/caja/dia/route.ts  (REEMPLAZA TODO EL ARCHIVO)
import { NextRequest } from "next/server";
import { corregirApertura } from "@/lib/caja/aperturas";
import { hoyISO } from "@/lib/caja/calc";
import { handle, HttpError, ok } from "@/lib/caja/http";
import { reabrirCaja } from "@/lib/caja/reapertura";
import { listarMovimientos, totalSalidas } from "@/lib/caja/movimientos";
import { abrirCaja, getCierre, resumenDia } from "@/lib/caja/store";
import { AUTORIZAN } from "@/lib/caja/types";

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
    const b = await req.json();
    if (!AUTORIZAN.includes(b.usuario)) throw new HttpError(400, "Selecciona quién abre");
    return ok(await abrirCaja(hoyISO(), Number(b.base), b.usuario), 201);
  });
}

// PUT { autoriza } → reabre la caja de HOY
export function PUT(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    if (!AUTORIZAN.includes(b.autoriza)) throw new HttpError(400, "Selecciona quién autoriza");
    await reabrirCaja(hoyISO(), b.autoriza);
    return ok({ listo: true });
  });
}

export function PATCH(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    if (!AUTORIZAN.includes(b.usuario) || !AUTORIZAN.includes(b.corrige))
      throw new HttpError(400, "Selecciona quién abrió y quién corrige");
    if (await getCierre(hoyISO())) throw new HttpError(409, "La caja ya está cerrada");
    await corregirApertura(hoyISO(), Number(b.base), b.usuario, b.corrige);
    return ok({ listo: true });
  });
}