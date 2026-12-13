// 📁 RUTA: src/lib/apartados.ts   (REEMPLAZA TODO EL ARCHIVO)
// Lee y escribe la pestaña "Apartados" de Google Sheets (columnas A..R).
// Si la pestaña no existe, se crea sola con sus encabezados; si es la versión anterior (A..P),
// se agregan solos los encabezados "foto" y "pagos".
// La lista usa la caché de cache-hojas: lectura instantánea y cada escritura la invalida.

import 'server-only';
import { google, type sheets_v4 } from 'googleapis';
import { hojaSWR, invalidarHoja } from '@/lib/cache-hojas';

export const TAB = 'Apartados';

/** Clave de la caché y segundos que la lista se considera fresca (las escrituras invalidan al instante) */
const CLAVE_CACHE = 'apartados';
const FRESCO_SEG = 120;

/** Orden EXACTO de las columnas A..R de la pestaña (fila 1 = encabezados) */
export const COLS = [
  'id',           // A  APA-xxxxxx
  'fecha',        // B  ISO de cuando se separó
  'tienda',       // C
  'cliente',      // D
  'telefono',     // E
  'correo',       // F
  'pieza_id',     // G
  'pieza',        // H  nombre de la pieza
  'tamano',       // I
  'total',        // J  precio de la pieza (COP)
  'dias',         // K  días de separado (20–30)
  'vence',        // L  AAAA-MM-DD
  'nota',         // M  nota del CLIENTE
  'abonado',      // N  suma de los abonos (COP)
  'estado',       // O  solicitado | activo | entregado | cancelado
  'nota_interna', // P  nota INTERNA del joyero
  'foto',         // Q  URL de la foto de la pieza
  'pagos',        // R  historial de abonos (JSON)
] as const;

const ULTIMA = 'R';

export const ESTADOS_VALIDOS = ['solicitado', 'activo', 'entregado', 'cancelado'] as const;
export const DIAS_MIN = 20;
export const DIAS_MAX = 30;

export type Col = (typeof COLS)[number];
export type Apartado = Record<Col, string>;
export type Pago = { id: string; f: string; v: number; n: string };

/** Error de validación (se responde con 400 y el mensaje tal cual) */
export class ErrorApartado extends Error {}

/** Convierte el texto de la columna "pagos" en una lista segura */
export function leerPagos(raw: string): Pago[] {
  try {
    const a = JSON.parse(raw || '[]') as unknown;
    if (!Array.isArray(a)) return [];
    return a
      .filter((x): x is Pago => !!x && typeof x === 'object' && typeof (x as Pago).v === 'number')
      .map((x) => ({ id: String(x.id ?? ''), f: String(x.f ?? ''), v: x.v, n: String(x.n ?? '') }));
  } catch {
    return [];
  }
}

/* ─────────────────────────── Fechas (zona Colombia) ─────────────────────────── */

export const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

export function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/* ─────────────────────────── Credenciales ─────────────────────────── */

type Cred = { email: string; key: string; sheetId: string };
let credCache: Cred | null = null;

const limpiarLlave = (k: string) => k.trim().replace(/^"|"$/g, '').replace(/\\n/g, '\n');

function desdeFirebase(): { email: string; key: string } | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')) as {
      client_email?: string;
      private_key?: string;
    };
    if (!j.client_email || !j.private_key) return null;
    return { email: j.client_email, key: limpiarLlave(j.private_key) };
  } catch {
    return null;
  }
}

function credenciales(): Cred {
  if (credCache) return credCache;

  const sheetId = (process.env.GOOGLE_SHEET_ID ?? '').trim();
  if (!sheetId) throw new Error('Falta la variable de entorno GOOGLE_SHEET_ID');

  let email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? process.env.GOOGLE_CLIENT_EMAIL ?? '').trim();
  let key = limpiarLlave(process.env.GOOGLE_PRIVATE_KEY ?? '');

  if (!email || !key.includes('BEGIN PRIVATE KEY')) {
    const fb = desdeFirebase();
    if (fb) {
      email = fb.email;
      key = fb.key;
    }
  }

  if (!email) throw new Error('Falta GOOGLE_SERVICE_ACCOUNT_EMAIL (o FIREBASE_SERVICE_ACCOUNT válido)');
  if (!key.includes('BEGIN PRIVATE KEY')) {
    throw new Error('GOOGLE_PRIVATE_KEY no tiene el formato correcto (debe incluir -----BEGIN PRIVATE KEY-----)');
  }

  credCache = { email, key, sheetId };
  return credCache;
}

