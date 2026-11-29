// 📁 RUTA: src/lib/personalizados.ts   (REEMPLAZA TODO EL ARCHIVO)
// Lee y escribe la pestaña "Personalizados" de Google Sheets (columnas A..P).
// clase, correo, modo_entrega y direccion NO tienen columna propia: se guardan dentro de
// "tipo" e "idea" como texto legible y se recuperan al leer.
// Las solicitudes del TALLER llevan id con prefijo "TAL-" para diferenciarlas.
// Si la pestaña es de la versión anterior (A..N), se agregan solos los encabezados "precio" y "pago".

import { google, type sheets_v4 } from 'googleapis';

export const TAB = 'Personalizados';

/** Orden EXACTO de las columnas A..P de la pestaña (fila 1 = encabezados) */
export const COLS = [
  'id',          // A  (taller: TAL-xxxxxxxx)
  'fecha',       // B
  'tienda',      // C  slug de la tienda
  'cliente',     // D
  'telefono',    // E
  'tipo',        // F  joya o servicio (con prefijo "Taller ·" / "Reparación ·" / "Cotización general ·")
  'quilate',     // G
  'idea',        // H  descripción del cliente + correo, entrega y dirección
  'presupuesto', // I
  'foto',        // J  URL de la foto (Vercel Blob)
  'estado',      // K
  'nota',        // L  nota INTERNA del joyero
  'anticipo',    // M
  'entrega',     // N  fecha estimada de entrega (la define el joyero)
  'precio',      // O  precio acordado (COP) — lo pone el joyero al revisar el pedido
  'pago',        // P  sin_pago | anticipo | pagado
] as const;

const ULTIMA = 'P';

/**
 * Estados aceptados.
 * - Joyas / cotizaciones: nuevo → en_diseno → cotizado → en_fabricacion → listo → entregado
 * - Taller / reparación:  nuevo → cotizado → en_reparacion → listo → entregado
 */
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

/** Prefijo del id para las solicitudes del taller */
export const PREFIJO_TALLER = 'TAL-';

export type Col = (typeof COLS)[number];
/** Columnas de la hoja + campos derivados (se leen desde id/tipo/idea) */
export type Personalizado = Record<Col, string> & {
  clase: string;
  correo: string;
  modo_entrega: string;
  direccion: string;
};

/** Error de validación (se responde con 400 y el mensaje tal cual) */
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

/** Lee FIREBASE_SERVICE_ACCOUNT (JSON de la cuenta de servicio) como respaldo. */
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

/**
 * Prioridad: GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_CLIENT_EMAIL + GOOGLE_PRIVATE_KEY.
 * Si faltan o la llave está mal, usa FIREBASE_SERVICE_ACCOUNT.
 */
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

/** Crea la pestaña con encabezados si no existe y completa los encabezados nuevos (una vez por instancia). */
let pestanaLista: Promise<void> | null = null;

function asegurarPestana(s: sheets_v4.Sheets): Promise<void> {
  if (!pestanaLista) {
    pestanaLista = (async () => {
      // Una sola lectura: trae los encabezados; si la pestaña no existe, Sheets responde error y se crea.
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
      // Encabezados completos (también agrega "precio" y "pago" en hojas anteriores)
      if ((valores?.[0]?.length ?? 0) < COLS.length) {
        await s.spreadsheets.values.update({
          spreadsheetId: SHEET_ID(),
          range: `'${TAB}'!A1:${ULTIMA}1`,
          valueInputOption: 'RAW',
          requestBody: { values: [[...COLS]] },
        });
      }
    })().catch((e) => {
      pestanaLista = null; // reintenta en la próxima petición
      throw e;
    });
  }
  return pestanaLista;
}

