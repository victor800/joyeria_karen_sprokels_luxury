// 📁 RUTA: src/app/api/hans/recalcular/route.ts   (ARCHIVO NUEVO: crea la carpeta "recalcular")
import { NextResponse } from 'next/server';
import { actualizarVariosHans } from '@/lib/hans';
import { autorizada } from '@/lib/admin';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function esCuota(e: unknown) {
  const x = e as { code?: number; status?: number; message?: string };
  return x?.code === 429 || x?.status === 429 || /quota|rate limit/i.test(x?.message ?? '');
}

/**
 * Recalcula varias prendas de una vez (al cambiar el precio del oro o la tabla de piezas).
 * Solo se pueden tocar gramos y precios: cualquier otro campo se ignora.
 * Body: { items: [{ id, gramos, precio_menudeo, precio_mayorista }] }
 */
export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await autorizada(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const b = await req.json();
    const lista: unknown[] = Array.isArray(b?.items) ? b.items.slice(0, 500) : [];
    const cambios = lista
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string')
      .map((x) => ({
        id: String(x.id),
        datos: {
          gramos: x.gramos,
          precio_menudeo: x.precio_menudeo,
          precio_mayorista: x.precio_mayorista,
        },
      }));
    const items = await actualizarVariosHans(cambios);
    return NextResponse.json({ items });
  } catch (e) {
    console.error('[hans recalcular POST]', e);
    if (esCuota(e)) {
      return NextResponse.json({ error: 'Google está ocupado (límite por minuto). Espera un minuto e inténtalo de nuevo.' }, { status: 429 });
    }
    return NextResponse.json({ error: 'No se pudieron recalcular las prendas' }, { status: 500 });
  }
}