/* ─────────────────────────── Cliente de Sheets ─────────────────────────── */

let cliente: sheets_v4.Sheets | null = null;

function sheets(): sheets_v4.Sheets {
  if (cliente) return cliente;
  const { email, key } = credenciales();
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  cliente = google.sheets({ version: 'v4', auth });
  return cliente;
}

const SHEET_ID = () => credenciales().sheetId;
const RANGO = (desde: string) => `'${TAB}'!${desde}:${ULTIMA}`;

let pestanaLista: Promise<void> | null = null;

function asegurarPestana(s: sheets_v4.Sheets): Promise<void> {
  if (!pestanaLista) {
    pestanaLista = (async () => {
      const meta = await s.spreadsheets.get({ spreadsheetId: SHEET_ID(), fields: 'sheets.properties.title' });
      const existe = meta.data.sheets?.some((h) => h.properties?.title === TAB);
      if (!existe) {
        await s.spreadsheets.batchUpdate({
          spreadsheetId: SHEET_ID(),
          requestBody: { requests: [{ addSheet: { properties: { title: TAB } } }] },
        });
      }
      // Encabezados completos (también completa los nuevos "foto" y "pagos" en hojas anteriores)
      const h = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: `'${TAB}'!A1:${ULTIMA}1` });
      if ((h.data.values?.[0]?.length ?? 0) < COLS.length) {
        await s.spreadsheets.values.update({
          spreadsheetId: SHEET_ID(),
          range: `'${TAB}'!A1:${ULTIMA}1`,
          valueInputOption: 'RAW',
          requestBody: { values: [[...COLS]] },
        });
      }
    })().catch((e) => {
      pestanaLista = null;
      throw e;
    });
  }
  return pestanaLista;
}

/* ─────────────────────────── Conversión fila ↔ objeto ─────────────────────────── */

const filaAObjeto = (v: unknown[]): Apartado =>
  Object.fromEntries(COLS.map((c, i) => [c, String(v[i] ?? '')])) as Apartado;

const objetoAFila = (p: Apartado): string[] => COLS.map((c) => p[c] ?? '');

/** Ubica la fila de un apartado por su id (lectura directa: las escrituras necesitan la fila exacta) */
async function buscar(s: sheets_v4.Sheets, id: string): Promise<{ idx: number; fila: Apartado }> {
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  const filas = r.data.values ?? [];
  const idx = filas.findIndex((v) => v[0] === id);
  if (idx < 0) throw new ErrorApartado('Apartado no encontrado');
  return { idx, fila: filaAObjeto(filas[idx]) };
}

