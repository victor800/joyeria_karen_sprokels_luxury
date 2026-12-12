// 📁 RUTA: src/lib/configuracion.ts   (REEMPLAZA TODO EL ARCHIVO)
import 'server-only';
import { randomBytes } from 'node:crypto';
import { hojas, SHEET_ID, HOJA_CONFIG, asegurarPestana } from './google-sheets';
import { hojaSWR, invalidarHoja, HOJAS } from './cache-hojas';

/** Campos que se pueden editar desde el panel */
export const CAMPOS = [
  'nombre', 'encabezado', 'logo_url', 'nit', 'telefono', 'correo', 'direccion', 'instagram',
  'p18n', 'p18i', 'margen',
  'domicilio', 'horario', 'cobertura', 'seguro',
] as const;
export type Campo = (typeof CAMPOS)[number];

const NUMERICOS: Campo[] = ['p18n', 'p18i', 'margen', 'domicilio', 'seguro'];

/** Campos protegidos: se generan una vez y no se pueden modificar */
const FIJOS = ['id', 'slug', 'creado'] as const;

/** Campos que ve el cliente en la página pública (sin margen, NIT ni correo) */
export const PUBLICOS = [
  'slug', 'nombre', 'encabezado', 'logo_url', 'telefono', 'instagram', 'direccion', 'horario',
  'p18n', 'p18i', 'p18', 'domicilio', 'cobertura', 'seguro',
] as const;

export type Config = Record<string, string>;

const MAX = 300;

// ---------- Manejo de cuota de Google ----------
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

function esCuota(e: unknown) {
  const x = e as { code?: number; status?: number; message?: string };
  return x?.code === 429 || x?.status === 429 || /quota|rate limit/i.test(x?.message ?? '');
}

function pestanaNoExiste(e: unknown) {
  return /unable to parse range|not found/i.test((e as { message?: string })?.message ?? '');
}

/** Reintenta solo si es error de cuota: espera 1.5 s, 3 s, 6 s */
async function conReintento<T>(fn: () => Promise<T>, intentos = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!esCuota(e) || i >= intentos - 1) throw e;
      await dormir(1500 * 2 ** i);
    }
  }
}

/** Ruta pública de la tienda: https://dominio.com/t/<slug> */
export const RUTA_TIENDA = '/t';

export function urlTienda(origen: string, slug: string) {
  return `${origen.replace(/\/$/, '')}${RUTA_TIENDA}/${slug}`;
}

const DOMINIO = 'https://joyeria-karen-sprokels-luxury-five.vercel.app';

/** Dominio público para armar el enlace y el QR (ignora valores de ejemplo y localhost) */
export function origenSitio() {
  const env = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim();
  if (!env || /tudominio\.com|localhost/i.test(env)) return DOMINIO;
  return env;
}

export function slugify(t: string) {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

async function leerFilas(): Promise<Config> {
  const leer = () =>
    hojas().spreadsheets.values.get({
      spreadsheetId: SHEET_ID(),
      range: `${HOJA_CONFIG}!A:B`,
    });

  let res;
  try {
    res = await conReintento(leer);
  } catch (e) {
    if (!pestanaNoExiste(e)) throw e; // la cuota u otros errores ya no crean pestañas
    await asegurarPestana(HOJA_CONFIG);
    res = await conReintento(leer);
  }

  const cfg: Config = {};
  (res.data.values ?? []).slice(1).forEach(([k, v]) => {
    if (k) cfg[String(k)] = String(v ?? '');
  });
  // El precio 18K que ya existía pasa a ser el Nacional
  cfg.p18n ||= cfg.p18 ?? '';
  // Alias temporal: el código que todavía lee p18 sigue funcionando
  cfg.p18 = cfg.p18n;
  return cfg;
}

/** Primero escribe, después borra solo lo que sobra: nunca se pierde la config */
async function escribir(cfg: Config) {
  const orden = [...FIJOS, ...CAMPOS, 'url_tienda', 'oro_actualizado', 'actualizado'];
  const filas = [['clave', 'valor'], ...orden.map((k) => [k, cfg[k] ?? ''])];
  const api = hojas();

  await conReintento(() =>
    api.spreadsheets.values.update({
      spreadsheetId: SHEET_ID(),
      range: `${HOJA_CONFIG}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: filas },
    })
  );

  // Borra filas viejas que sobren (p24, p14, etc.) sin tocar lo nuevo
  await api.spreadsheets.values
    .clear({ spreadsheetId: SHEET_ID(), range: `${HOJA_CONFIG}!A${filas.length + 1}:B200` })
    .catch(() => {});
}

/**
 * Lectura directa de Google; la primera vez crea el id único y el slug.
 * La usa guardarConfig (y la página del panel) para no trabajar con una copia vieja.
 */
export async function leerConfigFresca(): Promise<Config> {
  const cfg = await leerFilas();
  if (!cfg.id || !cfg.slug) {
    const nombre = cfg.nombre || "Karen Sprockel's Luxury";
    cfg.id ||= `jks_${randomBytes(6).toString('hex')}`;
    cfg.slug ||= `${slugify(nombre)}-${randomBytes(2).toString('hex')}`;
    cfg.creado ||= new Date().toISOString();
    cfg.nombre ||= nombre;
    await escribir(cfg);
  }
  return cfg;
}

/** Con caché: para pantallas, precios de prendas, tienda pública y dashboard */
export async function leerConfig(): Promise<Config> {
  return hojaSWR(HOJAS.config, leerConfigFresca);
}

/** Devuelve solo los datos públicos, o null si el slug no existe */
export async function leerConfigPublica(slug: string): Promise<Config | null> {
  const cfg = await leerConfig();
  if (!slug || cfg.slug !== slug) return null;
  const pub: Config = {};
  for (const k of PUBLICOS) pub[k] = cfg[k] ?? '';
  return pub;
}

function limpiar(campo: Campo, valor: unknown): string {
  const v = String(valor ?? '').trim().slice(0, MAX);
  if (campo === 'logo_url' && v && !/^(https:\/\/|\/)/i.test(v)) {
    throw new Error('La URL de la foto debe empezar con https:// o con /');
  }
  if (campo === 'correo' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    throw new Error('El correo no es válido');
  }
  if (NUMERICOS.includes(campo) && v && !/^[\d.,\s]+$/.test(v)) {
    throw new Error(`"${campo}" debe ser un número`);
  }
  return v;
}

/** Guarda solo los campos permitidos; id y slug nunca cambian. Guarda también la URL corta. */
export async function guardarConfig(entrada: Record<string, unknown>, origen: string): Promise<Config> {
  const cfg = await leerConfigFresca();
  const oroAntes = `${cfg.p18n ?? ''}|${cfg.p18i ?? ''}`;
  for (const c of CAMPOS) {
    if (c in entrada) cfg[c] = limpiar(c, entrada[c]);
  }
  cfg.p18 = cfg.p18n ?? '';
  cfg.url_tienda = urlTienda(origen, cfg.slug);
  cfg.actualizado = new Date().toISOString();
  // La fecha del oro solo cambia cuando cambia un precio
  if (`${cfg.p18n ?? ''}|${cfg.p18i ?? ''}` !== oroAntes) cfg.oro_actualizado = cfg.actualizado;
  await escribir(cfg);
  invalidarHoja(HOJAS.config);
  return cfg;
}