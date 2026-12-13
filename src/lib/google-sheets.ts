// 📁 RUTA: src/lib/google-sheets.ts   (REEMPLAZA TODO EL ARCHIVO)
import 'server-only';
import { google } from 'googleapis';

export const HOJA_CONFIG = 'Configuracion';

function auth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!email || !key || !process.env.GOOGLE_SHEET_ID) {
    throw new Error('Faltan variables de entorno de Google Sheets');
  }
  return new google.auth.JWT({
    email,
    key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

let cliente: ReturnType<typeof google.sheets> | null = null;

/** Reutiliza el cliente para no autenticarse en cada lectura */
export function hojas() {
  return (cliente ??= google.sheets({ version: 'v4', auth: auth() }));
}

export const SHEET_ID = () => process.env.GOOGLE_SHEET_ID as string;

const pestanasListas = new Map<string, Promise<void>>();

async function crearPestanaSiFalta(nombre: string) {
  const api = hojas();
  const { data } = await api.spreadsheets.get({
    spreadsheetId: SHEET_ID(),
    fields: 'sheets.properties.title',
  });
  const existe = data.sheets?.some((s) => s.properties?.title === nombre);
  if (!existe) {
    await api.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID(),
      requestBody: { requests: [{ addSheet: { properties: { title: nombre } } }] },
    });
  }
}

/** Crea la pestaña si no existe (se verifica una sola vez por instancia) */
export function asegurarPestana(nombre: string): Promise<void> {
  let p = pestanasListas.get(nombre);
  if (!p) {
    p = crearPestanaSiFalta(nombre).catch((e) => {
      pestanasListas.delete(nombre); // si falló, se reintenta la próxima vez
      throw e;
    });
    pestanasListas.set(nombre, p);
  }
  return p;
}