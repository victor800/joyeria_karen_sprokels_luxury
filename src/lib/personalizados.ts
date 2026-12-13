// 📁 RUTA: src/lib/personalizados.ts   (REEMPLAZA TODO EL ARCHIVO)
// Lee y escribe la pestaña "Personalizados" de Google Sheets (columnas A..P).
// clase, correo, modo_entrega y direccion NO tienen columna propia: se guardan dentro de
// "tipo" e "idea" como texto legible y se recuperan al leer.
// Las solicitudes del TALLER llevan id con prefijo "TAL-" para diferenciarlas.
// La lista sale de la caché compartida (cache-hojas); cada escritura la invalida.

import 'server-only';
import { google, type sheets_v4 } from 'googleapis';
import { hojaSWR, invalidarHoja, HOJAS } from '@/lib/cache-hojas';

export const TAB = 'Personalizados';

export const COLS = [
  'id',          // A  (taller: TAL-xxxxxxxx)
  'fecha',       // B
  'tienda',      // C
  'cliente',     // D
  'telefono',    // E
  'tipo',        // F
  'quilate',     // G
  'idea',        // H
  'presupuesto', // I
  'foto',        // J
  'estado',      // K
  'nota',        // L
  'anticipo',    // M
  'entrega',     // N
  'precio',      // O
  'pago',        // P
] as const;

const ULTIMA = 'P';

export const ESTADOS_VALIDOS = [
  'nuevo',
  'en_diseno',
  'cotizado',
  'en_fabricacion',
  'en_reparacion',
  'listo',
  'entregado',
] as const;
export const ESTADOS_PAGO = ['sin_pago', 'anticipo', 'pagado'] as const;
export const CLASES_VALIDAS = ['personalizado', 'reparacion', 'general', 'taller'] as const;
export const MODOS_ENTREGA = ['tienda', 'domicilio', 'envio'] as const;

export const PREFIJO_TALLER = 'TAL-';

export type Col = (typeof COLS)[number];
export type Personalizado = Record<Col, string> & {
  clase: string;
  correo: string;
  modo_entrega: string;
  direccion: string;
};

export class ErrorPersonalizado extends Error {}

const PREFIJO_CLASE: Record<string, string> = {
  taller: 'Taller',
  reparacion: 'Reparación',
  general: 'Cotización general',
};