/* ─────────────────────────── Caché de lectura (cuida la cuota de Google Sheets) ─────────────────────────── */
// Google limita las lecturas por minuto. Todas las lecturas de la hoja pasan por aquí:
// - se reutiliza la última lectura durante TTL_MS (varias pestañas del panel comparten la misma),
// - si varias peticiones llegan a la vez, comparten una sola lectura,
// - las escrituras actualizan la caché en memoria en lugar de volver a leer,
// - si Google responde "cuota excedida", se sirve la última lectura (hasta TTL_VIEJA_MS) en vez de fallar.
const TTL_MS = 15_000;
const TTL_VIEJA_MS = 120_000;
let cacheFilas: { t: number; filas: unknown[][] } | null = null;
let leyendo: Promise<unknown[][]> | null = null;

async function leerFilas(s: sheets_v4.Sheets): Promise<unknown[][]> {
  if (cacheFilas && Date.now() - cacheFilas.t < TTL_MS) return cacheFilas.filas;
  if (leyendo) return leyendo;
  leyendo = (async () => {
    try {
      await asegurarPestana(s);
      const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
      const filas = r.data.values ?? [];
      cacheFilas = { t: Date.now(), filas };
      return filas;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/quota|rate limit|429/i.test(msg) && cacheFilas && Date.now() - cacheFilas.t < TTL_VIEJA_MS) {
        return cacheFilas.filas;
      }
      throw e;
    }
  })().finally(() => {
    leyendo = null;
  });
  return leyendo;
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

/** Quita del texto de la solicitud las líneas que se guardan aparte (correo, entrega, dirección) */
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

/** Ubica la fila de un encargo por su id */
async function buscar(s: sheets_v4.Sheets, id: string): Promise<{ idx: number; fila: Record<Col, string> }> {
  const filas = await leerFilas(s);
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

  // 'RAW' guarda el texto tal cual: nada de lo que escriba el cliente se ejecuta como fórmula.
  await s.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: RANGO('A'),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });
  cacheFilas = null; // la lista cambió: la próxima lectura trae la hoja completa

  return filaAObjeto(objetoAFila(fila));
}

/** Devuelve los encargos, el más reciente primero. Si pasas "tienda" filtra por ese slug. */
export async function listarPersonalizados(tienda?: string): Promise<Personalizado[]> {
  const s = sheets();
  const filas = await leerFilas(s);
  const todas = filas.map(filaAObjeto).filter((p) => p.id);
  const filtradas = tienda ? todas.filter((p) => p.tienda === tienda) : todas;
  return filtradas.reverse();
}

/**
 * Actualiza solo los campos de gestión (estado, nota, anticipo, entrega, precio, pago).
 * Escribe únicamente las columnas K..P de la fila: así no pisa el resto de la fila
 * si alguien edita la hoja o entra otra solicitud mientras se guarda.
 */
export async function actualizarPersonalizado(id: string, cambios: Partial<Personalizado>): Promise<void> {
  const s = sheets();
  const { idx, fila } = await buscar(s, id);

  const nuevo: Record<Col, string> = { ...fila };
  for (const c of ['estado', 'nota', 'anticipo', 'entrega', 'precio', 'pago'] as const) {
    if (typeof cambios[c] === 'string') nuevo[c] = cambios[c] as string;
  }
  if (!nuevo.pago) nuevo.pago = 'sin_pago';

  const n = idx + 2; // +1 por encabezado, +1 porque Sheets cuenta desde 1
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!K${n}:P${n}`, // estado, nota, anticipo, entrega, precio, pago
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.estado, nuevo.nota, nuevo.anticipo, nuevo.entrega, nuevo.precio, nuevo.pago]] },
  });
  if (cacheFilas) cacheFilas.filas[idx] = objetoAFila(nuevo);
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

/** Corrige los datos del cliente y de la solicitud (columnas D..H) y devuelve el encargo guardado. */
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
    range: `'${TAB}'!D${n}:H${n}`, // cliente, telefono, tipo, quilate, idea
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.cliente, nuevo.telefono, nuevo.tipo, nuevo.quilate, nuevo.idea]] },
  });
  if (cacheFilas) cacheFilas.filas[idx] = objetoAFila(nuevo);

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
  cacheFilas = null; // las filas se corrieron: se vuelve a leer
}