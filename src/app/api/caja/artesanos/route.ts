import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/caja/http";
import { guardarArtesano, listarArtesanos } from "@/lib/caja/store";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ok(await listarArtesanos()));
}

// PUT { nombre, comisionPct, activo } → crea o actualiza
export function PUT(req: NextRequest) {
  return handle(async () => ok(await guardarArtesano(await req.json())));
}