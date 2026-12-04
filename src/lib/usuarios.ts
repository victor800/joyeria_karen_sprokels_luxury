// 📁 RUTA: src/lib/usuarios.ts   (REEMPLAZA TODO EL ARCHIVO)
// Correos autorizados para iniciar sesión. Viven en la hoja Configuración, columnas D:I
// (las columnas A:B siguen siendo la configuración de siempre y no se tocan).
import 'server-only';
import { hojas, SHEET_ID, HOJA_CONFIG, asegurarPestana } from './google-sheets';

/** Error con mensaje seguro para mostrar al usuario */
export class ErrorUsuario extends Error {}

export type Usuario = {
  fila: number;
  correo: string;
  activo: boolean;
  rol: string;
  nombre: string;
  creado: string;
  ultimoAcceso: string;
};

const ENCABEZADO = ['correo_autorizado', 'estado', 'rol', 'nombre', 'creado', 'ultimo_acceso'];
const RANGO = `${HOJA_CONFIG}!D:I`;

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();

/* ── Correos de Vercel (siguen valiendo igual). Acepta varios separados por coma. ── */
const NOMBRES_ENV = ['ADMIN_EMAILS', 'ADMIN_EMAIL', 'ALLOWED_EMAILS', 'CORREOS_AUTORIZADOS', 'NEXT_PUBLIC_ADMIN_EMAIL'];

export function correosDeVercel(): string[] {
  const out = new Set<string>();
  for (const n of NOMBRES_ENV) {
    for (const c of (process.env[n] ?? '').split(/[,;\s]+/)) {
      const x = norm(c);
      if (x.includes('@')) out.add(x);
    }
  }
  return [...out];
}

/* ── Caché corta SOLO para comprobar el acceso (la pantalla de usuarios siempre lee fresco) ── */
const VIDA_CACHE_MS = 30_000;
let cache: { en: number; datos: Usuario[] } | null = null;
const invalidar = () => { cache = null; };

/** Lee D:I; si no tiene encabezado lo crea */
async function leerCruda(): Promise<string[][]> {
  const api = hojas();
  const leer = () => api.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: RANGO });
  let res;
  try {
    res = await leer();
  } catch {
    await asegurarPestana(HOJA_CONFIG);
    res = await leer();
  }
  const filas = (res.data.values ?? []) as string[][];
  if (norm(filas[0]?.[0]) !== 'correo_autorizado') {
    await api.spreadsheets.values.update({
      spreadsheetId: SHEET_ID(),
      range: `${HOJA_CONFIG}!D1`,
      valueInputOption: 'RAW',
      requestBody: { values: [ENCABEZADO] },
    });
    if (filas.length) filas[0] = ENCABEZADO;
    else filas.push(ENCABEZADO);
  }
  return filas;
}

/** fresco = true lee la hoja siempre; false puede usar la copia de hasta 30 s */
export async function listarUsuarios(fresco = true): Promise<Usuario[]> {
  if (!fresco && cache && Date.now() - cache.en < VIDA_CACHE_MS) return cache.datos;
  const filas = await leerCruda();
  const out: Usuario[] = [];
  filas.forEach((f, i) => {
    if (i === 0 || !norm(f?.[0])) return;
    out.push({
      fila: i + 1,
      correo: norm(f[0]),
      activo: norm(f[1]) === 'true',
      rol: String(f[2] ?? '').trim() || 'Vendedor',
      nombre: String(f[3] ?? '').trim(),
      creado: String(f[4] ?? ''),
      ultimoAcceso: String(f[5] ?? ''),
    });
  });
  cache = { en: Date.now(), datos: out };
  return out;
}

async function poner(rango: string, valor: string) {
  await hojas().spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `${HOJA_CONFIG}!${rango}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[valor]] },
  });
}

async function filaDe(correo: string) {
  const c = norm(correo);
  const u = (await listarUsuarios(true)).find((x) => x.correo === c);
  if (!u) throw new ErrorUsuario('No se encontró ese usuario. Actualiza la lista.');
  return u.fila;
}

export async function crearUsuario(d: { correo: string; rol: string; nombre: string }) {
  const c = norm(d.correo);
  if (correosDeVercel().includes(c)) throw new ErrorUsuario('Ese correo ya es administrador principal.');
  const filas = await leerCruda();
  if (filas.some((f, i) => i > 0 && norm(f?.[0]) === c)) throw new ErrorUsuario('Ese correo ya está en la lista. Edítalo en la tabla.');
  // Usa el primer hueco (filas borradas) o la siguiente fila libre
  const hueco = filas.findIndex((f, i) => i > 0 && !norm(f?.[0]));
  const fila = (hueco === -1 ? filas.length : hueco) + 1;
  await hojas().spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `${HOJA_CONFIG}!D${fila}:I${fila}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[c, 'TRUE', d.rol, d.nombre, new Date().toISOString(), '']] },
  });
  invalidar();
}

export async function cambiarRol(correo: string, rol: string) {
  await poner(`F${await filaDe(correo)}`, rol);
  invalidar();
}

export async function cambiarEstado(correo: string, activo: boolean) {
  await poner(`E${await filaDe(correo)}`, activo ? 'TRUE' : 'FALSE');
  invalidar();
}

export async function eliminarUsuario(correo: string) {
  const fila = await filaDe(correo);
  await hojas().spreadsheets.values.clear({ spreadsheetId: SHEET_ID(), range: `${HOJA_CONFIG}!D${fila}:I${fila}` });
  invalidar();
}

/** ¿Este correo puede entrar? (Vercel O la hoja con estado TRUE). Si la hoja falla, NO deja entrar a los de la hoja. */
export async function correoAutorizado(correo: string): Promise<{ ok: boolean; rol?: string; origen?: 'vercel' | 'hoja' }> {
  const c = norm(correo);
  if (!c) return { ok: false };
  if (correosDeVercel().includes(c)) return { ok: true, rol: 'Administrador', origen: 'vercel' };
  try {
    const u = (await listarUsuarios(false)).find((x) => x.correo === c);
    if (u?.activo) return { ok: true, rol: u.rol, origen: 'hoja' };
  } catch (e) {
    console.error('correoAutorizado', e);
  }
  return { ok: false };
}

/**
 * Guarda la fecha del último acceso (columna I).
 * Si el correo es de Vercel y aún no tiene fila en la hoja, la crea.
 * No rompe el login si falla (el error queda en los logs).
 */
export async function registrarAcceso(correo: string) {
  const c = norm(correo);
  if (!c) return;
  const ahora = new Date().toISOString();
  try {
    const filas = await leerCruda();
    const i = filas.findIndex((f, k) => k > 0 && norm(f?.[0]) === c);
    if (i !== -1) {
      await poner(`I${i + 1}`, ahora);
    } else {
      const hueco = filas.findIndex((f, k) => k > 0 && !norm(f?.[0]));
      const fila = (hueco === -1 ? filas.length : hueco) + 1;
      const rol = correosDeVercel().includes(c) ? 'Administrador' : 'Vendedor';
      await hojas().spreadsheets.values.update({
        spreadsheetId: SHEET_ID(),
        range: `${HOJA_CONFIG}!D${fila}:I${fila}`,
        valueInputOption: 'RAW',
        requestBody: { values: [[c, 'TRUE', rol, '', ahora, ahora]] },
      });
    }
    invalidar();
  } catch (e) {
    console.error('registrarAcceso', e);
  }
}