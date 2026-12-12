// 📁 RUTA: src/app/api/configuracion/route.ts   (REEMPLAZA TODO EL ARCHIVO)
import { NextResponse } from 'next/server';
import { leerConfig, leerConfigFresca, guardarConfig, urlTienda, origenSitio } from '@/lib/configuracion';
import { autorizada } from '@/lib/admin';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await autorizada(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    // ?fresco=1 → lee directo de la hoja (1 lectura); sin eso usa la copia en caché (0 lecturas)
    const fresco = new URL(req.url).searchParams.get('fresco') === '1';
    const cfg = fresco ? await leerConfigFresca() : await leerConfig();
    return NextResponse.json({ ...cfg, url_tienda: urlTienda(origenSitio(), cfg.slug) });
  } catch (e) {
    console.error('[configuracion GET]', e);
    return NextResponse.json({ error: 'No se pudo leer la configuración' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await autorizada(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const cuerpo = await req.json();
    const cfg = await guardarConfig(cuerpo, origenSitio());
    return NextResponse.json(cfg);
  } catch (e) {
    console.error('[configuracion PUT]', e);
    const msg = e instanceof Error ? e.message : 'No se pudo guardar';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}