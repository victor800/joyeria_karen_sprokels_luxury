// 📁 RUTA: src/app/api/personalizados/route.ts
import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import jwt from 'jsonwebtoken';
import {
  crearPersonalizado,
  listarPersonalizados,
  actualizarPersonalizado,
  ESTADOS_VALIDOS,
  CLASES_VALIDAS,
  MODOS_ENTREGA,
  type Personalizado,
} from '@/lib/personalizados';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ───────────────────────── AJUSTA ESTAS 3 CONSTANTES ─────────────────────────
   Deben coincidir con lo que ya usas en tus rutas /api/hans/* para el login del admin. */
const COOKIE_TOKEN = 'token'; // nombre de la cookie donde guardas el JWT
const JWT_SECRET = process.env.JWT_SECRET; // el mismo secreto con el que firmas el JWT
const ROLES_ADMIN: string[] = []; // ej: ['admin', 'owner']. Vacío = cualquier usuario con JWT válido
/* ─────────────────────────────────────────────────────────────────────────── */

function leerToken(req: Request): string | null {
  const auth = req.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE_TOKEN}=`));
  return m ? decodeURIComponent(m.slice(COOKIE_TOKEN.length + 1)) : null;
}

/** Falla cerrado: si algo no cuadra, NO deja pasar. */
function esAdmin(req: Request): boolean {
  if (!JWT_SECRET) return false;
  const token = leerToken(req);
  if (!token) return false;
  try {
    const data = jwt.verify(token, JWT_SECRET) as { rol?: string; role?: string };
    if (!ROLES_ADMIN.length) return true;
    return ROLES_ADMIN.includes(String(data.rol ?? data.role ?? ''));
  } catch {
    return false;
  }
}

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB (Vercel limita el cuerpo de la petición a ~4.5 MB)
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

const txt = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? '').trim().slice(0, max);
const enLista = <T extends string>(lista: readonly T[], v: string): v is T => (lista as readonly string[]).includes(v);

/* ─────────────────────────── PÚBLICO: formulario y modal de la web ─────────────────────────── */
export async function POST(req: Request) {
  try {
    const fd = await req.formData();

    const cliente = txt(fd, 'nombre', 80);
    const telefono = txt(fd, 'telefono', 20).replace(/\D/g, '');
    const correo = txt(fd, 'correo', 120);
    const notas = txt(fd, 'notas', 400);
    const ideaBase = txt(fd, 'idea', 800);
    const idea = notas ? `${ideaBase}\n\nNotas del cliente: ${notas}`.slice(0, 1200) : ideaBase;

    const claseIn = txt(fd, 'clase', 20) || 'personalizado';
    const clase = enLista(CLASES_VALIDAS, claseIn) ? claseIn : 'personalizado';

    const modoIn = txt(fd, 'modoEntrega', 20);
    const modo_entrega = enLista(MODOS_ENTREGA, modoIn) ? modoIn : '';
    const direccion = txt(fd, 'direccion', 160);

    if (cliente.length < 2 || ideaBase.length < 5) {
      return NextResponse.json({ error: 'Faltan datos: escribe tu nombre y cuéntanos tu idea.' }, { status: 400 });
    }
    if (telefono.length < 10) {
      return NextResponse.json({ error: 'Escribe un WhatsApp válido de 10 dígitos.' }, { status: 400 });
    }
    if (correo && !/^\S+@\S+\.\S+$/.test(correo)) {
      return NextResponse.json({ error: 'Revisa el correo.' }, { status: 400 });
    }
    if (modo_entrega && modo_entrega !== 'tienda' && !direccion) {
      return NextResponse.json({ error: 'Indícanos la dirección.' }, { status: 400 });
    }

    let foto = '';
    const file = fd.get('foto');
    if (file instanceof File && file.size > 0) {
      if (!TIPOS_FOTO.includes(file.type)) {
        return NextResponse.json({ error: 'La foto debe ser JPG, PNG o WEBP.' }, { status: 400 });
      }
      if (file.size > MAX_FOTO) {
        return NextResponse.json({ error: 'La foto pesa más de 4 MB.' }, { status: 400 });
      }
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const blob = await put(`personalizados/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`, file, {
        access: 'public',
        contentType: file.type,
      });
      foto = blob.url;
    }

    const fila = await crearPersonalizado({
      tienda: txt(fd, 'tienda', 60),
      cliente,
      telefono,
      tipo: txt(fd, 'tipo', 120),
      quilate: txt(fd, 'quilate', 10),
      idea,
      presupuesto: txt(fd, 'presupuesto', 40),
      foto,
      clase,
      correo,
      modo_entrega,
      direccion: modo_entrega === 'tienda' ? '' : direccion,
    });

    return NextResponse.json({ ok: true, id: fila.id, foto });
  } catch (e) {
    console.error('POST /api/personalizados', e);
    return NextResponse.json({ error: 'No pudimos guardar tu solicitud.' }, { status: 500 });
  }
}

/* ─────────────────────────── ADMIN: listar ─────────────────────────── */
export async function GET(req: Request) {
  if (!esAdmin(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const tienda = new URL(req.url).searchParams.get('tienda') ?? undefined;
    return NextResponse.json(await listarPersonalizados(tienda), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    console.error('GET /api/personalizados', e);
    return NextResponse.json({ error: 'No se pudo leer la hoja.' }, { status: 500 });
  }
}

/* ─────────────────────────── ADMIN: actualizar ─────────────────────────── */
export async function PATCH(req: Request) {
  if (!esAdmin(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const body = (await req.json()) as Partial<Personalizado> & { id?: string };
    if (!body.id) return NextResponse.json({ error: 'Falta el id.' }, { status: 400 });

    // Solo se pueden editar estos campos desde el panel
    const permitido: Partial<Personalizado> = {};
    if (typeof body.estado === 'string') {
      if (!enLista(ESTADOS_VALIDOS, body.estado)) {
        return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 });
      }
      permitido.estado = body.estado;
    }
    if (typeof body.nota === 'string') permitido.nota = body.nota.slice(0, 1000);
    if (typeof body.anticipo === 'string') permitido.anticipo = body.anticipo.replace(/\D/g, '').slice(0, 12);
    if (typeof body.entrega === 'string') permitido.entrega = body.entrega.slice(0, 10);

    await actualizarPersonalizado(body.id, permitido);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('PATCH /api/personalizados', e);
    return NextResponse.json({ error: 'No se pudo actualizar.' }, { status: 500 });
  }
}