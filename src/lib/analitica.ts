// 📁 RUTA: src/lib/analitica.ts   (ARCHIVO NUEVO)
// Servidor: guarda los eventos de la tienda y calcula todos los indicadores del panel de Reportes.
import { promises as fs } from 'fs';
import path from 'path';
import {
  ORDEN_VITALES, RANGOS, calificar,
  type Analitica, type Conteo, type D, type Evento, type MetricaRes, type MetricaVital, type PrendaStat, type Rango, type Totales,
} from './analitica-tipos';

/* ═══════════════════ Almacenamiento ═══════════════════
   1) Con Upstash Redis / Vercel KV (variables KV_REST_API_URL y KV_REST_API_TOKEN): permanente.
   2) Sin eso: un archivo local. En tu computador sirve; en Vercel es temporal (se borra al reiniciar). */

const KEY = 'jks:analitica:eventos';
const MAX = 30000;
const URL_REDIS = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const TOKEN_REDIS = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const hayRedis = !!(URL_REDIS && TOKEN_REDIS);

export function estadoAlmacen(): { tipo: 'redis' | 'archivo'; persistente: boolean } {
  if (hayRedis) return { tipo: 'redis', persistente: true };
  return { tipo: 'archivo', persistente: !process.env.VERCEL };
}

async function redis(cmds: (string | number)[][]): Promise<{ result?: unknown; error?: string }[]> {
  const r = await fetch(`${URL_REDIS}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN_REDIS}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
    cache: 'no-store',
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()) as { result?: unknown; error?: string }[];
}

const dirArchivo = () => (process.env.VERCEL ? '/tmp' : path.join(process.cwd(), '.analitica'));
const rutaArchivo = () => path.join(dirArchivo(), 'eventos.jsonl');

export async function guardarEventos(evs: Evento[]): Promise<void> {
  if (!evs.length) return;
  if (hayRedis) {
    await redis([['LPUSH', KEY, ...evs.map((e) => JSON.stringify(e))], ['LTRIM', KEY, 0, MAX - 1]]);
    return;
  }
  await fs.mkdir(dirArchivo(), { recursive: true });
  await fs.appendFile(rutaArchivo(), evs.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');
}

function parsear(lineas: string[]): Evento[] {
  const out: Evento[] = [];
  for (const l of lineas) {
    if (!l) continue;
    try {
      const e = JSON.parse(l) as Evento;
      if (e && typeof e.t === 'number' && e.e && e.s) out.push(e);
    } catch { /* línea dañada: se ignora */ }
  }
  return out.sort((a, b) => a.t - b.t);
}

export async function leerEventos(): Promise<Evento[]> {
  if (hayRedis) {
    const r = await redis([['LRANGE', KEY, 0, MAX - 1]]);
    return parsear((r[0]?.result as string[] | undefined) ?? []);
  }
  try {
    const txt = await fs.readFile(rutaArchivo(), 'utf8');
    return parsear(txt.split('\n').slice(-MAX));
  } catch {
    return [];
  }
}

/* ═══════════════════ Cálculo ═══════════════════ */

const DIA = 86_400_000;
const OFF = 5 * 3_600_000; // Colombia es UTC-5 todo el año
const inicioDia = (t: number) => Math.floor((t - OFF) / DIA) * DIA + OFF;
const num = (x: unknown) => (typeof x === 'number' && isFinite(x) ? x : Number(x) || 0);
const str = (x: unknown) => (x == null ? '' : String(x));
const inc = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) || 0) + by);
const top = (m: Map<string, number>, n = 8): Conteo[] =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => ({ k, n: c }));

function p75(a: number[]): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.ceil(s.length * 0.75) - 1)];
}

const INTERACCION = new Set(['ver_prenda', 'like', 'carrito', 'wa', 'ig', 'cotizar', 'pedido', 'separar', 'categoria', 'promo']);
const CONTACTO = new Set(['wa', 'cotizar', 'pedido', 'separar']);

type S = {
  v: string; dev: string; nav: string; os: string; pais: string; ciudad: string; fuente: string;
  pv: number; seg: number; scroll: number; inter: boolean; contacto: boolean; cat: boolean; ver: boolean; carrito: boolean;
  secs: Set<string>; nuevo: boolean;
};

function sesiones(evs: Evento[]): Map<string, S> {
  const m = new Map<string, S>();
  for (const x of evs) {
    let s = m.get(x.s);
    if (!s) {
      s = {
        v: x.v, dev: x.dev ?? 'escritorio', nav: x.nav ?? 'Otro', os: x.os ?? 'Otro', pais: x.pais ?? '', ciudad: x.ciudad ?? '',
        fuente: '', pv: 0, seg: 0, scroll: 0, inter: false, contacto: false, cat: false, ver: false, carrito: false,
        secs: new Set(), nuevo: false,
      };
      m.set(x.s, s);
    }
    if (x.e === 'pv') {
      s.pv++;
      if (!s.fuente) s.fuente = str(x.d?.fuente) || 'Directo';
      if (num(x.d?.nuevo) === 1) s.nuevo = true;
    } else if (x.e === 'tiempo') s.seg += num(x.d?.seg);
    else if (x.e === 'scroll') s.scroll = Math.max(s.scroll, num(x.d?.p));
    else if (x.e === 'seccion') {
      const id = str(x.d?.id);
      s.secs.add(id);
      if (id === 'catalogo' || id === 'categorias') s.cat = true;
    }
    if (INTERACCION.has(x.e)) s.inter = true;
    if (CONTACTO.has(x.e)) s.contacto = true;
    if (x.e === 'ver_prenda' || x.e === 'categoria') s.cat = true;
    if (x.e === 'ver_prenda') s.ver = true;
    if (x.e === 'carrito') s.carrito = true;
  }
  return m;
}

function totales(evs: Evento[]): Totales {
  const ses = sesiones(evs);
  const vis = new Set<string>();
  const nuevos = new Set<string>();
  let rebotes = 0, segSum = 0, segN = 0, pvs = 0, contactos = 0;
  ses.forEach((s) => {
    vis.add(s.v);
    if (s.nuevo) nuevos.add(s.v);
    pvs += s.pv;
    if (s.contacto) contactos++;
    if (!s.inter && s.scroll < 50 && s.seg < 15 && s.pv <= 1) rebotes++;
    if (s.seg > 0) { segSum += s.seg; segN++; }
  });
  const c = (e: string) => evs.reduce((a, x) => a + (x.e === e ? 1 : 0), 0);
  const n = ses.size;
  return {
    visitantes: vis.size, sesiones: n, vistas: pvs, nuevos: nuevos.size, recurrentes: Math.max(0, vis.size - nuevos.size),
    rebote: n ? (rebotes / n) * 100 : 0, duracion: segN ? segSum / segN : 0, ppses: n ? pvs / n : 0,
    conversion: n ? (contactos / n) * 100 : 0,
    wa: c('wa'), ig: c('ig'), cotizar: c('cotizar'), pedidos: c('pedido'), separar: c('separar'), carrito: c('carrito'),
    likes: Math.max(0, c('like') - c('unlike')), verPrenda: c('ver_prenda'),
  };
}

const VACIO_VITAL: MetricaRes = { n: 0, p75: 0, bueno: 0, mejorable: 0, malo: 0 };

export function resumirAnalitica(todos: Evento[], rango: Rango): Analitica {
  const ahora = Date.now();
  const dias = RANGOS.find((r) => r.id === rango)?.dias ?? 30;
  const desde = inicioDia(ahora) - (dias - 1) * DIA;
  const ventana = rango === 'hoy' ? DIA : dias * DIA;
  const evs = todos.filter((x) => x.t >= desde && x.t <= ahora);
  const prevEvs = todos.filter((x) => x.t >= desde - ventana && x.t < desde);

  const porHora = rango === 'hoy';
  const nb = porHora ? 24 : dias;
  const idx = (t: number) => Math.min(nb - 1, Math.max(0, Math.floor((t - desde) / (porHora ? 3_600_000 : DIA))));
  const etq = Array.from({ length: nb }, (_, i) =>
    porHora ? `${i}h` : new Date(desde + i * DIA - OFF).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }));

  const bVis: Set<string>[] = Array.from({ length: nb }, () => new Set());
  const bSes: Set<string>[] = Array.from({ length: nb }, () => new Set());
  const bPv = new Array<number>(nb).fill(0);
  const bWa = new Array<number>(nb).fill(0);
  const horas = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const lcpB: number[][] = Array.from({ length: nb }, () => []);

  const prendas = new Map<string, PrendaStat>();
  const catClics = new Map<string, number>();
  const promos = new Map<string, number>();
  const waDonde = new Map<string, number>();
  const cotiz = new Map<string, number>();
  const conex = new Map<string, number>();
  const vit = evs.filter((x) => x.e === 'vital');

  for (const x of evs) {
    const i = idx(x.t);
    bVis[i].add(x.v);
    bSes[i].add(x.s);
    if (x.e === 'pv') {
      bPv[i]++;
      const l = new Date(x.t - OFF);
      horas[l.getUTCDay()][l.getUTCHours()]++;
    } else if (x.e === 'wa') {
      bWa[i]++;
      inc(waDonde, str(x.d?.donde) || 'otro');
    } else if (x.e === 'cotizar') inc(cotiz, str(x.d?.tipo) || 'general');
    else if (x.e === 'categoria') inc(catClics, str(x.d?.nombre) || 'Otras');
    else if (x.e === 'promo') inc(promos, str(x.d?.codigo) || str(x.d?.nombre) || 'promoción');
    else if (x.e === 'ver_prenda' || x.e === 'like' || x.e === 'unlike' || x.e === 'carrito') {
      const id = str(x.d?.id) || str(x.d?.nombre);
      if (!id) continue;
      let p = prendas.get(id);
      if (!p) { p = { id, nombre: str(x.d?.nombre) || id, cat: str(x.d?.cat), vistas: 0, likes: 0, carrito: 0 }; prendas.set(id, p); }
      if (x.e === 'ver_prenda') p.vistas++;
      else if (x.e === 'like') p.likes++;
      else if (x.e === 'unlike') p.likes--;
      else p.carrito++;
    }
  }

  const ses = sesiones(evs);
  const cDev = new Map<string, number>(), cNav = new Map<string, number>(), cOs = new Map<string, number>();
  const cPais = new Map<string, number>(), cCiudad = new Map<string, number>();
  const cFuente = new Map<string, { n: number; c: number }>();
  const cSec = new Map<string, number>();
  const scroll = [25, 50, 75, 100].map((m) => ({ m, n: 0 }));
  let eCat = 0, eVer = 0, eCar = 0, eCont = 0;

  ses.forEach((s) => {
    inc(cDev, s.dev); inc(cNav, s.nav); inc(cOs, s.os);
    if (s.pais) inc(cPais, s.pais);
    if (s.ciudad) inc(cCiudad, s.ciudad);
    const f = cFuente.get(s.fuente || 'Directo') ?? { n: 0, c: 0 };
    f.n++; if (s.contacto) f.c++;
    cFuente.set(s.fuente || 'Directo', f);
    s.secs.forEach((id) => inc(cSec, id));
    scroll.forEach((b) => { if (s.scroll >= b.m) b.n++; });
    if (s.cat) eCat++;
    if (s.ver) eVer++;
    if (s.carrito) eCar++;
    if (s.contacto) eCont++;
  });

  /* Prendas: categorías por vistas */
  const catVistas = new Map<string, number>();
  prendas.forEach((p) => { if (p.cat) inc(catVistas, p.cat, p.vistas); });
  const nombresCat = new Set([...catVistas.keys(), ...catClics.keys()]);
  const categorias = [...nombresCat]
    .map((k) => ({ k, vistas: catVistas.get(k) || 0, clics: catClics.get(k) || 0 }))
    .sort((a, b) => b.vistas + b.clics - (a.vistas + a.clics));

  /* Velocidad */
  const metricas = {} as Record<MetricaVital, MetricaRes>;
  let pesoSum = 0, puntos = 0;
  for (const m of ORDEN_VITALES) {
    const vals = vit.filter((e) => e.d?.[m] !== undefined).map((e) => num(e.d?.[m]));
    if (!vals.length) { metricas[m] = { ...VACIO_VITAL }; continue; }
    const cal = vals.map((x) => calificar(m, x));
    const share = (k: string) => (cal.filter((c) => c === k).length / vals.length) * 100;
    const res: MetricaRes = { n: vals.length, p75: p75(vals), bueno: share('bueno'), mejorable: share('mejorable'), malo: share('malo') };
    metricas[m] = res;
    const peso = { lcp: 35, inp: 25, cls: 20, fcp: 10, ttfb: 10 }[m];
    const c = calificar(m, res.p75);
    pesoSum += peso;
    puntos += peso * (c === 'bueno' ? 100 : c === 'mejorable' ? 60 : 20);
  }
  const porDevMap = new Map<string, Evento[]>();
  vit.forEach((e) => { const k = e.dev ?? 'escritorio'; porDevMap.set(k, [...(porDevMap.get(k) ?? []), e]); });
  const valores = (arr: Evento[], m: string) => arr.filter((e) => e.d?.[m] !== undefined && num(e.d?.[m]) > 0).map((e) => num(e.d?.[m]));
  vit.forEach((e) => {
    if (e.d?.lcp !== undefined) lcpB[idx(e.t)].push(num(e.d.lcp));
    const c = str(e.d?.net);
    if (c) inc(conex, c);
  });

  /* Tiempo real (con todos los eventos, no solo el rango) */
  const act = (ms: number) => new Set(todos.filter((x) => x.t >= ahora - ms).map((x) => x.v)).size;
  const porMinuto = new Array<number>(30).fill(0);
  todos.forEach((x) => {
    if (x.e !== 'pv' || x.t < ahora - 30 * 60_000) return;
    porMinuto[29 - Math.min(29, Math.floor((ahora - x.t) / 60_000))]++;
  });
  const VISIBLES = new Set(['pv', 'ver_prenda', 'like', 'unlike', 'carrito', 'wa', 'ig', 'cotizar', 'pedido', 'separar', 'categoria', 'promo']);
  const ultimos = todos.filter((x) => VISIBLES.has(x.e)).slice(-30).reverse();

  const t = totales(evs);
  const orden = ['promociones', 'categorias', 'catalogo', 'hans', 'tallas-bloque', 'atelier', 'taller', 'contacto'];

  return {
    rango, desde, hasta: ahora, totalEventos: evs.length, hayDatos: evs.length > 0,
    t, prev: totales(prevEvs),
    etq,
    serie: { visitantes: bVis.map((s) => s.size), sesiones: bSes.map((s) => s.size), vistas: bPv, wa: bWa },
    horas,
    fuentes: [...cFuente.entries()].map(([k, v]) => ({ k, n: v.n, conv: v.n ? (v.c / v.n) * 100 : 0 })).sort((a, b) => b.n - a.n).slice(0, 8),
    dispositivos: top(cDev), navegadores: top(cNav), sistemas: top(cOs), paises: top(cPais), ciudades: top(cCiudad, 10),
    secciones: orden.map((k) => ({ k, n: cSec.get(k) || 0 })),
    scroll,
    prendas: [...prendas.values()].map((p) => ({ ...p, likes: Math.max(0, p.likes) })).sort((a, b) => b.vistas - a.vistas).slice(0, 40),
    categorias, promos: top(promos), waDonde: top(waDonde), cotizaciones: top(cotiz),
    embudo: [
      { k: 'Visitaron la tienda', n: ses.size },
      { k: 'Exploraron el catálogo', n: eCat },
      { k: 'Vieron una joya', n: eVer },
      { k: 'La agregaron al carrito', n: eCar },
      { k: 'Pidieron o escribieron', n: eCont },
    ],
    vitales: {
      metricas,
      score: pesoSum ? Math.round(puntos / pesoSum) : null,
      porDispositivo: [...porDevMap.entries()].map(([k, arr]) => ({
        k, n: arr.length, lcp: p75(valores(arr, 'lcp')), inp: p75(valores(arr, 'inp')), ttfb: p75(valores(arr, 'ttfb')),
      })).sort((a, b) => b.n - a.n),
      lcpSerie: lcpB.map((a) => p75(a)),
      conexiones: top(conex),
      muestras: vit.length,
    },
    vivo: { activos5: act(5 * 60_000), activos30: act(30 * 60_000), porMinuto, ultimos },
  };
}

/* ═══════════════════ Datos de ejemplo (?demo=1) ═══════════════════ */

export function generarDemo(): Evento[] {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const ahora = Date.now();
  const out: Evento[] = [];
  const PR: [string, string, string][] = [
    ['p1', 'Anillo solitario 18K', 'Anillos'], ['p2', 'Argollas de matrimonio', 'Anillos'], ['p3', 'Cadena cubana', 'Cadenas'],
    ['p4', 'Aretes topos perla', 'Aretes'], ['p5', 'Pulsera tejida oro', 'Pulseras'], ['p6', 'Dije corazón', 'Dijes'],
    ['p7', 'Candongas medianas', 'Aretes'], ['p8', 'Cadena con cruz', 'Cadenas'],
  ];
  const FUENTES = ['Instagram', 'Instagram', 'Directo', 'WhatsApp', 'Google', 'Facebook', 'TikTok'];
  const GEO: [string, string][] = [['CO', 'Medellín'], ['CO', 'Medellín'], ['CO', 'Envigado'], ['CO', 'Bogotá'], ['CO', 'Sabaneta'], ['CO', 'Cali'], ['US', 'Miami'], ['ES', 'Madrid']];
  const vistos = new Set<string>();
  const NAV = ['Chrome', 'Chrome', 'Safari', 'Instagram (app)', 'Edge', 'Firefox'];

  for (let d = 89; d >= 0; d--) {
    const dia0 = inicioDia(ahora) - d * DIA;
    const dow = new Date(dia0 - OFF).getUTCDay();
    const n = Math.floor((dow === 0 || dow === 6 ? 48 : 36) + rnd() * 22 + (90 - d) * 0.3);
    for (let i = 0; i < n; i++) {
      const hora = Math.min(23, Math.max(0, Math.round(15 + (rnd() + rnd() + rnd() - 1.5) * 8)));
      let t = dia0 + hora * 3_600_000 + Math.floor(rnd() * 3_600_000);
      if (t > ahora) continue;
      const v = `v${Math.floor(rnd() * 4000)}`;
      const s = `s${d}x${i}`;
      const r = rnd();
      const dev = r < 0.74 ? 'movil' : r < 0.79 ? 'tablet' : 'escritorio';
      const [pais, ciudad] = pick(GEO);
      const base: Pick<Evento, 'v' | 's' | 'dev' | 'nav' | 'os' | 'pais' | 'ciudad'> = {
        v, s, dev, nav: dev === 'escritorio' ? pick(['Chrome', 'Edge', 'Firefox']) : pick(NAV),
        os: dev === 'escritorio' ? pick(['Windows', 'macOS']) : rnd() < 0.55 ? 'Android' : 'iOS', pais, ciudad,
      };
      const push = (e: string, dt: number, dd?: D) => { t += dt; out.push({ ...base, t: Math.min(t, ahora), e, d: dd }); };
      const nuevo = !vistos.has(v); vistos.add(v);
      push('pv', 0, { fuente: pick(FUENTES), nuevo: nuevo ? 1 : 0 });
      let seg = 8 + Math.floor(rnd() * 40);
      if (rnd() < 0.3) { // visita que se va enseguida
        push('tiempo', 3000, { seg: 3 + Math.floor(rnd() * 9) });
        const lcp0 = Math.round((dev === 'escritorio' ? 1400 : 2300) * Math.exp((rnd() - 0.4) * 0.9));
        push('vital', 100, { lcp: lcp0, fcp: Math.round(lcp0 * 0.55), ttfb: Math.round(500 * Math.exp((rnd() - 0.4) * 0.8)), cls: Math.round(rnd() * rnd() * 220), net: dev === 'escritorio' ? '4g' : pick(['4g', '4g', '3g']) });
        continue;
      }
      if (rnd() < 0.85) push('scroll', 4000, { p: 25 });
      if (rnd() < 0.6) { push('scroll', 5000, { p: 50 }); push('seccion', 100, { id: 'catalogo' }); seg += 30; }
      if (rnd() < 0.35) { push('scroll', 6000, { p: 75 }); push('seccion', 100, { id: pick(['hans', 'atelier', 'taller', 'tallas-bloque']) }); seg += 40; }
      if (rnd() < 0.18) push('scroll', 6000, { p: 100 });
      if (rnd() < 0.5) { push('seccion', 50, { id: 'categorias' }); if (rnd() < 0.5) push('categoria', 1500, { nombre: pick(['Anillos', 'Cadenas', 'Aretes', 'Pulseras']) }); }
      const k = rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 4);
      for (let j = 0; j < k; j++) {
        const [id, nombre, cat] = pick(PR);
        push('ver_prenda', 3000, { id, nombre, cat });
        if (rnd() < 0.16) push('like', 800, { id, nombre, cat });
        if (rnd() < 0.1) push('carrito', 1500, { id, nombre, cat });
      }
      if (rnd() < 0.1) push('wa', 2000, { donde: pick(['flotante', 'catalogo', 'contacto', 'atelier']) });
      if (rnd() < 0.035) push('cotizar', 1000, { tipo: pick(['personalizado', 'reparacion']) });
      if (rnd() < 0.012) { const [id, nombre, cat] = pick(PR); push('separar', 1500, { id, nombre, cat }); }
      if (rnd() < 0.02) push('pedido', 2000, { total: 180000 + Math.floor(rnd() * 900000) });
      if (rnd() < 0.04) push('ig', 1000, { donde: 'contacto' });
      push('tiempo', 500, { seg });
      const movil = dev !== 'escritorio';
      const lcp = Math.round((movil ? 2300 : 1400) * Math.exp((rnd() - 0.4) * 0.9));
      push('vital', 100, {
        lcp, fcp: Math.round(lcp * 0.55), ttfb: Math.round((movil ? 620 : 380) * Math.exp((rnd() - 0.4) * 0.8)),
        cls: Math.round(rnd() * rnd() * 220), inp: Math.round((movil ? 190 : 90) * Math.exp((rnd() - 0.4) * 0.9)),
        net: movil ? pick(['4g', '4g', '4g', '3g']) : '4g',
      });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}