const ETIQUETA_MODO: Record<string, string> = {
  tienda: 'La lleva a la tienda',
  domicilio: 'Recoger a domicilio',
  envio: 'La envía por mensajería',
};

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
      let valores: unknown[][] | null | undefined;
      try {
        const h = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: `'${TAB}'!A1:${ULTIMA}1` });
        valores = h.data.values;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!/unable to parse range|not found/i.test(msg)) throw e;
        await s.spreadsheets.batchUpdate({
          spreadsheetId: SHEET_ID(),
          requestBody: { requests: [{ addSheet: { properties: { title: TAB } } }] },
        });
      }
      if ((valores?.[0]?.length ?? 0) < COLS.length) {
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

/* ─────────────────────────── Lectura ─────────────────────────── */

/** Lectura directa de Google (sin caché). La usan la caché compartida y las escrituras. */
async function leerFilasFresco(s: sheets_v4.Sheets): Promise<unknown[][]> {
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  return r.data.values ?? [];
}

/* ─────────────────────────── Conversión fila ↔ objeto ─────────────────────────── */

function claseDesde(id: string, tipo: string): string {
  if (id.toUpperCase().startsWith(PREFIJO_TALLER) || tipo.startsWith(PREFIJO_CLASE.taller)) return 'taller';
  if (tipo.startsWith(PREFIJO_CLASE.reparacion)) return 'reparacion';
  if (tipo.startsWith(PREFIJO_CLASE.general)) return 'general';
  return 'personalizado';
}

function linea(idea: string, etiqueta: string): string {
  const m = idea.match(new RegExp(`^${etiqueta}: (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

export function sinExtras(idea: string): string {
  return idea
    .split('\n')
    .filter((l) => !/^(Correo|Entrega|Dirección): /.test(l))
    .join('\n')
    .trim();
}

function filaAObjeto(v: unknown[]): Personalizado {
  const base = Object.fromEntries(COLS.map((c, i) => [c, String(v[i] ?? '')])) as Record<Col, string>;
  const modoTxt = linea(base.idea, 'Entrega');
  const modo = Object.entries(ETIQUETA_MODO).find(([, t]) => t === modoTxt)?.[0] ?? '';
  return {
    ...base,
    clase: claseDesde(base.id, base.tipo),
    correo: linea(base.idea, 'Correo'),
    modo_entrega: modo,
    direccion: linea(base.idea, 'Dirección'),
  };
}

function objetoAFila(p: Record<Col, string>): string[] {
  return COLS.map((c) => p[c] ?? '');
}

function armarTipo(clase: string, tipoBase: string): string {
  const prefijo = PREFIJO_CLASE[clase];
  const t = tipoBase.trim();
  return prefijo ? (t ? `${prefijo} · ${t}` : prefijo) : t;
}

function armarIdea(texto: string, p: { correo?: string; modo_entrega?: string; direccion?: string }): string {
  const extras = [
    p.correo ? `Correo: ${p.correo}` : '',
    p.modo_entrega ? `Entrega: ${ETIQUETA_MODO[p.modo_entrega] ?? p.modo_entrega}` : '',
    p.direccion ? `Dirección: ${p.direccion}` : '',
  ].filter(Boolean);
  return [texto.trim(), extras.join('\n')].filter(Boolean).join('\n\n');
}

/** Ubica la fila de un encargo por su id (lectura directa: necesita la fila exacta, nunca una copia vieja) */
async function buscar(s: sheets_v4.Sheets, id: string): Promise<{ idx: number; fila: Record<Col, string> }> {
  const filas = await leerFilasFresco(s);
  const idx = filas.findIndex((v) => v[0] === id);
  if (idx < 0) throw new ErrorPersonalizado('Encargo no encontrado');
  const fila = Object.fromEntries(COLS.map((c, i) => [c, String(filas[idx][i] ?? '')])) as Record<Col, string>;
  return { idx, fila };
}

/* ─────────────────────────── API pública ─────────────────────────── */

export async function crearPersonalizado(p: Partial<Personalizado>): Promise<Personalizado> {
  const s = sheets();
  await asegurarPestana(s);

  const clase = p.clase && (CLASES_VALIDAS as readonly string[]).includes(p.clase) ? p.clase : 'personalizado';
  const tipo = armarTipo(clase, p.tipo ?? '');
  const idea = armarIdea(p.idea ?? '', p);

  const base = crypto.randomUUID().slice(0, 8);
  const fila: Record<Col, string> = {
    id: clase === 'taller' ? `${PREFIJO_TALLER}${base}` : base,
    fecha: new Date().toISOString(),
    tienda: p.tienda ?? '',
    cliente: p.cliente ?? '',
    telefono: p.telefono ?? '',
    tipo,
    quilate: p.quilate ?? '',
    idea,
    presupuesto: p.presupuesto ?? '',
    foto: p.foto ?? '',
    estado: 'nuevo',
    nota: '',
    anticipo: '',
    entrega: '',
    precio: '',
    pago: 'sin_pago',
  };

  await s.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: RANGO('A'),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });
  invalidarHoja(HOJAS.personalizados);

  return filaAObjeto(objetoAFila(fila));
}

/** Devuelve los encargos, el más reciente primero. Sale de la caché compartida. */
export async function listarPersonalizados(tienda?: string): Promise<Personalizado[]> {
  const filas = await hojaSWR(HOJAS.personalizados, () => leerFilasFresco(sheets()));
  const todas = filas.map(filaAObjeto).filter((p) => p.id);
  const filtradas = tienda ? todas.filter((p) => p.tienda === tienda) : todas;
  return filtradas.reverse();
}

/** Actualiza solo los campos de gestión (columnas K..P). */
export async function actualizarPersonalizado(id: string, cambios: Partial<Personalizado>): Promise<void> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);

  const nuevo: Record<Col, string> = { ...fila };
  for (const c of ['estado', 'nota', 'anticipo', 'entrega', 'precio', 'pago'] as const) {
    if (typeof cambios[c] === 'string') nuevo[c] = cambios[c] as string;
  }
  if (!nuevo.pago) nuevo.pago = 'sin_pago';

  const n = idx + 2;
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!K${n}:P${n}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.estado, nuevo.nota, nuevo.anticipo, nuevo.entrega, nuevo.precio, nuevo.pago]] },
  });
  invalidarHoja(HOJAS.personalizados);
}

export type EdicionPersonalizado = {
  cliente: string;
  telefono: string;
  correo: string;
  tipo: string;
  quilate: string;
  idea: string;
  modo_entrega: string;
  direccion: string;
};

/** Corrige los datos del cliente y de la solicitud (columnas D..H). */
export async function editarPersonalizado(id: string, d: EdicionPersonalizado): Promise<Personalizado> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);

  const clase = claseDesde(fila.id, fila.tipo);
  const nuevo: Record<Col, string> = {
    ...fila,
    cliente: d.cliente,
    telefono: d.telefono,
    tipo: armarTipo(clase, d.tipo),
    quilate: d.quilate,
    idea: armarIdea(sinExtras(d.idea), {
      correo: d.correo,
      modo_entrega: d.modo_entrega,
      direccion: d.modo_entrega === 'tienda' ? '' : d.direccion,
    }),
  };

  const n = idx + 2;
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!D${n}:H${n}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.cliente, nuevo.telefono, nuevo.tipo, nuevo.quilate, nuevo.idea]] },
  });
  invalidarHoja(HOJAS.personalizados);

  return filaAObjeto(objetoAFila(nuevo));
}

/** Elimina la fila del encargo de la hoja. */
export async function eliminarPersonalizado(id: string): Promise<void> {
  const s = sheets();
  const { idx } = await buscar(s, id);
  const meta = await s.spreadsheets.get({ spreadsheetId: SHEET_ID(), fields: 'sheets.properties' });
  const hoja = meta.data.sheets?.find((h) => h.properties?.title === TAB)?.properties;
  if (hoja?.sheetId === undefined || hoja.sheetId === null) throw new Error('No se encontró la pestaña de personalizados');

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
  invalidarHoja(HOJAS.personalizados);
}