import { NextRequest } from "next/server";
import { hoyISO } from "@/lib/caja/calc";
import { handle, ok } from "@/lib/caja/http";
import { cerrarCaja, listarCierres } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ok(await listarCierres()));
}

// POST { contado, nota?, usuario? } → cierra la caja de HOY
export function POST(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    const cierre = await cerrarCaja(hoyISO(), Number(b.contado), b.nota || "", b.usuario || "admin");
    return ok(cierre, 201);
  });
}