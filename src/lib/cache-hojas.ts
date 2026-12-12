// 📁 RUTA: src/lib/cache-hojas.ts   (REEMPLAZA TODO EL ARCHIVO)
import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { after } from 'next/server';

/**
 * Caché "stale-while-revalidate" para hojas de Google:
 *  - Entrega al instante la última copia guardada (memoria → disco).
 *  - Si está vieja, la refresca en segundo plano (sin hacer esperar al usuario).
 *  - Nunca hace dos lecturas iguales al mismo tiempo.
 *  - Si Google falla, sigue entregando la última copia buena.
 *  - Si Google responde "cuota excedida": no reintenta y pausa los refrescos en segundo plano.
 *  - Después de una escritura (invalidarHoja) trae el dato nuevo de inmediato.
 */

/** Claves de cada hoja cacheada */
export const HOJAS = {
  prendas: 'prendas',
  hans: 'hans',
  pedidos: 'pedidos',
  config: 'config',
  hansConfig: 'hans-config',
} as const;

/**
 * Segundos que cada hoja se considera fresca (sin consultar a Google).
 * Lo que cambia el panel se ve al instante igual; esto solo afecta ediciones hechas directo en Google Sheets.
 */
export const FRESCO_SEG: Record<string, number> = {
  [HOJAS.pedidos]: 60,
  [HOJAS.prendas]: 300,
  [HOJAS.hans]: 300,
  [HOJAS.config]: 300,
  [HOJAS.hansConfig]: 300,
};

type Entrada<T> = { valor: T; ts: number; forzar?: boolean };

const DIR = path.join(os.tmpdir(), 'jks-cache');
const memoria = new Map<string, Entrada<unknown>>();
const enCurso = new Map<string, Promise<unknown>>();
/** Sube con cada invalidación: una lectura que empezó ANTES de una escritura no se guarda */
const version = new Map<string, number>();

/** Mientras Date.now() < este valor, no se lanzan refrescos en segundo plano (Google dio error de cuota) */
let enfriamientoHasta = 0;
const ENFRIAMIENTO_MS = 30_000;

const archivo = (clave: string) => path.join(DIR, `${clave.replace(/[^a-z0-9_-]/gi, '_')}.json`);
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Copia para que nadie modifique por accidente lo guardado en caché */
const copia = <T>(v: T): T => structuredClone(v);

function esCuota(e: unknown) {
  const x = e as { code?: number; status?: number; message?: string };
  return x?.code === 429 || x?.status === 429 || /quota|rate limit/i.test(x?.message ?? '');
}

async function conReintentos<T>(fn: () => Promise<T>, intentos: number): Promise<T> {
  let ultimoError: unknown;
  for (let i = 0; i < intentos; i++) {
    try {
      return await fn();
    } catch (e) {
      ultimoError = e;
      // Con la cuota agotada reintentar solo gasta más: se corta y se activa la pausa
      if (esCuota(e)) {
        enfriamientoHasta = Date.now() + ENFRIAMIENTO_MS;
        break;
      }
      if (i < intentos - 1) await espera(500 * 2 ** i); // 0,5 s, 1 s...
    }
  }
  throw ultimoError;
}

async function leerDisco<T>(clave: string): Promise<Entrada<T> | null> {
  try {
    return JSON.parse(await fs.readFile(archivo(clave), 'utf8')) as Entrada<T>;
  } catch {
    return null;
  }
}

async function escribirDisco(clave: string, entrada: Entrada<unknown>) {
  try {
    await fs.mkdir(DIR, { recursive: true });
    const tmp = `${archivo(clave)}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(entrada));
    await fs.rename(tmp, archivo(clave)); // escritura atómica: nunca queda un JSON a medias
  } catch (e) {
    console.error(`[cache-hojas] No se pudo guardar "${clave}" en disco:`, e);
  }
}

/** Lee de Google una sola vez aunque lleguen varias visitas al mismo tiempo */
function refrescar<T>(clave: string, lector: () => Promise<T>, reintentos: number): Promise<T> {
  const v = version.get(clave) ?? 0;
  const id = `${clave}#${v}`;
  const ya = enCurso.get(id);
  if (ya) return ya as Promise<T>;

  const p = (async () => {
    const valor = await conReintentos(lector, reintentos);
    // Solo se guarda si nadie escribió en la hoja mientras se leía
    if ((version.get(clave) ?? 0) === v) {
      const entrada: Entrada<T> = { valor, ts: Date.now() };
      memoria.set(clave, entrada);
      await escribirDisco(clave, entrada);
    }
    return valor;
  })().finally(() => enCurso.delete(id));

  enCurso.set(id, p);
  return p;
}

/** Ejecuta el refresco después de responder (en Vercel, `after` evita que se corte) */
function enSegundoPlano(tarea: () => Promise<unknown>) {
  const segura = () => tarea().catch(() => undefined);
  try {
    after(segura);
  } catch {
    void segura(); // fuera de una petición
  }
}

export type OpcionesHoja = {
  /** Segundos que la copia se considera fresca. Por defecto, FRESCO_SEG[clave] o 60 */
  frescoSeg?: number;
  /** Pasado este tiempo la copia es demasiado vieja y se espera la lectura nueva (por defecto 24 h) */
  maxViejoSeg?: number;
  /** Intentos contra Google antes de rendirse (por defecto 3) */
  reintentos?: number;
};

/**
 * Devuelve los datos de la hoja.
 * Lanza error SOLO si Google falla y no existe ninguna copia guardada.
 */
export async function hojaSWR<T>(clave: string, lector: () => Promise<T>, opciones: OpcionesHoja = {}): Promise<T> {
  const frescoSeg = opciones.frescoSeg ?? FRESCO_SEG[clave] ?? 60;
  const maxViejoSeg = opciones.maxViejoSeg ?? 86_400;
  const reintentos = opciones.reintentos ?? 3;

  let entrada = memoria.get(clave) as Entrada<T> | undefined;
  if (!entrada) {
    const disco = await leerDisco<T>(clave);
    if (disco) {
      entrada = disco;
      memoria.set(clave, disco);
    }
  }

  const edad = entrada ? (Date.now() - entrada.ts) / 1000 : Infinity;

  // 1) Fresca y sin invalidar: cero lecturas a Google
  if (entrada && !entrada.forzar && edad < frescoSeg) return copia(entrada.valor);

  // 2) Vieja pero aceptable: se entrega ya y se refresca por detrás (salvo en pausa por cuota)
  if (entrada && !entrada.forzar && edad < maxViejoSeg) {
    if (Date.now() >= enfriamientoHasta) {
      enSegundoPlano(() =>
        refrescar(clave, lector, reintentos).catch((e) => {
          console.error(`[cache-hojas] Refresco en segundo plano falló para "${clave}":`, e);
        }),
      );
    }
    return copia(entrada.valor);
  }

  // 3) Sin copia, invalidada o muy vieja: se espera la lectura (con la copia como respaldo)
  try {
    return copia(await refrescar(clave, lector, reintentos));
  } catch (e) {
    if (entrada) {
      console.error(`[cache-hojas] Google falló para "${clave}", se usa la copia guardada:`, e);
      return copia(entrada.valor);
    }
    throw e;
  }
}

/** Llamar después de escribir en una hoja: la próxima lectura trae el dato nuevo */
export function invalidarHoja(...claves: string[]) {
  for (const clave of claves) {
    version.set(clave, (version.get(clave) ?? 0) + 1);
    const e = memoria.get(clave);
    if (e) e.forzar = true;
    else void fs.rm(archivo(clave), { force: true }).catch(() => undefined);
  }
}