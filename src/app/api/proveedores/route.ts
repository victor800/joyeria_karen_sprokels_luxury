// 📁 RUTA: src/app/api/proveedores/route.ts   (REEMPLAZA TODO EL ARCHIVO)
// GET  → { proveedores, compras, tienda }   (tienda = datos de Configuración + QR para el ticket)
// POST → { accion, ... } crea / edita / elimina proveedores y compras, registra pagos.
//        Responde con las listas actualizadas.
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import QRCode from 'qrcode';
import { SESSION_COOKIE, esAdminEmail } from '@/lib/auth';
import { adminAuth } from '@/lib/firebase/admin';
import { leerConfig, origenSitio, urlTienda } from '@/lib/configuracion';
import {
  ErrorProveedor,
  listarProveedores,
  listarCompras,
  crearProveedor,
  actualizarProveedor,
  eliminarProveedor,
  crearCompra,
  actualizarCompra,
  anularCompra,
  eliminarCompra,
  registrarPagoCompra,
  quitarPagoCompra,
} from '@/lib/proveedores-store';
import type { TiendaTicket } from '@/types/proveedor';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Solo administradores con sesión de Firebase válida */
async function esAdmin(): Promise<boolean> {
  try {
    const galleta = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!galleta) return false;
    const token = await adminAuth.verifySessionCookie(galleta, true);
    return esAdminEmail(token.email ?? '');
  } catch {
    return false;
  }
}

const noAutorizado = () => NextResponse.json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }, { status: 401 });

/** Datos de la tienda para el ticket (si falla, el panel funciona igual sin ticket completo) */
async function datosTienda(): Promise<TiendaTicket | null> {
  try {
    const cfg = await leerConfig();
    const url = cfg.url_tienda || urlTienda(origenSitio(), cfg.slug);
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 260, errorCorrectionLevel: 'M' });
    return {
      nombre: cfg.nombre ?? '',
      encabezado: cfg.encabezado ?? '',
      nit: cfg.nit ?? '',
      telefono: cfg.telefono ?? '',
      correo: cfg.correo ?? '',
      direccion: cfg.direccion ?? '',
      instagram: cfg.instagram ?? '',
      logo: cfg.logo_url ?? '',
      url,
      qr,
    };
  } catch {
    return null;
  }
}

async function listas() {
  const [proveedores, compras] = await Promise.all([listarProveedores(), listarCompras()]);
  return { proveedores, compras };
}

export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin())) return noAutorizado();
  try {
    // ?tienda=0 → refresco rápido (sin releer Configuración ni regenerar el QR)
    const conTienda = new URL(req.url).searchParams.get('tienda') !== '0';
    const [l, tienda] = await Promise.all([listas(), conTienda ? datosTienda() : Promise.resolve(null)]);
    return NextResponse.json({ ...l, tienda }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const detalle = e instanceof Error ? e.message : '';
    return NextResponse.json({ error: 'No se pudo leer la hoja de proveedores.', detalle }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  if (!(await esAdmin())) return noAutorizado();

  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const accion = String(b.accion ?? '');
  const id = String(b.id ?? '');

  try {
    switch (accion) {
      case 'crear_proveedor':
        await crearProveedor(b);
        break;
      case 'editar_proveedor':
        await actualizarProveedor(id, b);
        break;
      case 'eliminar_proveedor':
        await eliminarProveedor(id);
        break;
      case 'crear_compra':
        await crearCompra(b);
        break;
      case 'editar_compra':
        await actualizarCompra(id, b);
        break;
      case 'anular_compra':
        await anularCompra(id);
        break;
      case 'eliminar_compra':
        await eliminarCompra(id);
        break;
      case 'registrar_pago':
        await registrarPagoCompra(id, b);
        break;
      case 'quitar_pago':
        await quitarPagoCompra(id, String(b.pagoId ?? ''));
        break;
      default:
        return NextResponse.json({ error: 'Acción no válida.' }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof ErrorProveedor) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    const detalle = e instanceof Error ? e.message : '';
    return NextResponse.json({ error: 'No se pudo guardar el cambio.', detalle }, { status: 500 });
  }

  // El cambio YA quedó guardado. Si releer las listas falla, no lo tratamos como error:
  // el panel vuelve a cargar por su cuenta.
  try {
    return NextResponse.json(await listas(), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: true, recargar: true }, { headers: { 'Cache-Control': 'no-store' } });
  }
}