// 📁 RUTA: src/app/api/caja/movimientos/route.ts  (ARCHIVO NUEVO)
import { NextRequest } from "next/server";
import { hoyISO } from "@/lib/caja/calc";
import { handle, HttpError, ok } from "@/lib/caja/http";
import { crearMovimiento } from "@/lib/caja/movimientos";
import { getApertura, getCierre } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function POST(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    const hoy = hoyISO();
    if (!(await getApertura(hoy))) throw new HttpError(409, "Primero abre la caja del día");
    if (await getCierre(hoy)) throw new HttpError(409, "La caja de hoy ya fue cerrada");
    const m = await crearMovimiento(b.tipo, String(b.concepto || ""), Number(b.valor), String(b.por || ""));
    return ok(m, 201);
  });
}