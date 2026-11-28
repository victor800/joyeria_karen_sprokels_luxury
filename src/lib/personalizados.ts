// 📁 RUTA: src/lib/personalizados.ts   (REEMPLAZA TODO EL ARCHIVO)
// Lee y escribe la pestaña "Personalizados" de Google Sheets (columnas A..N).
// clase, correo, modo_entrega y direccion NO tienen columna propia: se guardan dentro de
// "tipo" e "idea" como texto legible y se recuperan al leer.
// Las solicitudes del TALLER llevan id con prefijo "TAL-" para diferenciarlas.

import { google, type sheets_v4 } from 'googleapis';

export const TAB = 'Personalizados';

/** Orden EXACTO de las columnas A..N de la pestaña (fila 1 = encabezados) */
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
] as const;

const ULTIMA = 'N';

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

/** Crea la pestaña con encabezados si no existe (una sola vez por instancia). */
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
      pestanaLista = null; // reintenta en la próxima petición
      throw e;
    });
  }
  return pestanaLista;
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

/* ─────────────────────────── API pública ─────────────────────────── */

export async function crearPersonalizado(p: Partial<Personalizado>): Promise<Personalizado> {
  const s = sheets();
  await asegurarPestana(s);

  const clase = p.clase && (CLASES_VALIDAS as readonly string[]).includes(p.clase) ? p.clase : 'personalizado';
  const prefijo = PREFIJO_CLASE[clase];
  const tipoBase = (p.tipo ?? '').trim();
  const tipo = prefijo ? (tipoBase ? `${prefijo} · ${tipoBase}` : prefijo) : tipoBase;

  const extras = [
    p.correo ? `Correo: ${p.correo}` : '',
    p.modo_entrega ? `Entrega: ${ETIQUETA_MODO[p.modo_entrega] ?? p.modo_entrega}` : '',
    p.direccion ? `Dirección: ${p.direccion}` : '',
  ].filter(Boolean);
  const idea = [(p.idea ?? '').trim(), extras.join('\n')].filter(Boolean).join('\n\n');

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
  };

  // 'RAW' guarda el texto tal cual: nada de lo que escriba el cliente se ejecuta como fórmula.
  await s.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: RANGO('A'),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });

  return filaAObjeto(objetoAFila(fila));
}

/** Devuelve los encargos, el más reciente primero. Si pasas "tienda" filtra por ese slug. */
export async function listarPersonalizados(tienda?: string): Promise<Personalizado[]> {
  const s = sheets();
  await asegurarPestana(s);
  const r = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO('A2') });
  const todas = (r.data.values ?? []).map(filaAObjeto).filter((p) => p.id);
  const filtradas = tienda ? todas.filter((p) => p.tienda === tienda) : todas;
  return filtradas.reverse();
}

/**
 * Actualiza solo los campos editables (estado, nota, anticipo, entrega).
 * Escribe únicamente las columnas K..N de la fila: así no pisa el resto de la fila
 * si alguien edita la hoja o entra otra solicitud mientras se guarda.
 */
export async function actualizarPersonalizado(id: string, cambios: Partial<Personalizado>): Promise<void> {
  const s = sheets();
  await asegurarPestana(s);

  // Solo se lee la columna A para ubicar la fila (más rápido que leer toda la hoja)
  const r = await s.spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!A2:N`,
  });
  const filas = r.data.values ?? [];
  const idx = filas.findIndex((v) => v[0] === id);
  if (idx < 0) throw new Error('Encargo no encontrado');

  const actual = Object.fromEntries(COLS.map((c, i) => [c, String(filas[idx][i] ?? '')])) as Record<Col, string>;
  const nuevo: Record<Col, string> = { ...actual };
  for (const c of ['estado', 'nota', 'anticipo', 'entrega'] as const) {
    if (typeof cambios[c] === 'string') nuevo[c] = cambios[c] as string;
  }

  const n = idx + 2; // +1 por encabezado, +1 porque Sheets cuenta desde 1
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${TAB}'!K${n}:N${n}`, // estado, nota, anticipo, entrega
    valueInputOption: 'RAW',
    requestBody: { values: [[nuevo.estado, nuevo.nota, nuevo.anticipo, nuevo.entrega]] },
  });
}