import { NextRequest } from "next/server";
import { finMes, hoyISO, inicioMes, lunesDe, sumarDias } from "@/lib/caja/calc";
import { handle } from "@/lib/caja/http";
import { listarVentas } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * GET /api/caja/ventas/export?periodo=dia|semana|mes&fecha=YYYY-MM-DD
 * o bien ?desde=...&hasta=...&artesano=...&metodo=...
 * Devuelve CSV (con BOM para que Excel respete las tildes).
 */
export function GET(req: NextRequest) {
  return handle(async () => {
    const p = req.nextUrl.searchParams;
    const fecha = p.get("fecha") || hoyISO();
    const periodo = p.get("periodo");
    let desde = p.get("desde") || fecha;
    let hasta = p.get("hasta") || fecha;
    if (periodo === "dia") desde = hasta = fecha;
    if (periodo === "semana") {
      desde = lunesDe(fecha);
      hasta = sumarDias(desde, 6);
    }
    if (periodo === "mes") {
      desde = inicioMes(fecha);
      hasta = finMes(fecha);
    }
    const ventas = await listarVentas({
      desde,
      hasta,
      artesano: p.get("artesano") || undefined,
      metodo: p.get("metodo") || undefined,
    });
    const cab = [
      "ID", "Fecha", "Hora", "Artesano", "Tipo", "Descripción", "Código", "Gramos",
      "Precio gramo", "Precio base", "Excedente", "Total", "Comisión %", "Comisión",
      "Método", "Cliente",
    ];
    const filas = ventas.map((v) => [
      v.id, v.fecha, v.hora, v.artesano, v.tipo, v.descripcion, v.codigo, v.gramos,
      v.precioGramo, v.precioBase, v.excedente, v.precioFinal, v.comisionPct, v.comision,
      v.metodo, v.cliente,
    ]);
    const csv = "\uFEFF" + [cab, ...filas].map((r) => r.map(esc).join(";")).join("\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ventas_${desde}_${hasta}.csv"`,
      },
    });
  });
}