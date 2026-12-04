// 📁 RUTA: src/components/analitica/AnalyticsTracker.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useEffect } from 'react';

/* Recolector liviano: no usa cookies, no carga librerías y envía todo en lotes pequeños.
   Mide: visitas, origen, secciones vistas, scroll, tiempo activo, clics (WhatsApp, Instagram,
   cotizaciones, lo que lleve data-track) y la velocidad real que viven tus clientes. */

type D = Record<string, string | number>;
type Item = { e: string; d?: D; p: string };

const K_V = 'jks_v';
const K_S = 'jks_s';
const K_OFF = 'jks_off';
const SECCIONES = ['promociones', 'categorias', 'catalogo', 'hans', 'tallas-bloque', 'atelier', 'taller', 'contacto'];

let cola: Item[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let ids: { v: string; s: string; nuevo: boolean } | null = null;
let activo = false;
let montado = false; // evita contar dos veces si el recolector aparece en más de un sitio

const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
    : Math.random().toString(36).slice(2) + Date.now().toString(36));

function iniciar(): boolean {
  if (ids) return activo;
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('notrack') === '1') localStorage.setItem(K_OFF, '1'); // el dueño se excluye de las métricas
    if (q.get('notrack') === '0') localStorage.removeItem(K_OFF);
    if (localStorage.getItem(K_OFF) || navigator.doNotTrack === '1') {
      ids = { v: '', s: '', nuevo: false };
      activo = false;
      return false;
    }
    let v = localStorage.getItem(K_V);
    const nuevo = !v;
    if (!v) { v = uid(); localStorage.setItem(K_V, v); }
    let s = sessionStorage.getItem(K_S);
    if (!s) { s = uid(); sessionStorage.setItem(K_S, s); }
    ids = { v, s, nuevo };
  } catch {
    ids = { v: uid(), s: uid(), nuevo: false }; // almacenamiento bloqueado: se cuenta igual
  }
  activo = true;
  return true;
}

function enviar(beacon = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!ids || !activo) return;
  while (cola.length) {
    const body = JSON.stringify({ v: ids.v, s: ids.s, ev: cola.splice(0, 25) });
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/analitica', body);
      else fetch('/api/analitica', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
    } catch { /* nunca debe romper la tienda */ }
  }
}

/** Registra un evento. Úsalo desde cualquier componente: track('like', { id, nombre }) */
export function track(e: string, d?: D) {
  if (typeof window === 'undefined' || !iniciar()) return;
  let datos: D | undefined;
  if (d) {
    datos = {};
    for (const [k, v] of Object.entries(d)) if (v !== '' && v != null) datos[k] = v;
  }
  cola.push({ e, d: datos, p: location.pathname });
  if (cola.length >= 15) enviar();
  else if (!timer) timer = setTimeout(() => enviar(), 3000);
}

interface LayoutShift extends PerformanceEntry { value: number; hadRecentInput: boolean }
interface EventTiming extends PerformanceEntry { interactionId: number }
type Conexion = { effectiveType?: string };

const dondeEstoy = (el: Element) => (el.closest('section[id], footer[id], header')?.id || 'flotante').slice(0, 30);

