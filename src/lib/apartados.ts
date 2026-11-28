// 📁 RUTA: src/lib/apartados.ts   (ARCHIVO NUEVO)
// Lee y escribe la pestaña "Apartados" de Google Sheets (columnas A..P).
// Si la pestaña no existe, se crea sola con sus encabezados.

import { google, type sheets_v4 } from 'googleapis';

export const TAB = 'Apartados';

/** Orden EXACTO de las columnas A..P de la pestaña (fila 1 = encabezados) */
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
  'abonado',      // N  lo que ha abonado (COP)
  'estado',       // O  solicitado | activo | entregado | cancelado
  'nota_interna', // P  nota INTERNA del joyero
] as const;

const ULTIMA = 'P';

export const ESTADOS_VALIDOS = ['solicitado', 'activo', 'entregado', 'cancelado'] as const;
export const DIAS_MIN = 20;
export const DIAS_MAX = 30;

export type Col = (typeof COLS)[number];
export type Apartado = Record<Col, string>;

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
      if (existe) return;
      await s.spreadsheets.batchUpdate({
        spreadsheetId: SHEET_ID(),
        requestBody: { requests: [{ addSheet: { properties: { title: TAB } } }] },
      });
      await s.spreadsheets.values.update({
        spreadsheetId: SHEET_ID(),
        range: `'${TAB}'!A1:${ULTIMA}1`,
        valueInputOption: 'RAW',
        requestBody: { values: [[...COLS]] },
      });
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
  };

  // 'RAW' guarda el texto tal cual: nada de lo que escriba el cliente se ejecuta como fórmula.
  await s.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: RANGO('A'),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });

  return fila;
}

/** Devuelve los apartados, el más reciente primero. Si pasas "tienda" filtra por ese valor. */
export async function listarApartados(tienda?: string): Promise<Apartado[]> {
  const s = sheets();
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  const todas = (r.data.values ?? []).map(filaAObjeto).filter((p) => p.id);
  const filtradas = tienda ? todas.filter((p) => p.tienda === tienda) : todas;
  return filtradas.reverse();
}

/** Actualiza solo campos editables: vence, abonado, estado y nota_interna (columnas L..P). */
export async function actualizarApartado(id: string, cambios: Partial<Apartado>): Promise<void> {
  const s = sheets();
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  const filas = r.data.values ?? [];
  const idx = filas.findIndex((v) => v[0] === id);
  if (idx < 0) throw new Error('Apartado no encontrado');

  const nuevo = filaAObjeto(filas[idx]);
  for (const c of ['vence', 'abonado', 'estado', 'nota_interna'] as const) {
    if (typeof cambios[c] === 'string') nuevo[c] = cambios[c] as string;
  }

  const n = idx + 2; // +1 por encabezado, +1 porque Sheets cuenta desde 1
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!L${n}:P${n}`, // vence, nota (cliente, sin cambio), abonado, estado, nota_interna
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.vence, nuevo.nota, nuevo.abonado, nuevo.estado, nuevo.nota_interna]] },
  });
}