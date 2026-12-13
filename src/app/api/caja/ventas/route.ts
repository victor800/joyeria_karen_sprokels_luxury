import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/caja/http";
import { anularVenta, listarVentas, registrarVenta } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  return handle(async () => {
    const p = req.nextUrl.searchParams;
    const ventas = await listarVentas({
      desde: p.get("desde") || undefined,
      hasta: p.get("hasta") || undefined,
      artesano: p.get("artesano") || undefined,
      metodo: p.get("metodo") || undefined,
      incluirAnuladas: p.get("anuladas") === "1",
    });
    return ok(ventas);
  });
}

export function POST(req: NextRequest) {
  return handle(async () => ok(await registrarVenta(await req.json()), 201));
}

// PATCH { id } → anula la venta
export function PATCH(req: NextRequest) {
  return handle(async () => {
    const { id } = await req.json();
    await anularVenta(String(id));
    return ok({ ok: true });
  });
}