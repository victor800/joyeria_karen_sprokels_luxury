// 📁 RUTA: src/app/t/[slug]/HeroRueda.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import HeroVideo from './HeroVideo';

/** Logos que se turnan dentro del círculo (deben estar en /public) */
const LOGOS = ['/logo-jks.jpeg', '/hans.jpeg'];

/* Geometría: anillo COMPLETO y centrado.
   r1 = borde del disco central, r2 = borde exterior del anillo de videos, rl = radio del logo. */
const G = { w: 760, h: 760, cx: 380, cy: 380, r1: 172, r2: 336, rl: 116 };
const RAD = Math.PI / 180;
const AUTO_MS = 6500;        // cada cuánto pasa al siguiente video
const PAUSA_MS = 9000;       // espera tras tocar o arrastrar
const mod = (a: number, n: number) => ((a % n) + n) % n;
const pt = (r: number, deg: number): [number, number] => [G.cx + r * Math.cos(deg * RAD), G.cy + r * Math.sin(deg * RAD)];
const sinMov = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Forma del tramo de anillo centrado en el ángulo "a" (grados) */
function trazo(a: number, span: number) {
  const m = span / 2;
  const A = pt(G.r1, a - m), B = pt(G.r2, a - m), D = pt(G.r1, a + m);
  const p = new Path2D();
  p.moveTo(A[0], A[1]);
  p.lineTo(B[0], B[1]);
  p.arc(G.cx, G.cy, G.r2, (a - m) * RAD, (a + m) * RAD);
  p.lineTo(D[0], D[1]);
  p.arc(G.cx, G.cy, G.r1, (a + m) * RAD, (a - m) * RAD, true);
  p.closePath();
  const pts: [number, number][] = [];
  for (let i = 0; i <= 4; i++) { const g = a - m + (span * i) / 4; pts.push(pt(G.r1, g), pt(G.r2, g)); }
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { p, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function Anillo({ srcs, logos = LOGOS }: { srcs: string[]; logos?: string[] }) {
  const n = srcs.length;
  const N = Math.max(n, 3);          // el anillo siempre se reparte en al menos 3 tramos
  const paso = 360 / N;
  const span = paso - 7;             // 7° de separación entre tramos

  const caja = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const imgs = useRef<HTMLImageElement[]>([]);
  const pos = useRef(0);
  const destino = useRef(0);
  const anim = useRef(0);
  const loop = useRef(0);
  const pausaHasta = useRef(0);
  const encima = useRef(false);
  const visible = useRef(true);
  const ultimo = useRef(0);
  const arr = useRef<{ x: number; y: number; pos: number; movio: boolean } | null>(null);
  const [activo, setActivo] = useState(0);
  const claveLogos = logos.join('|');

  const girarA = useCallback((meta: number) => {
    cancelAnimationFrame(anim.current);
    destino.current = meta;
    const de = pos.current;
    if (sinMov()) { pos.current = meta; return; }
    const t0 = performance.now();
    const f = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 1100));
      pos.current = de + (meta - de) * (1 - Math.pow(1 - k, 3));
      if (k < 1) anim.current = requestAnimationFrame(f);
    };
    anim.current = requestAnimationFrame(f);
  }, []);

  const mover = (d: number) => {
    pausaHasta.current = Date.now() + PAUSA_MS;
    girarA(Math.round(destino.current) + d);
  };

  /* Reproduce todos los videos (mudos) */
  useEffect(() => {
    vids.current.forEach((v) => { if (v) { v.muted = true; v.play().catch(() => {}); } });
  }, [srcs]);

  /* Precarga los logos */
  useEffect(() => {
    imgs.current = claveLogos.split('|').filter(Boolean).map((s) => { const im = new Image(); im.src = s; return im; });
  }, [claveLogos]);

  /* Solo dibuja cuando el hero se ve */
  useEffect(() => {
    const el = caja.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Giro automático: un video tras otro */
  useEffect(() => {
    if (n < 2 || sinMov()) return;
    const t = window.setInterval(() => {
      if (!visible.current || document.hidden || encima.current || arr.current || Date.now() < pausaHasta.current) return;
      girarA(Math.round(destino.current) + 1);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [n, girarA]);

  /* Dibujo */
  useEffect(() => {
    const dibujar = () => {
      loop.current = requestAnimationFrame(dibujar);
      const c = cv.current;
      if (!c || !visible.current) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth, H = c.clientHeight;
      if (!W || !H) return;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const s = Math.min(W / G.w, H / G.h);
      const ox = (W - G.w * s) / 2, oy = (H - G.h * s) / 2;   // ← centrado
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);

      const t = performance.now();
      const p = pos.current;
      const { cx, cy } = G;

      /* Aura verde suave alrededor del anillo */
      const au = ctx.createRadialGradient(cx, cy, G.r1, cx, cy, G.w / 2);
      au.addColorStop(0, 'rgba(15,95,59,0)');
      au.addColorStop(0.55, 'rgba(15,95,59,.30)');
      au.addColorStop(1, 'rgba(3,12,8,0)');
      ctx.fillStyle = au;
      ctx.fillRect(0, 0, G.w, G.h);

      /* Regla de lujo: aros finos + marcas que giran con el anillo */
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(224,183,63,.38)';
      ctx.beginPath(); ctx.arc(cx, cy, G.r2 + 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(224,183,63,.16)';
      ctx.beginPath(); ctx.arc(cx, cy, G.r2 + 34, 0, Math.PI * 2); ctx.stroke();
      const off = -p * paso * 0.18 + t * 0.0016;
      ctx.lineCap = 'round';
      for (let i = 0; i < 72; i++) {
        const a = (i * 5 + off) * RAD;
        const largo = i % 6 === 0;
        const r0 = G.r2 + 14, r9 = r0 + (largo ? 14 : 6);
        ctx.strokeStyle = largo ? 'rgba(240,214,128,.8)' : 'rgba(224,183,63,.35)';
        ctx.lineWidth = largo ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
        ctx.lineTo(cx + r9 * Math.cos(a), cy + r9 * Math.sin(a));
        ctx.stroke();
      }

      /* Tramos de video: el activo brilla, los demás quedan atenuados */
      const centro = Math.round(p);
      const desde = centro - Math.floor((n - 1) / 2), hasta = centro + Math.floor(n / 2);
      const orden: number[] = [];
      for (let k = desde; k <= hasta; k++) orden.push(k);
      orden.sort((a, b) => Math.abs(b - p) - Math.abs(a - p));   // el más lejano primero, el activo queda arriba
      for (const k of orden) {
        const a = (k - p) * paso;
        const lejos = Math.min(1, Math.abs(k - p));
        const luz = 1 - lejos * 0.62;
        const sg = trazo(a, span);
        const v = vids.current[mod(k, n)];
        ctx.save();
        ctx.clip(sg.p);
        ctx.fillStyle = '#050b08';
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
        if (v && v.readyState >= 2 && v.videoWidth) {
          const sc = Math.max(sg.w / v.videoWidth, sg.h / v.videoHeight);
          const dw = v.videoWidth * sc, dh = v.videoHeight * sc;
          ctx.globalAlpha = luz;
          ctx.drawImage(v, sg.x + (sg.w - dw) / 2, sg.y + (sg.h - dh) / 2, dw, dh);
          ctx.globalAlpha = 1;
        }
        /* sombra interior hacia el disco: da profundidad */
        const sh = ctx.createRadialGradient(cx, cy, G.r1, cx, cy, G.r2);
        sh.addColorStop(0, 'rgba(3,12,8,.6)');
        sh.addColorStop(0.35, 'rgba(3,12,8,0)');
        sh.addColorStop(1, 'rgba(3,12,8,.18)');
        ctx.fillStyle = sh;
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = '#e0b73f';
        ctx.globalAlpha = 0.35 + 0.65 * luz;
        ctx.lineWidth = 1.2 + 2.2 * luz;
        ctx.shadowColor = 'rgba(240,214,128,.8)';
        ctx.shadowBlur = 24 * luz;
        ctx.stroke(sg.p);
        ctx.restore();
      }

      /* Disco central */
      const gr = ctx.createRadialGradient(cx, cy, 10, cx, cy, G.r1);
      gr.addColorStop(0, 'rgba(15,95,59,.85)');
      gr.addColorStop(1, 'rgba(3,12,8,.96)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, G.r1 - 8, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(224,183,63,.65)';
      ctx.beginPath(); ctx.arc(cx, cy, G.r1 - 8, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.setLineDash([2, 12]); ctx.lineDashOffset = -p * 60 - t * 0.004; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(224,183,63,.55)';
      ctx.beginPath(); ctx.arc(cx, cy, G.r1 - 22, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      /* Destello que orbita el disco */
      const oa = t * 0.0006;
      ctx.save();
      ctx.fillStyle = '#fff4c7'; ctx.shadowColor = 'rgba(240,214,128,1)'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(cx + (G.r1 - 22) * Math.cos(oa), cy + (G.r1 - 22) * Math.sin(oa), 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      /* Logo central: cambia de uno a otro con cada video (fundido suave) */
      ctx.fillStyle = '#050b08';
      ctx.beginPath(); ctx.arc(cx, cy, G.rl, 0, Math.PI * 2); ctx.fill();
      const L = imgs.current.length;
      const logo = (img: HTMLImageElement | undefined, al: number, sc: number) => {
        if (!img || !img.complete || !img.naturalWidth || al <= 0) return;
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, G.rl, 0, Math.PI * 2); ctx.clip();
        ctx.globalAlpha = al;
        const k = Math.max((2 * G.rl) / img.naturalWidth, (2 * G.rl) / img.naturalHeight) * sc;
        const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();
      };
      if (L) {
        const lo = Math.floor(p), fr = p - lo, e = fr * fr * (3 - 2 * fr);
        logo(imgs.current[mod(lo, L)], 1, 1 + 0.05 * e);
        if (L > 1) logo(imgs.current[mod(lo + 1, L)], e, 0.95 + 0.05 * e);
      }
      /* Aro dorado del logo con pulso de luz */
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#e0b73f';
      ctx.shadowColor = 'rgba(240,214,128,.9)';
      ctx.shadowBlur = 16 + 8 * Math.sin(t / 900);
      ctx.beginPath(); ctx.arc(cx, cy, G.rl + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      const idx = mod(Math.round(p), n);
      if (idx !== ultimo.current) { ultimo.current = idx; setActivo(idx); }
    };
    loop.current = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(loop.current);
  }, [n, paso, span]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  /* ¿Qué tramo del anillo está bajo el puntero? (devuelve su índice k, o null) */
  const arcoBajo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = cv.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const s = Math.min(r.width / G.w, r.height / G.h);
    const vx = (e.clientX - r.left - (r.width - G.w * s) / 2) / s;
    const vy = (e.clientY - r.top - (r.height - G.h * s) / 2) / s;
    const dx = vx - G.cx, dy = vy - G.cy;
    const rr = Math.hypot(dx, dy);
    if (rr < G.r1 || rr > G.r2) return null;
    const ang = Math.atan2(dy, dx) / RAD;
    const k = Math.round(pos.current + ang / paso);
    return Math.abs(ang - (k - pos.current) * paso) <= span / 2 ? k : null;
  };

  const soltar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = arr.current;
    arr.current = null;
    if (!a) return;
    if (!a.movio) {   // un toque: sobre el video activo pasa al siguiente; sobre otro tramo, gira hasta él
      const k = arcoBajo(e);
      if (k !== null) { const base = Math.round(destino.current); mover(k === base ? 1 : k - base); }
      return;
    }
    const delta = pos.current - a.pos;
    girarA(Math.abs(delta) > 0.15 && Math.abs(delta) < 0.5 ? Math.round(a.pos) + Math.sign(delta) : Math.round(pos.current));
  };

  return (
    <div className="hr-web" ref={caja}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
      onPointerLeave={() => { encima.current = false; }}>
      <canvas ref={cv} role="group" tabIndex={0} aria-label="Videos de la joyería. Usa las flechas del teclado para cambiar de video."
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          cancelAnimationFrame(anim.current);
          pausaHasta.current = Date.now() + PAUSA_MS;
          arr.current = { x: e.clientX, y: e.clientY, pos: pos.current, movio: false };
        }}
        onPointerMove={(e) => {
          const a = arr.current;
          if (!a || n < 2) return;
          const dx = e.clientX - a.x, dy = e.clientY - a.y;
          const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          if (!a.movio) {
            if (Math.abs(d) < 8) return;
            a.movio = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const v = a.pos - d / 170;
          destino.current = v;
          pos.current = v;
        }}
        onPointerUp={soltar} onPointerCancel={soltar} />
      {n > 1 && (
        <div className="hr-ctl">
          <button type="button" aria-label="Video anterior" onClick={() => mover(-1)}>‹</button>
          <div className="hr-pts" aria-hidden>
            {srcs.map((s, i) => <i key={s} data-on={i === activo} />)}
          </div>
          <button type="button" aria-label="Video siguiente" onClick={() => mover(1)}>›</button>
        </div>
      )}
      {/* videos de origen (ocultos; se dibujan en el canvas) */}
      <div className="hr-fuente" aria-hidden>
        {srcs.map((s, i) => (
          <video key={s} ref={(el) => { vids.current[i] = el; }} src={s} muted loop playsInline autoPlay preload="auto" />
        ))}
      </div>
    </div>
  );
}


/** Móvil: el HeroVideo de siempre (sin cambios). Web (≥601px): anillo giratorio. */
export default function HeroRueda({ srcs, logos, srcsMovil }: { srcs: string[]; logos?: string[]; srcsMovil?: string[] }) {
  const [web, setWeb] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 601px)');
    const f = () => setWeb(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return (
    <>
      {!web && <div className="hr-movil"><HeroVideo srcs={srcsMovil ?? srcs} /></div>}
      {web && <Anillo srcs={srcs} logos={logos} />}
    </>
  );
}