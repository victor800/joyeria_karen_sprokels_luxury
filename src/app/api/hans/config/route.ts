// 📁 RUTA: src/app/api/hans/config/route.ts   (REEMPLAZA TODO EL ARCHIVO)
import { NextResponse } from 'next/server';
import { leerConfigHansFresca, guardarConfigHans } from '@/lib/hans';
import { autorizada } from '@/lib/admin';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Validación básica de la tabla de piezas (balines, inicial, dijes)
function piezasValidas(p: unknown): boolean {
  const x = p as { tipos?: unknown; pesos?: unknown; inicial?: unknown; dijes?: unknown };
  if (!x || typeof x !== 'object') return false;
  if (!Array.isArray(x.tipos) || !Array.isArray(x.dijes)) return false;
  if (x.tipos.length > 60 || x.dijes.length > 80) return false;
  if (!x.pesos || typeof x.pesos !== 'object' || Object.keys(x.pesos as object).length > 60) return false;
  return !!x.inicial && typeof x.inicial === 'object';
}

function esCuota(e: unknown) {
  const x = e as { code?: number; status?: number; message?: string };
  return x?.code === 429 || x?.status === 429 || /quota|rate limit/i.test(x?.message ?? '');
}

const MSG_CUOTA = 'Google está ocupado (límite de lecturas por minuto). Espera un minuto e inténtalo de nuevo.';

export async function GET() {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  try {
    // Pantalla de administración: lectura fresca (1 lectura) para ver siempre lo último guardado
    return NextResponse.json(await leerConfigHansFresca(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[hans config GET]', e);
    if (esCuota(e)) return NextResponse.json({ error: MSG_CUOTA }, { status: 429 });
    return NextResponse.json({ error: 'No se pudo leer la configuración' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await autorizada(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const b = await req.json();
    const oro18 = Math.round(Number(b.oro18) || 0);
    const oro24 = Math.round(Number(b.oro24) || 0);
    if (oro18 < 0 || oro24 < 0 || (!oro18 && !oro24)) {
      return NextResponse.json({ error: 'Precio de oro inválido' }, { status: 400 });
    }
    if (b.piezas !== undefined && !piezasValidas(b.piezas)) {
      return NextResponse.json({ error: 'Tabla de piezas inválida' }, { status: 400 });
    }
    // Solo se lee la configuración anterior si hace falta conservar las piezas (y siempre fresca, para no pisar con una copia vieja)
    const piezas = b.piezas !== undefined ? b.piezas : (await leerConfigHansFresca()).piezas;
    const cfg = {
      oro18,
      oro24,
      actualizado: new Date().toISOString(),
      piezas,
    };
    await guardarConfigHans(cfg);
    return NextResponse.json(cfg);
  } catch (e) {
    console.error('[hans config PUT]', e);
    if (esCuota(e)) return NextResponse.json({ error: MSG_CUOTA }, { status: 429 });
    return NextResponse.json({ error: 'No se pudo guardar la configuración' }, { status: 500 });
  }
}