async function escribir(s: sheets_v4.Sheets, idx: number, fila: Apartado): Promise<void> {
  const n = idx + 2; // +1 por encabezado, +1 porque Sheets cuenta desde 1
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!A${n}:${ULTIMA}${n}`,
    valueInputOption: 'RAW',
    requestBody: { values: [objetoAFila(fila)] },
  });
  invalidarHoja(CLAVE_CACHE);
}

/** Lectura directa de todos los apartados, el más reciente primero */
async function leerTodosFresco(): Promise<Apartado[]> {
  const s = sheets();
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  return (r.data.values ?? []).map(filaAObjeto).filter((p) => p.id).reverse();
}

/* ─────────────────────────── API pública ─────────────────────────── */

export type NuevoApartado = {
  tienda?: string;
  cliente: string;
  telefono: string;
  correo?: string;
  pieza_id?: string;
  pieza: string;
  tamano?: string;
  total: number;
  dias: number;
  nota?: string;
  foto?: string;
};

export async function crearApartado(p: NuevoApartado): Promise<Apartado> {
  const s = sheets();
  await asegurarPestana(s);

  const hoy = hoyBogota();
  const fila: Apartado = {
    id: `APA-${crypto.randomUUID().slice(0, 6)}`,
    fecha: new Date().toISOString(),
    tienda: p.tienda ?? '',
    cliente: p.cliente,
    telefono: p.telefono,
    correo: p.correo ?? '',
    pieza_id: p.pieza_id ?? '',
    pieza: p.pieza,
    tamano: p.tamano ?? '',
    total: String(Math.round(p.total)),
    dias: String(p.dias),
    vence: sumarDias(hoy, p.dias),
    nota: p.nota ?? '',
    abonado: '0',
    estado: 'solicitado',
    nota_interna: '',
    foto: p.foto ?? '',
    pagos: '[]',
  };

  // 'RAW' guarda el texto tal cual: nada de lo que escriba el cliente se ejecuta como fórmula.
  await s.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: RANGO('A'),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });
  invalidarHoja(CLAVE_CACHE);

  return fila;
}

/**
 * Devuelve los apartados, el más reciente primero. Si pasas "tienda" filtra por ese valor.
 * Sale de la caché (instantáneo); si Google falla, entrega la última copia buena.
 */
export async function listarApartados(tienda?: string): Promise<Apartado[]> {
  const todas = await hojaSWR(CLAVE_CACHE, leerTodosFresco, { frescoSeg: FRESCO_SEG });
  return tienda ? todas.filter((p) => p.tienda === tienda) : todas;
}

/** Campos que el panel puede cambiar */
const EDITABLES = [
  'estado', 'vence', 'nota_interna',
  'cliente', 'telefono', 'correo', 'pieza', 'tamano', 'total', 'nota',
] as const;

/** Actualiza campos editables y devuelve el apartado ya guardado. */
export async function actualizarApartado(id: string, cambios: Partial<Apartado>): Promise<Apartado> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);
  for (const c of EDITABLES) {
    if (typeof cambios[c] === 'string') fila[c] = cambios[c] as string;
  }
  await escribir(s, idx, fila);
  return fila;
}

/** Registra un abono: lo suma al total abonado y lo deja en el historial de pagos. */
export async function registrarPago(id: string, monto: number, nota: string): Promise<Apartado> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);

  const valor = Math.round(monto);
  if (!Number.isFinite(valor) || valor <= 0) throw new ErrorApartado('El abono debe ser mayor a cero.');

  const total = Number(fila.total) || 0;
  const abonado = Number(fila.abonado) || 0;
  if (total > 0 && abonado + valor > total) {
    throw new ErrorApartado(`El abono supera el saldo pendiente ($${Math.max(0, total - abonado).toLocaleString('es-CO')}).`);
  }

  const pagos = leerPagos(fila.pagos);
  pagos.push({ id: crypto.randomUUID().slice(0, 6), f: new Date().toISOString(), v: valor, n: nota.slice(0, 120) });

  fila.pagos = JSON.stringify(pagos);
  fila.abonado = String(abonado + valor);
  if (fila.estado === 'solicitado') fila.estado = 'activo'; // con el primer abono queda separado

  await escribir(s, idx, fila);
  return fila;
}

/** Quita un abono del historial (y lo descuenta del total abonado). */
export async function quitarPago(id: string, pagoId: string): Promise<Apartado> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);

  const pagos = leerPagos(fila.pagos);
  const i = pagos.findIndex((p) => p.id === pagoId);
  if (i < 0) throw new ErrorApartado('No se encontró ese pago.');

  const [quitado] = pagos.splice(i, 1);
  fila.pagos = JSON.stringify(pagos);
  fila.abonado = String(Math.max(0, (Number(fila.abonado) || 0) - quitado.v));

  await escribir(s, idx, fila);
  return fila;
}

/** Elimina la fila del apartado de la hoja. */
export async function eliminarApartado(id: string): Promise<void> {
  const s = sheets();
  const { idx } = await buscar(s, id);
  const meta = await s.spreadsheets.get({ spreadsheetId: SHEET_ID(), fields: 'sheets.properties' });
  const hoja = meta.data.sheets?.find((h) => h.properties?.title === TAB)?.properties;
  if (hoja?.sheetId === undefined || hoja.sheetId === null) throw new Error('No se encontró la pestaña de apartados');

  await s.spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID(),
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: { sheetId: hoja.sheetId, dimension: 'ROWS', startIndex: idx + 1, endIndex: idx + 2 },
          },
        },
      ],
    },
  });
  invalidarHoja(CLAVE_CACHE);
}