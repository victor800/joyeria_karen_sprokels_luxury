// 📁 RUTA: src/app/api/caja/historial/route.ts  (ARCHIVO NUEVO)
import { listarAperturas } from "@/lib/caja/aperturas";
import { handle, ok } from "@/lib/caja/http";
import { listarCierres } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => {
    const [ap, ci] = await Promise.all([listarAperturas(), listarCierres()]);
    const filas = ap
      .map((a) => ({
        fecha: a.fecha, base: Number(a.base) || 0, abrio: a.abiertoPor, abierta: a.ts,
        corrigio: a.corregidoPor, cierre: ci.find((c) => c.fecha === a.fecha) ?? null,
      }))
      .sort((x, y) => y.fecha.localeCompare(x.fecha));
    return ok(filas);
  });
}