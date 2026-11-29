// 📁 RUTA: src/lib/tienda-datos.ts
// Lecturas de la tienda pública guardadas en la caché de datos de Next (no va a Google Sheets en cada visita).
// - Se refrescan solas cada 60 s en segundo plano: el visitante siempre recibe la copia guardada al instante.
// - Para que un cambio del panel se vea YA, llama `await invalidarTienda()` después de guardar
//   (rutas de prendas, configuración, promociones y Hans).
import 'server-only';
import { cache } from 'react';
import { unstable_cache, revalidateTag } from 'next/cache';
import { leerConfig, leerConfigPublica } from './configuracion';
import { leerPrendasPublicas } from './prendas';
import { leerHansPublico } from './hans-publico';
import { listar as leerPromociones } from './promociones-store';

export const TAG_TIENDA = 'tienda-publica';
const opts = { revalidate: 60, tags: [TAG_TIENDA] };

// Si una lectura lanza error, unstable_cache NO lo guarda: la siguiente visita vuelve a intentar.
const _config = unstable_cache(async (slug: string) => leerConfigPublica(slug), ['tienda-config-v1'], opts);
const _prendas = unstable_cache(async () => (await leerPrendasPublicas()) as unknown[], ['tienda-prendas-v1'], opts);
const _hans = unstable_cache(async () => leerHansPublico(), ['tienda-hans-v1'], opts);
const _promos = unstable_cache(async () => leerPromociones(), ['tienda-promos-v1'], opts);
const _slug = unstable_cache(async () => (await leerConfig()).slug, ['tienda-slug-v1'], { revalidate: 3600, tags: [TAG_TIENDA] });

const log = (q: string) => (e: unknown) => { console.error(`[tienda-datos ${q}]`, e); };

// cache() de React: dentro de una misma visita, metadata y página comparten la misma lectura
export const configTienda = cache((slug: string) => _config(slug).catch((e) => { log('config')(e); return null; }));
export const prendasTienda = cache(() => _prendas().catch((e) => { log('prendas')(e); return [] as unknown[]; }));
export const hansTienda = cache(() =>
  _hans().catch((e) => { log('hans')(e); return [] as Awaited<ReturnType<typeof leerHansPublico>>; }));
export const promosTienda = cache(() =>
  _promos().catch((e) => { log('promos')(e); return [] as Awaited<ReturnType<typeof leerPromociones>>; }));
export const slugTienda = () => _slug().catch(() => '');

/** Llamar desde las rutas del panel después de guardar para publicar el cambio al instante. */
export async function invalidarTienda() {
  try {
    // Next 16: el 2.º argumento es obligatorio. { expire: 0 } = vence ya; la siguiente visita trae datos nuevos.
    revalidateTag(TAG_TIENDA, { expire: 0 });
  } catch (e) {
    console.error('[invalidarTienda]', e);
  }
}