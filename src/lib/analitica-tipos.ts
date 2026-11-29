// 📁 RUTA: src/lib/analitica-tipos.ts   (ARCHIVO NUEVO)
// Tipos y utilidades compartidas entre el servidor, el recolector y el panel de Reportes.

export type Dispositivo = 'movil' | 'tablet' | 'escritorio';
export type D = Record<string, string | number>;

/** Un evento guardado (ya enriquecido por el servidor) */
export type Evento = {
  t: number;          // momento (ms)
  e: string;          // tipo de evento
  v: string;          // visitante (navegador)
  s: string;          // sesión (visita)
  p?: string;         // ruta
  d?: D;              // datos del evento
  dev?: Dispositivo;
  nav?: string;
  os?: string;
  pais?: string;
  ciudad?: string;
};

export const EVENTOS_VALIDOS: readonly string[] = [
  'pv', 'seccion', 'scroll', 'tiempo', 'vital',
  'ver_prenda', 'like', 'unlike', 'carrito', 'categoria', 'promo',
  'wa', 'ig', 'cotizar', 'pedido', 'separar', 'click',
];

export type Rango = 'hoy' | '7d' | '30d' | '90d';
export const RANGOS: { id: Rango; t: string; dias: number }[] = [
  { id: 'hoy', t: 'Hoy', dias: 1 },
  { id: '7d', t: '7 días', dias: 7 },
  { id: '30d', t: '30 días', dias: 30 },
  { id: '90d', t: '90 días', dias: 90 },
];

/* ───────── Velocidad (Core Web Vitals) ───────── */

export type MetricaVital = 'lcp' | 'inp' | 'cls' | 'fcp' | 'ttfb';
export type Calificacion = 'bueno' | 'mejorable' | 'malo';

export const VITALES: Record<MetricaVital, { nombre: string; titulo: string; desc: string; bueno: number; malo: number; peso: number }> = {
  lcp: { nombre: 'LCP', titulo: 'Contenido principal', desc: 'Tiempo hasta que aparece lo más grande de la pantalla (foto o video).', bueno: 2500, malo: 4000, peso: 35 },
  inp: { nombre: 'INP', titulo: 'Respuesta al tocar', desc: 'Qué tan rápido reacciona la página cuando alguien toca o hace clic.', bueno: 200, malo: 500, peso: 25 },
  cls: { nombre: 'CLS', titulo: 'Estabilidad visual', desc: 'Cuánto se mueve el contenido mientras carga (saltos inesperados).', bueno: 100, malo: 250, peso: 20 },
  fcp: { nombre: 'FCP', titulo: 'Primer contenido', desc: 'Tiempo hasta que se ve lo primero en pantalla.', bueno: 1800, malo: 3000, peso: 10 },
  ttfb: { nombre: 'TTFB', titulo: 'Respuesta del servidor', desc: 'Tiempo que tarda el servidor en empezar a responder.', bueno: 800, malo: 1800, peso: 10 },
};
export const ORDEN_VITALES: MetricaVital[] = ['lcp', 'inp', 'cls', 'fcp', 'ttfb'];

export function calificar(m: MetricaVital, v: number): Calificacion {
  const u = VITALES[m];
  return v <= u.bueno ? 'bueno' : v <= u.malo ? 'mejorable' : 'malo';
}

/** El CLS se guarda multiplicado por 1000 */
export function fmtVital(m: MetricaVital, v: number): string {
  if (!v && m !== 'cls') return '—';
  if (m === 'cls') return (v / 1000).toFixed(2);
  return v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
}

/* ───────── Resultado que calcula el servidor ───────── */

export type Conteo = { k: string; n: number };
export type Totales = {
  visitantes: number; sesiones: number; vistas: number; nuevos: number; recurrentes: number;
  rebote: number; duracion: number; ppses: number; conversion: number;
  wa: number; ig: number; cotizar: number; pedidos: number; separar: number; carrito: number; likes: number; verPrenda: number;
};
export type PrendaStat = { id: string; nombre: string; cat: string; vistas: number; likes: number; carrito: number };
export type MetricaRes = { n: number; p75: number; bueno: number; mejorable: number; malo: number };

export type Analitica = {
  rango: Rango;
  desde: number;
  hasta: number;
  totalEventos: number;
  hayDatos: boolean;
  t: Totales;
  prev: Totales;
  etq: string[];
  serie: { visitantes: number[]; sesiones: number[]; vistas: number[]; wa: number[] };
  horas: number[][];
  fuentes: (Conteo & { conv: number })[];
  dispositivos: Conteo[];
  navegadores: Conteo[];
  sistemas: Conteo[];
  paises: Conteo[];
  ciudades: Conteo[];
  secciones: Conteo[];
  scroll: { m: number; n: number }[];
  prendas: PrendaStat[];
  categorias: { k: string; vistas: number; clics: number }[];
  promos: Conteo[];
  waDonde: Conteo[];
  cotizaciones: Conteo[];
  embudo: Conteo[];
  vitales: {
    metricas: Record<MetricaVital, MetricaRes>;
    score: number | null;
    porDispositivo: { k: string; n: number; lcp: number; inp: number; ttfb: number }[];
    lcpSerie: number[];
    conexiones: Conteo[];
    muestras: number;
  };
  vivo: { activos5: number; activos30: number; porMinuto: number[]; ultimos: Evento[] };
};

/* ───────── Ventas (vienen del resumen del panel) ───────── */

export type VentasDatos = {
  kpis: {
    ventasMes: number; pedidosMes: number; ticket: number; ventasHoy: number; pedidosHoy: number;
    activos: number; porDespachar: number; enRuta: number; sinAsignar: number; stockBajo: number;
  };
  semana: { f: string; total: number }[];
  categorias: { nombre: string; n: number; pct: number }[];
  recientes: { id: string; codigo: string; cliente: string; cuando: string; estado: string; total: number }[];
  oro: { k24: number; k18: number } | null;
  fallos: string[];
};

/* ───────── Formato ───────── */

export const fmtN = (n: number) => Math.round(n).toLocaleString('es-CO');
export const fmtCop = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
export function fmtCorto(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(1).replace('.', ',')} MM`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',')} M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',')} k`;
  return String(Math.round(n));
}
export function fmtSeg(s: number): string {
  if (!s) return '0 s';
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`;
}
export const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);