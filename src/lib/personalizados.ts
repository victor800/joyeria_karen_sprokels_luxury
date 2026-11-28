// 📁 RUTA: src/lib/personalizados.ts
// Lee y escribe la pestaña "Personalizados" de Google Sheets.
// Si ya tienes un helper de Sheets en src/lib/hans.ts, puedes reemplazar solo la función sheets().

import { google } from 'googleapis';

export const TAB = 'Personalizados';

/** Orden EXACTO de las columnas A..R de la pestaña (fila 1 = encabezados) */
export const COLS = [
  'id',            // A
  'fecha',         // B
  'tienda',        // C  slug de la tienda
  'cliente',       // D
  'telefono',      // E
  'tipo',          // F  joya (Anillo, Cadena…) o servicio (Soldadura…)
  'quilate',       // G
  'idea',          // H  descripción del cliente
  'presupuesto',   // I
  'foto',          // J  URL de la foto (Vercel Blob)
  'estado',        // K
  'nota',          // L  nota INTERNA del joyero
  'anticipo',      // M
  'entrega',       // N  fecha estimada de entrega (la define el joyero)
  'clase',         // O  personalizado | reparacion | general
  'correo',        // P
  'modo_entrega',  // Q  tienda | domicilio | envio (cómo entrega el cliente la pieza)
  'direccion',     // R
] as const;

const ULTIMA = 'R';

export type Col = (typeof COLS)[number];
export type Personalizado = Record<Col, string>;

export const ESTADOS_VALIDOS = ['nuevo', 'en_diseno', 'cotizado', 'en_fabricacion', 'listo', 'entregado'] as const;
export const CLASES_VALIDAS = ['personalizado', 'reparacion', 'general'] as const;
export const MODOS_ENTREGA = ['tienda', 'domicilio', 'envio'] as const;

function sheets() {
  const email = process.env.GOOGLE_CLIENT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!email || !key || !process.env.GOOGLE_SHEET_ID) {
    throw new Error('Faltan variables GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY o GOOGLE_SHEET_ID');
  }
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

const SHEET_ID = () => process.env.GOOGLE_SHEET_ID as string;

function filaAObjeto(v: unknown[]): Personalizado {
  return Object.fromEntries(COLS.map((c, i) => [c, String(v[i] ?? '')])) as Personalizado;
}

function objetoAFila(p: Personalizado): string[] {
  return COLS.map((c) => p[c] ?? '');
}

export async function crearPersonalizado(p: Partial<Personalizado>): Promise<Personalizado> {
  const fila: Personalizado = {
    id: crypto.randomUUID().slice(0, 8),
    fecha: new Date().toISOString(),
    tienda: '',
    cliente: '',
    telefono: '',
    tipo: '',
    quilate: '',
    idea: '',
    presupuesto: '',
    foto: '',
    estado: 'nuevo',
    nota: '',
    anticipo: '',
    entrega: '',
    clase: 'personalizado',
    correo: '',
    modo_entrega: '',
    direccion: '',
    ...p,
  };

  // valueInputOption 'RAW' guarda el texto tal cual: nada de lo que escriba el cliente se ejecuta como fórmula.
  await sheets().spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: `${TAB}!A:${ULTIMA}`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [objetoAFila(fila)] },
  });

  return fila;
}

/** Devuelve los encargos, el más reciente primero. Si pasas "tienda" filtra por ese slug. */
export async function listarPersonalizados(tienda?: string): Promise<Personalizado[]> {
  const r = await sheets().spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `${TAB}!A2:${ULTIMA}`,
  });
  const todas = (r.data.values ?? []).map(filaAObjeto).filter((p) => p.id);
  // Filas viejas (de antes de agregar la columna "clase") cuentan como "personalizado"
  const conClase = todas.map((p) => (p.clase ? p : { ...p, clase: 'personalizado' }));
  const filtradas = tienda ? conClase.filter((p) => p.tienda === tienda) : conClase;
  return filtradas.reverse();
}

/** Actualiza solo los campos que le pases (estado, nota, anticipo, entrega...) */
export async function actualizarPersonalizado(id: string, cambios: Partial<Personalizado>): Promise<void> {
  const s = sheets();
  const r = await s.spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `${TAB}!A2:${ULTIMA}`,
  });
  const filas = r.data.values ?? [];
  const idx = filas.findIndex((v) => v[0] === id);
  if (idx < 0) throw new Error('Encargo no encontrado');

  const actual = filaAObjeto(filas[idx]);
  const nuevo: Personalizado = { ...actual, ...cambios, id: actual.id, fecha: actual.fecha };

  const n = idx + 2; // +1 por encabezado, +1 porque Sheets cuenta desde 1
  await s.spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `${TAB}!A${n}:${ULTIMA}${n}`,
    valueInputOption: 'RAW',
    requestBody: { values: [objetoAFila(nuevo)] },
  });
}