/** Medidor en pantalla: solo con ?medir=1 en la dirección. Muestra cuánto tardó cada toque y en qué elemento. */
function useMedidor() {
  useEffect(() => {
    if (new URLSearchParams(location.search).get('medir') !== '1') return;
    const caja = document.createElement('div');
    caja.style.cssText = 'position:fixed;left:6px;right:6px;top:70px;z-index:100000;pointer-events:none;background:rgba(0,0,0,.85);color:#fff;font:12px/1.5 monospace;padding:8px;border-radius:8px;white-space:pre-wrap';
    caja.textContent = 'Medidor activo: toca la tienda';
    document.body.appendChild(caja);

    const nombrar = (n: Node | null) => {
      const el = n instanceof Element ? n : n?.parentElement;
      if (!el) return 'elemento que ya no está';
      const clase = (el.getAttribute('class') || '').split(' ')[0];
      const texto = (el.textContent || '').trim().slice(0, 22);
      return `${el.tagName.toLowerCase()}${clase ? '.' + clase : ''} "${texto}" en ${dondeEstoy(el)}`;
    };
    const filas = new Map<number, { ms: number; codigo: number; txt: string }>();
    let po: PerformanceObserver | null = null;
    try {
      po = new PerformanceObserver((l) => {
        (l.getEntries() as (PerformanceEventTiming & { interactionId: number })[]).forEach((e) => {
          if (!e.interactionId) return;
          const espera = Math.round(e.processingStart - e.startTime);
          const codigo = Math.round(e.processingEnd - e.processingStart);
          // un toque trae varios eventos: se muestra el más largo y, si empatan, el que ejecutó más código
          const previa = filas.get(e.interactionId);
          if (previa && (previa.ms > e.duration || (previa.ms === e.duration && previa.codigo >= codigo))) return;
          const pintar = Math.max(0, Math.round(e.duration) - espera - codigo);
          filas.set(e.interactionId, { ms: e.duration, codigo, txt: `${Math.round(e.duration)} ms (espera ${espera}, código ${codigo}, pintar ${pintar}) ${nombrar(e.target)}` });
        });
        const peores = [...filas.values()].sort((x, y) => y.ms - x.ms).slice(0, 5);
        if (peores.length) caja.textContent = 'Toques más lentos:\n' + peores.map((f) => f.txt).join('\n');
      });
      po.observe({ type: 'event', buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
    } catch { caja.textContent = 'Este navegador no permite medir. Prueba en Chrome de Android.'; }
    return () => { po?.disconnect(); caja.remove(); };
  }, []);
}

export default function AnalyticsTracker() {
  useMedidor();
  useEffect(() => {
    const limpiar: (() => void)[] = [];
    let propio = false;

    const arrancar = () => {
    if (montado || !iniciar()) return;
    montado = true;
    propio = true;

    /* Visita */
    const q = new URLSearchParams(location.search);
    let ref = '';
    try {
      if (document.referrer) {
        const h = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (h && h !== location.hostname.replace(/^www\./, '')) ref = h;
      }
    } catch { /* sin referencia */ }
    track('pv', {
      ref, utm_source: q.get('utm_source') || '', utm_medium: q.get('utm_medium') || '', utm_campaign: q.get('utm_campaign') || '',
      w: window.innerWidth, lang: (navigator.language || '').slice(0, 5), nuevo: ids?.nuevo ? 1 : 0,
    });

    /* Secciones que llegan a la mitad de la pantalla */
    const vistas = new Set<string>();
    const io = new IntersectionObserver(
      (es) => es.forEach((en) => {
        if (en.isIntersecting && !vistas.has(en.target.id)) { vistas.add(en.target.id); track('seccion', { id: en.target.id }); }
      }),
      { rootMargin: '-35% 0px -35% 0px', threshold: 0 },
    );
    SECCIONES.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    limpiar.push(() => io.disconnect());

    /* Profundidad de scroll */
    const hechas = new Set<number>();
    let espera: ReturnType<typeof setTimeout> | null = null;
    const medir = () => {
      espera = null;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const p = (window.scrollY / max) * 100;
      [25, 50, 75, 100].forEach((m) => { if (p >= m - 1 && !hechas.has(m)) { hechas.add(m); track('scroll', { p: m }); } });
    };
    const onScroll = () => { if (!espera) espera = setTimeout(medir, 250); };
    window.addEventListener('scroll', onScroll, { passive: true });
    limpiar.push(() => { window.removeEventListener('scroll', onScroll); if (espera) clearTimeout(espera); });

    /* Tiempo activo (solo cuenta con la pestaña visible) */
    let seg = 0;
    const reloj = setInterval(() => { if (document.visibilityState === 'visible') seg++; }, 1000);
    limpiar.push(() => clearInterval(reloj));

    /* Clics */
    const anotar = (t: Element) => {
      const marcado = t.closest<HTMLElement>('[data-track]');
      if (marcado) {
        const { track: nombre, ...resto } = marcado.dataset;
        if (nombre) track(nombre, resto as D);
      } else {
        const cot = t.closest<HTMLElement>('[data-cotizar]');
        if (cot) track('cotizar', { tipo: cot.dataset.cotizar || '' });
      }
      const a = t.closest<HTMLAnchorElement>('a[href]');
      if (a && !marcado) {
        if (/wa\.me|api\.whatsapp\.com|whatsapp\.com/.test(a.href)) track('wa', { donde: dondeEstoy(a) });
        else if (/instagram\.com/.test(a.href)) track('ig', { donde: dondeEstoy(a) });
      }
    };
    const onClick = (ev: MouseEvent) => {
      const t = ev.target as Element | null;
      if (!t || !t.closest) return;
      // los enlaces se anotan al instante (la página puede salir); lo demás, después de responder al toque
      if (t.closest('a[href]')) anotar(t); else setTimeout(() => anotar(t), 0);
    };
    document.addEventListener('click', onClick, true);
    limpiar.push(() => document.removeEventListener('click', onClick, true));

    /* Velocidad real (Core Web Vitals) */
    const v: Record<string, number> = {};
    let cls = 0, ventana = 0, vIni = 0, vUlt = 0;
    const inter = new Map<number, number>();
    const observar = (tipo: string, cb: (es: PerformanceEntryList) => void, extra: Record<string, unknown> = {}) => {
      try {
        const po = new PerformanceObserver((l) => cb(l.getEntries()));
        po.observe({ type: tipo, buffered: true, ...extra } as PerformanceObserverInit);
        limpiar.push(() => po.disconnect());
      } catch { /* el navegador no lo soporta */ }
    };
    observar('largest-contentful-paint', (es) => { const u = es[es.length - 1]; if (u) v.lcp = Math.round(u.startTime); });
    observar('paint', (es) => es.forEach((e) => { if (e.name === 'first-contentful-paint') v.fcp = Math.round(e.startTime); }));
    observar('layout-shift', (es) => (es as LayoutShift[]).forEach((e) => {
      if (e.hadRecentInput) return;
      if (ventana && e.startTime - vUlt < 1000 && e.startTime - vIni < 5000) ventana += e.value;
      else { ventana = e.value; vIni = e.startTime; }
      vUlt = e.startTime;
      cls = Math.max(cls, ventana);
    }));
    observar('event', (es) => (es as EventTiming[]).forEach((e) => {
      if (e.interactionId) inter.set(e.interactionId, Math.max(inter.get(e.interactionId) || 0, e.duration));
    }), { durationThreshold: 40 });

    let vitalesEnviados = false;
    const cerrar = () => {
      if (seg > 0) { track('tiempo', { seg }); seg = 0; }
      if (!vitalesEnviados) {
        vitalesEnviados = true;
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        const durs = [...inter.values()].sort((a, b) => b - a);
        const datos: D = { cls: Math.round(cls * 1000) };
        if (v.lcp) datos.lcp = v.lcp;
        if (v.fcp) datos.fcp = v.fcp;
        if (nav?.responseStart) datos.ttfb = Math.round(nav.responseStart);
        if (nav?.loadEventEnd) datos.carga = Math.round(nav.loadEventEnd);
        if (durs.length) datos.inp = Math.round(durs[Math.min(durs.length - 1, Math.floor(durs.length / 50))]);
        const net = (navigator as Navigator & { connection?: Conexion }).connection?.effectiveType;
        if (net) datos.net = net;
        if (datos.lcp || datos.fcp) track('vital', datos);
      }
      enviar(true);
    };
    const onVis = () => { if (document.visibilityState === 'hidden') cerrar(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', cerrar);
    limpiar.push(() => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', cerrar);
    });

    };

    /* Arranca cuando el navegador está libre, para no competir con la carga ni con los primeros toques */
    const conIdle = typeof window.requestIdleCallback === 'function';
    const turno = conIdle ? window.requestIdleCallback(arrancar, { timeout: 2000 }) : window.setTimeout(arrancar, 800);

    return () => {
      if (conIdle) window.cancelIdleCallback(turno); else window.clearTimeout(turno);
      if (propio) montado = false;
      limpiar.forEach((f) => f());
    };
  }, []);

  return null;
}