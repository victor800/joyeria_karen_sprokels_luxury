// 📁 RUTA: src/app/api/contadores/route.ts
import { NextResponse } from 'next/server';
import { leerContadores } from '@/lib/contadores';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** { contadores: { prendas: 4, pedidos: 2, ... } } */
export async function GET() {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  try {
    return NextResponse.json({ contadores: await leerContadores() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ contadores: {} }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}