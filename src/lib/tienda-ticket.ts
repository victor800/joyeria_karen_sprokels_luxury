// 📁 RUTA: src/lib/tienda-ticket.ts   (ARCHIVO NUEVO)
// Arma los datos de la tienda para el ticket (hoja Configuración) con el QR que lleva a la tienda pública.
// Requiere: npm i qrcode  &&  npm i -D @types/qrcode
import 'server-only';
import QRCode from 'qrcode';
import { leerConfig, origenSitio, urlTienda } from './configuracion';
import type { TiendaTicket } from '@/types/proveedor';

const cacheQr = new Map<string, string>();

/** PNG en base64 (data URL) de cualquier texto o enlace. Se guarda en memoria para no regenerarlo. */
export async function qrDataUrl(texto: string): Promise<string> {
  const guardado = cacheQr.get(texto);
  if (guardado) return guardado;
  const png = await QRCode.toDataURL(texto, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 320,
    color: { dark: '#000000', light: '#ffffff' }, // negro puro: imprime nítido en térmica
  });
  cacheQr.set(texto, png);
  return png;
}

/** Datos de la tienda + QR del enlace público (/t/<slug>). Devuelve null si no se pudo leer la hoja. */
export async function leerTiendaTicket(): Promise<TiendaTicket | null> {
  try {
    const cfg = await leerConfig();
    const url = urlTienda(origenSitio(), cfg.slug);
    return {
      nombre: cfg.nombre || "Karen Sprockel's Luxury",
      encabezado: cfg.encabezado || '',
      nit: cfg.nit || '',
      telefono: cfg.telefono || '',
      correo: cfg.correo || '',
      direccion: cfg.direccion || '',
      instagram: cfg.instagram || '',
      logo: cfg.logo_url || '',
      url,
      qr: await qrDataUrl(url),
    };
  } catch (e) {
    console.error('[tienda-ticket]', e);
    return null;
  }
}