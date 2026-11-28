// 📁 RUTA: src/lib/lectura-segura.ts   (ARCHIVO NUEVO)
// Protege las lecturas de Google Sheets contra fallos pasajeros y el límite de lecturas por minuto:
//  1) reintenta con espera creciente,
//  2) comparte una misma lectura entre varias personas/pestañas que piden lo mismo a la vez,
//  3) guarda el resultado unos segundos,
//  4) si la hoja falla del todo, devuelve el último dato bueno (hasta 10 min) en vez de un error.
// La memoria es por instancia del servidor: es un alivio, no una garantía.

type Guardado = { valor: unknown; t: number };

const cache = new Map<string, Guardado>();
const enVuelo = new Map<string, Promise<unknown>>();
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Borra lo guardado cuyo nombre empiece por `prefijo` (llámelo después de crear/editar/eliminar). */
export function invalidarLecturas(prefijo = '') {
  for (const k of Array.from(cache.keys())) if (k.startsWith(prefijo)) cache.delete(k);
}

/** Solo reintenta (sin guardar nada). Úselo para datos que dependen de la persona, como joyeriaActual(). */
export async function reintentar<T>(fn: () => Promise<T>, intentos = 3): Promise<T> {
  let ultimo: unknown;
  for (let i = 0; i < intentos; i++) {
    try {
      return await fn();
    } catch (e) {
      ultimo = e;
      if (i < intentos - 1) await dormir(400 * 2 ** i + Math.random() * 200);
    }
  }
  throw ultimo;
}

/**
 * Lectura con reintentos + caché corto + respaldo.
 * ⚠️ La `clave` debe identificar los datos completos (por ejemplo `pedidos:${joyeriaId}`);
 * no use una clave global para datos que cambian según la persona.
 */
export async function leerSeguro<T>(
  clave: string,
  fn: () => Promise<T>,
  opciones: { ttlMs?: number; intentos?: number; maxViejoMs?: number } = {},
): Promise<T> {
  const { ttlMs = 5_000, intentos = 3, maxViejoMs = 10 * 60_000 } = opciones;

  const previo = cache.get(clave);
  if (previo && Date.now() - previo.t < ttlMs) return previo.valor as T;

  const activa = enVuelo.get(clave);
  if (activa) return activa as Promise<T>;

  const p = (async () => {
    try {
      const v = await reintentar(fn, intentos);
      cache.set(clave, { valor: v, t: Date.now() });
      return v;
    } catch (e) {
      if (previo && Date.now() - previo.t < maxViejoMs) {
        console.warn('[leerSeguro] la hoja falló; se usan los últimos datos buenos:', clave, e);
        return previo.valor as T;
      }
      throw e;
    }
  })().finally(() => enVuelo.delete(clave));

  enVuelo.set(clave, p);
  return p;
}