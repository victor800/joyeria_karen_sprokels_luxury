// 📁 RUTA: src/app/api/apartados/route.ts   (REEMPLAZA TODO EL ARCHIVO)
import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase/admin';
import { SESSION_COOKIE, esAdminEmail } from '@/lib/auth';
import {
  crearApartado,
  listarApartados,
  actualizarApartado,
  registrarPago,
  quitarPago,
  eliminarApartado,
  ErrorApartado,
  ESTADOS_VALIDOS,
  DIAS_MIN,
  DIAS_MAX,
  type Apartado,
} from '@/lib/apartados';
import { getAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
const texto = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const celular = (v: unknown) => {
  let t = texto(v, 20).replace(/\D/g, '');
  if (t.length === 12 && t.startsWith('57')) t = t.slice(2);
  return t;
};
/** Solo se acepta una ruta propia ("/...") o una URL http(s) para la foto */
const urlFoto = (v: unknown) => {
  const t = texto(v, 600);
  return /^(https?:\/\/|\/)/.test(t) ? t : '';
};

/* ─────────────────────────── PÚBLICO: botón "Separar" del catálogo ─────────────────────────── */
export async function POST(req: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'La solicitud llegó incompleta. Intenta de nuevo.' }, { status: 400 });
  }

  const cliente = texto(b.nombre, 80);
  const telefono = celular(b.telefono);
  const correo = texto(b.correo, 120);
  const pieza = texto(b.pieza, 120);
  const total = Number(b.total);
  const dias = Number(b.dias);

  if (cliente.length < 2) return NextResponse.json({ error: 'Escribe tu nombre.' }, { status: 400 });
  if (!/^3\d{9}$/.test(telefono)) {
    return NextResponse.json({ error: 'Escribe un celular válido de 10 dígitos.' }, { status: 400 });
  }
  if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return NextResponse.json({ error: 'Revisa el correo.' }, { status: 400 });
  if (!pieza) return NextResponse.json({ error: 'Falta la pieza a separar.' }, { status: 400 });
  if (!Number.isFinite(total) || total < 0 || total > 500_000_000) {
    return NextResponse.json({ error: 'El valor de la pieza no es válido.' }, { status: 400 });
  }
  if (!Number.isInteger(dias) || dias < DIAS_MIN || dias > DIAS_MAX) {
    return NextResponse.json({ error: `El tiempo de separado debe ser de ${DIAS_MIN} a ${DIAS_MAX} días.` }, { status: 400 });
  }

  try {
    const fila = await crearApartado({
      tienda: texto(b.tienda, 60),
      cliente,
      telefono,
      correo,
      pieza_id: texto(b.piezaId, 60),
      pieza,
      tamano: texto(b.tamano, 40),
      total,
      dias,
      nota: texto(b.nota, 300),
      foto: urlFoto(b.foto),
    });
    return NextResponse.json({ ok: true, id: fila.id, vence: fila.vence });
  } catch (e) {
    console.error('POST /api/apartados', e);
    return NextResponse.json(
      { error: 'No pudimos guardar tu apartado. Intenta de nuevo en un momento.', detalle: mensaje(e) },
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
    return NextResponse.json(await listarApartados(tienda), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('GET /api/apartados', e);
    return NextResponse.json({ error: 'No se pudo leer la hoja.', detalle: mensaje(e) }, { status: 500 });
  }
}

/* ─────────────────────────── ADMIN: actualizar / abonos / editar ─────────────────────────── */
export async function PATCH(req: NextRequest) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin(req))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = texto(body.id, 40);
    if (!id) return NextResponse.json({ error: 'Falta el id.' }, { status: 400 });
    const accion = texto(body.accion, 20);

    /* Registrar un abono en el historial */
    if (accion === 'abono') {
      const apartado = await registrarPago(id, Number(body.monto), texto(body.nota, 120));
      return NextResponse.json({ ok: true, apartado });
    }

    /* Quitar un abono del historial */
    if (accion === 'quitar_pago') {
      const apartado = await quitarPago(id, texto(body.pagoId, 20));
      return NextResponse.json({ ok: true, apartado });
    }

    /* Editar los datos del apartado */
    if (accion === 'editar') {
      const cliente = texto(body.cliente, 80);
      const telefono = celular(body.telefono);
      const correo = texto(body.correo, 120);
      const pieza = texto(body.pieza, 120);
      const total = Number(body.total);
      const vence = texto(body.vence, 10);

      if (cliente.length < 2) return NextResponse.json({ error: 'Escribe el nombre del cliente.' }, { status: 400 });
      if (!/^3\d{9}$/.test(telefono)) return NextResponse.json({ error: 'El celular debe tener 10 dígitos.' }, { status: 400 });
      if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return NextResponse.json({ error: 'Revisa el correo.' }, { status: 400 });
      if (!pieza) return NextResponse.json({ error: 'Escribe el nombre de la pieza.' }, { status: 400 });
      if (!Number.isFinite(total) || total < 0 || total > 500_000_000) {
        return NextResponse.json({ error: 'El valor total no es válido.' }, { status: 400 });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(vence)) return NextResponse.json({ error: 'La fecha de vencimiento no es válida.' }, { status: 400 });

      const apartado = await actualizarApartado(id, {
        cliente,
        telefono,
        correo,
        pieza,
        tamano: texto(body.tamano, 40),
        total: String(Math.round(total)),
        vence,
        nota: texto(body.nota, 300),
      });
      return NextResponse.json({ ok: true, apartado });
    }

    /* Cambios simples: estado, vencimiento, nota interna */
    const permitido: Partial<Apartado> = {};
    if (typeof body.estado === 'string') {
      if (!(ESTADOS_VALIDOS as readonly string[]).includes(body.estado)) {
        return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 });
      }
      permitido.estado = body.estado;
    }
    if (typeof body.vence === 'string') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.vence)) return NextResponse.json({ error: 'Fecha inválida.' }, { status: 400 });
      permitido.vence = body.vence;
    }
    if (typeof body.nota_interna === 'string') permitido.nota_interna = body.nota_interna.slice(0, 1000);

    if (!Object.keys(permitido).length) return NextResponse.json({ error: 'No hay cambios para guardar.' }, { status: 400 });

    const apartado = await actualizarApartado(id, permitido);
    return NextResponse.json({ ok: true, apartado });
  } catch (e) {
    if (e instanceof ErrorApartado) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('PATCH /api/apartados', e);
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
    await eliminarApartado(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ErrorApartado) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('DELETE /api/apartados', e);
    return NextResponse.json({ error: 'No se pudo eliminar.', detalle: mensaje(e) }, { status: 500 });
  }
}