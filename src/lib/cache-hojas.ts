// 📁 RUTA: src/lib/cache-hojas.ts   (REEMPLAZA TODO EL ARCHIVO)
import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { unstable_cache, revalidateTag } from 'next/cache';

/**
 * Caché compartida entre instancias (Data Cache de Next/Vercel):
 *  - La hoja se lee de Google UNA vez y la sirven todas las instancias.
 *  - Solo se vuelve a leer cuando algo se guarda (invalidarHoja) o vence el tiempo.
 *  - Se conserva: coalescencia, reintentos, pausa por cuota 429 y respaldo local si Google falla.
 */

export const HOJAS = {
  prendas: 'prendas',
  hans: 'hans',
  pedidos: 'pedidos',                // pedidos de Karen (hoja "Pedidos")
  hansPedidos: 'hans-pedidos',       // pedidos de Hans (hoja "Hans_Pedidos")
  hansCategorias: 'hans-categorias',
  config: 'config',
  hansConfig: 'hans-config',
  apartados: 'apartados',
  personalizados: 'personalizados',
  clientes: 'clientes',
  domiciliarios: 'domiciliarios',

} as const;

/** Segundos de frescura por defecto. Las escrituras invalidan al instante. */
const FRESCO_DEFECTO = 120;
export const FRESCO_SEG: Record<string, number> = {};

const DIR = path.join(os.tmpdir(), 'jks-cache');
const respaldo = new Map<string, unknown>();
const enCurso = new Map<string, Promise<unknown>>();

let enfriamientoHasta = 0;
const ENFRIAMIENTO_MS = 30_000;

const etiqueta = (clave: string) => `hoja:${clave}`;
const archivo = (clave: string) => path.join(DIR, `${clave.replace(/[^a-z0-9_-]/gi, '_')}.json`);
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const copia = <T>(v: T): T => structuredClone(v);

function esCuota(e: unknown) {
  const x = e as { code?: number; status?: number; message?: string };
  return x?.code === 429 || x?.status === 429 || /quota|rate limit/i.test(x?.message ?? '');
}

async function conReintentos<T>(fn: () => Promise<T>, intentos: number): Promise<T> {
  let ultimo: unknown;
  for (let i = 0; i < intentos; i++) {
    try {
      return await fn();
    } catch (e) {
      ultimo = e;
      if (esCuota(e)) {
        enfriamientoHasta = Date.now() + ENFRIAMIENTO_MS;
        break;
      }
      if (i < intentos - 1) await espera(500 * 2 ** i);
    }
  }
  throw ultimo;
}

async function guardarRespaldo(clave: string, valor: unknown) {
  respaldo.set(clave, valor);
  try {
    await fs.mkdir(DIR, { recursive: true });
    const tmp = `${archivo(clave)}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(valor));
    await fs.rename(tmp, archivo(clave));
  } catch (e) {
    console.error(`[cache-hojas] No se pudo guardar respaldo de "${clave}":`, e);
  }
}

async function leerRespaldo<T>(clave: string): Promise<T | undefined> {
  if (respaldo.has(clave)) return respaldo.get(clave) as T;
  try {
    return JSON.parse(await fs.readFile(archivo(clave), 'utf8')) as T;
  } catch {
    return undefined;
  }
}

export type OpcionesHoja = {
  frescoSeg?: number;
  reintentos?: number;
};

/** Devuelve la hoja. Lanza error SOLO si Google falla y no hay ninguna copia de respaldo. */
export async function hojaSWR<T>(clave: string, lector: () => Promise<T>, opciones: OpcionesHoja = {}): Promise<T> {
  const frescoSeg = opciones.frescoSeg ?? FRESCO_SEG[clave] ?? FRESCO_DEFECTO;
  const reintentos = opciones.reintentos ?? 3;

  // Con la cuota agotada no se molesta a Google si hay respaldo
  if (Date.now() < enfriamientoHasta) {
    const r = await leerRespaldo<T>(clave);
    if (r !== undefined) return copia(r);
  }

  const leerCompartida = unstable_cache(
    async () => {
      const valor = await conReintentos(lector, reintentos);
      await guardarRespaldo(clave, valor);
      return valor;
    },
    ['hoja', clave],
    { tags: [etiqueta(clave)], revalidate: frescoSeg },
  );

  const ya = enCurso.get(clave);
  const p = (ya ?? leerCompartida().finally(() => enCurso.delete(clave))) as Promise<T>;
  if (!ya) enCurso.set(clave, p);

  try {
    return copia(await p);
  } catch (e) {
    const r = await leerRespaldo<T>(clave);
    if (r !== undefined) {
      console.error(`[cache-hojas] Google falló para "${clave}", se usa la copia guardada:`, e);
      return copia(r);
    }
    throw e;
  }
}

/** Llamar DESPUÉS de escribir en una hoja: la próxima lectura trae el dato nuevo en todas las instancias */
export function invalidarHoja(...claves: string[]) {
  for (const clave of claves) {
    enCurso.delete(clave);
    revalidateTag(etiqueta(clave), { expire: 0 }); // Next 16: vence al instante
  }
}