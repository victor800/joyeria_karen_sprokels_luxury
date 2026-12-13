// 📁 RUTA: src/app/api/caja/movimientos/route.ts  (REEMPLAZA TODO EL ARCHIVO)
import { NextRequest } from "next/server";
import { cop, hoyISO } from "@/lib/caja/calc";
import { handle, HttpError, ok } from "@/lib/caja/http";
import { crearMovimiento, listarMovimientos, totalSalidas } from "@/lib/caja/movimientos";
import { resumenDia } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function POST(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    const hoy = hoyISO();
    const [dia, movs] = await Promise.all([resumenDia(hoy), listarMovimientos(hoy)]);
    if (!dia.apertura) throw new HttpError(409, "Primero abre la caja del día");
    if (dia.cierre) throw new HttpError(409, "La caja de hoy ya fue cerrada");
    const disponible = dia.resumen.esperadoEnCaja - totalSalidas(movs);
    if (Number(b.valor) > disponible) throw new HttpError(400, `En caja solo hay ${cop(disponible)}`);
    const m = await crearMovimiento(
      b.tipo, String(b.concepto || ""), Number(b.valor), String(b.por || ""), String(b.recibe || "")
    );
    return ok(m, 201);
  });
}