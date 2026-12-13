/**
 * Adaptador mínimo de Google Sheets para Caja.
 * Si en src/lib/hans.ts ya tienes un helper de Sheets, puedes reescribir
 * SOLO este archivo para usarlo: el resto de Caja solo usa leer/agregar/actualizar.
 *
 * Variables de entorno: GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY y
 * CAJA_SHEET_ID (o GOOGLE_SHEET_ID). Requiere: npm i googleapis
 */
import { google, type sheets_v4 } from "googleapis";

const SHEET_ID = process.env.CAJA_SHEET_ID || process.env.GOOGLE_SHEET_ID || "";
let _client: sheets_v4.Sheets | null = null;
const listas = new Set<string>();

export type Fila = Record<string, string> & { _row: number };

function sheets(): sheets_v4.Sheets {
  if (_client) return _client;
  const auth = new google.auth.JWT({
   email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  _client = google.sheets({ version: "v4", auth });
  return _client;
}

function col(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

async function asegurarHoja(tab: string, headers: string[]) {
  if (listas.has(tab)) return;
  const s = sheets();
  const meta = await s.spreadsheets.get({
    spreadsheetId: SHEET_ID,
    fields: "sheets.properties.title",
  });
  const existe = meta.data.sheets?.some((x) => x.properties?.title === tab);
  if (!existe) {
    await s.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] },
    });
  }
  const head = await s.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${tab}!1:1`,
  });
  if (!head.data.values?.[0]?.length) {
    await s.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: `${tab}!A1`,
      valueInputOption: "RAW",
      requestBody: { values: [headers] },
    });
  }
  listas.add(tab);
}

export async function leer(tab: string, headers: string[]): Promise<Fila[]> {
  await asegurarHoja(tab, headers);
  const r = await sheets().spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${tab}!A2:${col(headers.length)}`,
  });
  return (r.data.values || [])
    .map((v, i) => {
      const o: Record<string, string | number> = { _row: i + 2 };
      headers.forEach((h, j) => (o[h] = v[j] != null ? String(v[j]) : ""));
      return o as Fila;
    })
    .filter((o) => headers.some((h) => o[h] !== ""));
}

export async function agregar(tab: string, headers: string[], obj: Record<string, unknown>) {
  await asegurarHoja(tab, headers);
  await sheets().spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${tab}!A1`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [headers.map((h) => (obj[h] ?? "") as string | number)] },
  });
}

export async function actualizar(
  tab: string,
  headers: string[],
  fila: number,
  obj: Record<string, unknown>
) {
  await asegurarHoja(tab, headers);
  await sheets().spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range: `${tab}!A${fila}:${col(headers.length)}${fila}`,
    valueInputOption: "RAW",
    requestBody: { values: [headers.map((h) => (obj[h] ?? "") as string | number)] },
  });
}