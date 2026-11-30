// 📁 RUTA: src/app/api/personalizados/route.ts   (REEMPLAZA TODO EL ARCHIVO)
import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { adminAuth } from '@/lib/firebase/admin';
import { SESSION_COOKIE, esAdminEmail } from '@/lib/auth';
import {
  crearPersonalizado,
  listarPersonalizados,
  actualizarPersonalizado,
  editarPersonalizado,
  eliminarPersonalizado,
  ErrorPersonalizado,
  ESTADOS_VALIDOS,
  ESTADOS_PAGO,
  CLASES_VALIDAS,
  MODOS_ENTREGA,
  type Personalizado,
} from '@/lib/personalizados';
import { getAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Estados del flujo de taller / reparación (nuevo, cotizado, en reparación, listo, entregado) */
const ESTADOS_TALLER = ['nuevo', 'cotizado', 'en_reparacion', 'listo', 'entregado'] as const;

/** Todos los estados aceptados: los del flujo de joyas + los del taller */
const ESTADOS_PERMITIDOS: string[] = Array.from(
  new Set<string>([...(ESTADOS_VALIDOS as readonly string[]), ...ESTADOS_TALLER]),
);

/** Valida la cookie de sesión de Firebase del panel. Falla cerrado. */
async function esAdmin(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    const d = await adminAuth.verifySessionCookie(token, true);
    return esAdminEmail(d.email);
  } catch {
    return false;
  }
}

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB (Vercel limita el cuerpo de la petición a ~4.5 MB)
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

const txt = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? '').trim().slice(0, max);
const enLista = <T extends string>(lista: readonly T[], v: string): v is T => (lista as readonly string[]).includes(v);
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
const texto = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const celular = (v: unknown) => {
  let t = texto(v, 20).replace(/\D/g, '');
  if (t.length === 12 && t.startsWith('57')) t = t.slice(2);
  return t;
};

/** Sube la foto a Vercel Blob. Si falla, devuelve '' y la solicitud se guarda igual. */
async function subirFoto(file: File): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.warn('[personalizados] Falta BLOB_READ_WRITE_TOKEN: se guarda la solicitud sin foto');
    return '';
  }
  try {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const blob = await put(`personalizados/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`, file, {
      access: 'public',
      contentType: file.type,
    });
    return blob.url;
  } catch (e) {
    console.error('[personalizados] No se pudo subir la foto:', mensaje(e));
    return '';
  }
}

/* ─────────────────────────── PÚBLICO: formulario y modal de la web ─────────────────────────── */
export async function POST(req: NextRequest) {
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return NextResponse.json({ error: 'La solicitud llegó incompleta. Intenta de nuevo.' }, { status: 400 });
  }

  const cliente = txt(fd, 'nombre', 80);
  const telefono = txt(fd, 'telefono', 20).replace(/\D/g, '');
  const correo = txt(fd, 'correo', 120);
  const notas = txt(fd, 'notas', 400);
  const ideaBase = txt(fd, 'idea', 800);
  const idea = notas ? `${ideaBase}\n\nNotas del cliente: ${notas}` : ideaBase;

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
    foto = await subirFoto(file);
  }

  try {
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
    return NextResponse.json(
      { error: 'No pudimos guardar tu solicitud. Intenta de nuevo en un momento.', detalle: mensaje(e) },
      { status: 500 },
    );
  }
}

/* ─────────────────────────── ADMIN: listar ─────────────────────────── */
export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const tienda = req.nextUrl.searchParams.get('tienda') ?? undefined;
    return NextResponse.json(await listarPersonalizados(tienda), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    console.error('GET /api/personalizados', e);
    return NextResponse.json({ error: 'No se pudo leer la hoja.', detalle: mensaje(e) }, { status: 500 });
  }
}

/* ─────────────────────────── ADMIN: actualizar / editar ─────────────────────────── */
export async function PATCH(req: NextRequest) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = texto(body.id, 40);
    if (!id) return NextResponse.json({ error: 'Falta el id.' }, { status: 400 });

    /* Corregir los datos del cliente y de la solicitud */
    if (texto(body.accion, 20) === 'editar') {
      const cliente = texto(body.cliente, 80);
      const telefono = celular(body.telefono);
      const correo = texto(body.correo, 120);
      const idea = texto(body.idea, 1200);
      const modoIn = texto(body.modo_entrega, 20);
      const modo_entrega = enLista(MODOS_ENTREGA, modoIn) ? modoIn : '';
      const direccion = texto(body.direccion, 160);

      if (cliente.length < 2) return NextResponse.json({ error: 'Escribe el nombre del cliente.' }, { status: 400 });
      if (telefono.length !== 10) return NextResponse.json({ error: 'El celular debe tener 10 dígitos.' }, { status: 400 });
      if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return NextResponse.json({ error: 'Revisa el correo.' }, { status: 400 });
      if (idea.length < 3) return NextResponse.json({ error: 'Escribe la descripción de la solicitud.' }, { status: 400 });
      if (modo_entrega && modo_entrega !== 'tienda' && !direccion) {
        return NextResponse.json({ error: 'Indica la dirección.' }, { status: 400 });
      }

      const personalizado = await editarPersonalizado(id, {
        cliente,
        telefono,
        correo,
        tipo: texto(body.tipo, 120),
        quilate: texto(body.quilate, 10),
        idea,
        modo_entrega,
        direccion,
      });
      return NextResponse.json({ ok: true, personalizado });
    }

    /* Gestión: estado, nota, anticipo, entrega, precio y pago */
    const permitido: Partial<Personalizado> = {};
    if (typeof body.estado === 'string') {
      // Acepta los estados de joyas Y los del taller (en_reparacion incluido)
      if (!ESTADOS_PERMITIDOS.includes(body.estado)) {
        return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 });
      }
      permitido.estado = body.estado;
    }
    if (typeof body.pago === 'string') {
      if (!enLista(ESTADOS_PAGO, body.pago)) return NextResponse.json({ error: 'Estado de pago inválido.' }, { status: 400 });
      permitido.pago = body.pago;
    }
    if (typeof body.nota === 'string') permitido.nota = body.nota.slice(0, 1000);
    if (typeof body.anticipo === 'string') permitido.anticipo = body.anticipo.replace(/\D/g, '').slice(0, 12);
    if (typeof body.precio === 'string') permitido.precio = body.precio.replace(/\D/g, '').slice(0, 12);
    if (typeof body.entrega === 'string') permitido.entrega = body.entrega.slice(0, 10);

    if (!Object.keys(permitido).length) {
      return NextResponse.json({ error: 'No hay cambios para guardar.' }, { status: 400 });
    }

    await actualizarPersonalizado(id, permitido);
    return NextResponse.json({ ok: true, id, cambios: permitido });
  } catch (e) {
    if (e instanceof ErrorPersonalizado) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('PATCH /api/personalizados', e);
    return NextResponse.json({ error: 'No se pudo actualizar.', detalle: mensaje(e) }, { status: 500 });
  }
}

/* ─────────────────────────── ADMIN: eliminar ─────────────────────────── */
export async function DELETE(req: NextRequest) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const id = texto(req.nextUrl.searchParams.get('id'), 40);
    if (!id) return NextResponse.json({ error: 'Falta el id.' }, { status: 400 });
    await eliminarPersonalizado(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ErrorPersonalizado) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('DELETE /api/personalizados', e);
    return NextResponse.json({ error: 'No se pudo eliminar.', detalle: mensaje(e) }, { status: 500 });
  }
}