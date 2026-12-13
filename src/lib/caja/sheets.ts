// 📁 RUTA: src/lib/caja/sheets.ts  (REEMPLAZA TODO EL ARCHIVO)
import { google, type sheets_v4 } from "googleapis";

const SHEET_ID = process.env.CAJA_SHEET_ID || process.env.GOOGLE_SHEET_ID || "";
const DURA = 15_000; // una lectura se reutiliza durante 15 segundos
let _client: sheets_v4.Sheets | null = null;
const cache = new Map<string, { hasta: number; datos: Promise<unknown[][]> }>();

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

/** Si Google responde que se superó la cuota, espera y vuelve a intentar */
async function conReintento<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const x = e as { code?: number; message?: string };
      const cuota = x.code === 429 || /quota|rate limit/i.test(x.message ?? "");
      if (!cuota || i >= 3) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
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

const escribir = (tab: string, range: string, values: unknown[][]) =>
  conReintento(() =>
    sheets().spreadsheets.values.update({
      spreadsheetId: SHEET_ID, range: `${tab}!${range}`, valueInputOption: "RAW", requestBody: { values },
    })
  );

/** Una sola petición por pestaña; la crea solo si no existe */
async function descargar(tab: string, headers: string[]): Promise<unknown[][]> {
  const pedir = () =>
    conReintento(() => sheets().spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `${tab}!A1:Z` }));
  let r;
  try {
    r = await pedir();
  } catch (e) {
    if (!/unable to parse range/i.test((e as Error).message)) throw e;
    await conReintento(() =>
      sheets().spreadsheets.batchUpdate({
        spreadsheetId: SHEET_ID,
        requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] },
      })
    );
    r = await pedir();
  }
  const filas = (r.data.values ?? []) as unknown[][];
  if (!filas[0]?.length) await escribir(tab, "A1", [headers]);
  return filas;
}

export async function leer(tab: string, headers: string[]): Promise<Fila[]> {
  let c = cache.get(tab);
  if (!c || c.hasta < Date.now()) {
    c = { hasta: Date.now() + DURA, datos: descargar(tab, headers) };
    cache.set(tab, c);
    c.datos.catch(() => cache.delete(tab));
  }
  return (await c.datos)
    .slice(1)
    .map((v, i) => {
      const o: Record<string, string | number> = { _row: i + 2 };
      headers.forEach((h, j) => (o[h] = v[j] != null ? String(v[j]) : ""));
      return o as Fila;
    })
    .filter((o) => headers.some((h) => o[h] !== ""));
}

const fila = (headers: string[], obj: Record<string, unknown>) =>
  headers.map((h) => (obj[h] ?? "") as string | number);

export async function agregar(tab: string, headers: string[], obj: Record<string, unknown>) {
  await leer(tab, headers); // asegura que la pestaña exista
  await conReintento(() =>
    sheets().spreadsheets.values.append({
      spreadsheetId: SHEET_ID, range: `${tab}!A1`, valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS", requestBody: { values: [fila(headers, obj)] },
    })
  );
  cache.delete(tab);
}

export async function actualizar(tab: string, headers: string[], n: number, obj: Record<string, unknown>) {
  await escribir(tab, `A${n}:${col(headers.length)}${n}`, [fila(headers, obj)]);
  cache.delete(tab);
}