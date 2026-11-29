// 📁 RUTA: src/app/t/[slug]/HeroRueda.tsx   (ARCHIVO NUEVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import HeroVideo from './HeroVideo';

/* Geometría del anillo (coordenadas virtuales; el canvas se escala solo) */
const G = { w: 900, h: 700, cx: 170, cy: 350, r1: 230, r2: 620, paso: 40, hueco: 10 };
const RAD = Math.PI / 180;
const AUTO_MS = 7000;        // cada cuánto avanza solo
const PAUSA_MS = 9000;       // espera tras tocar o arrastrar
const mod = (a: number, n: number) => ((a % n) + n) % n;
const pt = (r: number, deg: number): [number, number] => [G.cx + r * Math.cos(deg * RAD), G.cy + r * Math.sin(deg * RAD)];
const medio = (r: number) => G.paso / 2 - Math.asin(G.hueco / 2 / r) / RAD;
const sinMov = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Forma de un segmento del anillo centrado en el ángulo "a" (grados) */
function trazo(a: number) {
  const m1 = medio(G.r1), m2 = medio(G.r2);
  const A = pt(G.r1, a - m1), B = pt(G.r2, a - m2), C = pt(G.r2, a + m2), D = pt(G.r1, a + m1);
  const p = new Path2D();
  p.moveTo(A[0], A[1]);
  p.lineTo(B[0], B[1]);
  p.arc(G.cx, G.cy, G.r2, (a - m2) * RAD, (a + m2) * RAD);
  p.lineTo(D[0], D[1]);
  p.arc(G.cx, G.cy, G.r1, (a + m1) * RAD, (a - m1) * RAD, true);
  p.closePath();
  const pts = [A, B, C, D, pt(G.r1, a), pt(G.r2, a)];
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { p, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function Anillo({ srcs }: { srcs: string[] }) {
  const n = srcs.length;
  const caja = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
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

  const girarA = useCallback((meta: number) => {
    cancelAnimationFrame(anim.current);
    destino.current = meta;
    const de = pos.current;
    if (sinMov()) { pos.current = meta; return; }
    const t0 = performance.now();
    const f = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 800));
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

  /* Solo dibuja cuando el hero se ve */
  useEffect(() => {
    const el = caja.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Giro automático */
  useEffect(() => {
    if (n < 2 || sinMov()) return;
    const t = window.setInterval(() => {
      if (!visible.current || document.hidden || encima.current || arr.current || Date.now() < pausaHasta.current) return;
      girarA(Math.round(destino.current) + 1);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [n, girarA]);

  /* Dibujo: el anillo con los videos recortados en cada segmento */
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
      const ox = W - G.w * s, oy = (H - G.h * s) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);

      const p = pos.current;
      // aros decorativos
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(224,183,63,.28)';
      ctx.beginPath(); ctx.arc(G.cx, G.cy, G.r1 - 12, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([2, 13]); ctx.lineDashOffset = -p * 60; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(224,183,63,.45)';
      ctx.beginPath(); ctx.arc(G.cx, G.cy, G.r1 - 24, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      const centro = Math.round(p);
      for (let k = centro - 4; k <= centro + 4; k++) {
        const a = (k - p) * G.paso;
        if (Math.abs(a) > 110) continue;
        const lejos = Math.min(1, Math.abs(k - p));
        const sg = trazo(a);
        const v = vids.current[mod(k, n)];
        ctx.save();
        ctx.clip(sg.p);
        ctx.fillStyle = '#0c1812';
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
        if (v && v.readyState >= 2 && v.videoWidth) {
          const sc = Math.max(sg.w / v.videoWidth, sg.h / v.videoHeight);
          const dw = v.videoWidth * sc, dh = v.videoHeight * sc;
          ctx.drawImage(v, sg.x + (sg.w - dw) / 2, sg.y + (sg.h - dh) / 2, dw, dh);
        }
        ctx.fillStyle = `rgba(3,10,7,${lejos * 0.5})`;
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 1 - lejos * 0.75;
        ctx.strokeStyle = '#e0b73f';
        ctx.lineWidth = 2.5;
        if (lejos < 0.3) { ctx.shadowColor = 'rgba(240,214,128,.7)'; ctx.shadowBlur = 22; }
        ctx.stroke(sg.p);
        ctx.restore();
      }

      const cur = mod(Math.round(p), n);
      if (cur !== ultimo.current) { ultimo.current = cur; setActivo(cur); }
    };
    loop.current = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(loop.current);
  }, [n]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  /* Convierte el puntero a coordenadas del anillo y devuelve el segmento tocado */
  const segmentoEn = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = cv.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const s = Math.min(r.width / G.w, r.height / G.h);
    const vx = (e.clientX - r.left - (r.width - G.w * s)) / s;
    const vy = (e.clientY - r.top - (r.height - G.h * s) / 2) / s;
    const dx = vx - G.cx, dy = vy - G.cy;
    const rr = Math.hypot(dx, dy);
    if (rr < G.r1 || rr > G.r2) return null;
    const ang = Math.atan2(dy, dx) / RAD;
    const k = Math.round(pos.current + ang / G.paso);
    return Math.abs(ang - (k - pos.current) * G.paso) <= G.paso / 2 - 1 ? k : null;
  };

  const soltar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = arr.current;
    arr.current = null;
    if (!a) return;
    if (!a.movio) { const k = segmentoEn(e); if (k !== null) girarA(k); return; }
    const delta = pos.current - a.pos;
    girarA(Math.abs(delta) > 0.15 && Math.abs(delta) < 0.5 ? Math.round(a.pos) + Math.sign(delta) : Math.round(pos.current));
  };

  return (
    <div className="hr-web" ref={caja}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
      onPointerLeave={() => { encima.current = false; }}>
      <canvas ref={cv} role="group" tabIndex={0} aria-label="Videos de la joyería. Usa las flechas del teclado para girar."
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
          const v = a.pos - d / 190;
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
export default function HeroRueda({ srcs }: { srcs: string[] }) {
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
      {!web && <div className="hr-movil"><HeroVideo srcs={srcs} /></div>}
      {web && <Anillo srcs={srcs} />}
    </>
  );
}