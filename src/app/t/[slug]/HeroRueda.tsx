// 📁 RUTA: src/app/t/[slug]/HeroRueda.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import HeroVideo from './HeroVideo';

/** Logos que se turnan en el medallón (deben estar en /public) */
const LOGOS = ['/logo-jks.jpeg', '/hans.jpeg'];
const AUTO_MS = 7000;   // cuánto dura cada video antes de pasar al siguiente
const sinMov = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const CHISPAS = [
  { l: '-6%', t: '14%', d: '0s', s: 12 }, { l: '104%', t: '30%', d: '1.4s', s: 9 }, { l: '98%', t: '72%', d: '2.6s', s: 13 },
  { l: '-4%', t: '58%', d: '.8s', s: 8 }, { l: '50%', t: '-3%', d: '2s', s: 10 },
];

function Arco({ srcs, logos = LOGOS }: { srcs: string[]; logos?: string[] }) {
  const n = Math.max(srcs.length, 1);
  const L = Math.max(logos.length, 1);
  const [activo, setActivo] = useState(0);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const fills = useRef<(HTMLElement | null)[]>([]);
  const caja = useRef<HTMLDivElement>(null);
  const encima = useRef(false);
  const visible = useRef(true);
  const prog = useRef(0);
  const activoRef = useRef(0);
  const toque = useRef<number | null>(null);

  const ir = useCallback((i: number) => {
    const k = ((i % n) + n) % n;
    prog.current = 0;
    activoRef.current = k;
    setActivo(k);
  }, [n]);
  const mover = (d: number) => ir(activoRef.current + d);

  /* Solo reproduce el video activo (los demás se pausan tras el fundido) */
  useEffect(() => {
    vids.current.forEach((v, i) => { if (v) { v.muted = true; if (i === activo) v.play().catch(() => {}); } });
    const t = window.setTimeout(() => {
      vids.current.forEach((v, i) => { if (v && i !== activoRef.current) v.pause(); });
    }, 1300);
    return () => window.clearTimeout(t);
  }, [activo, srcs]);

  /* Solo trabaja cuando el hero se ve */
  useEffect(() => {
    const el = caja.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Cambio automático + barras de progreso (se pausa al pasar el mouse o tocar) */
  useEffect(() => {
    const auto = n > 1 && !sinMov();
    let raf = 0;
    let last = performance.now();
    const f = (t: number) => {
      raf = requestAnimationFrame(f);
      const dt = Math.min(100, t - last);
      last = t;
      if (auto && visible.current && !document.hidden && !encima.current && toque.current === null) {
        prog.current += dt;
        if (prog.current >= AUTO_MS) ir(activoRef.current + 1);
      }
      const a = activoRef.current;
      fills.current.forEach((el, i) => {
        if (!el) return;
        const v = i < a ? 1 : i === a ? (auto ? Math.min(1, prog.current / AUTO_MS) : 1) : 0;
        el.style.transform = `scaleX(${v})`;
      });
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [n, ir]);

  return (
    <div
      className="ha-wrap" ref={caja} role="group" aria-label="Videos de la joyería" tabIndex={0}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
      onPointerLeave={() => { encima.current = false; }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
      }}
    >
      <style>{`
        .ha-wrap { position: absolute; z-index: 1; top: 28px; bottom: 150px; right: max(4vw, calc((100% - 1260px) / 2)); aspect-ratio: .72 / 1; max-width: 44vw; outline: none; }
        .hs-hero .ha-wrap { bottom: 28px; }
        .ha-wrap:focus-visible { outline: 2px solid var(--o2); outline-offset: 8px; border-radius: 30px; }
        .ha-halo { position: absolute; inset: -10% -14%; border-radius: 50%; pointer-events: none; z-index: 0;
          background: radial-gradient(ellipse, rgba(224,183,63,.2), rgba(15,95,59,.28) 48%, transparent 72%); filter: blur(34px); animation: ha-halo 7s ease-in-out infinite; }
        @keyframes ha-halo { 0%,100% { opacity: .7; transform: scale(.96); } 50% { opacity: 1; transform: scale(1.04); } }
        /* arco de contorno detrás, desplazado: da profundidad */
        .ha-back { position: absolute; inset: 0 0 52px 0; z-index: 0; border: 1px solid rgba(224,183,63,.45); border-radius: 999px 999px 30px 30px; transform: translate(-20px, 16px); pointer-events: none; }
        .ha-back::after { content: ""; position: absolute; inset: 10px; border: 1px dashed rgba(224,183,63,.22); border-radius: inherit; }

        /* marco de oro con brillo lento */
        .ha-frame { position: absolute; inset: 0 0 52px 0; z-index: 1; padding: 6px; cursor: pointer; touch-action: pan-y; -webkit-user-select: none; user-select: none;
          border-radius: 999px 999px 30px 30px;
          background: linear-gradient(120deg, #8a6a22, #f0d680 18%, #b08d3c 36%, #fff4c7 52%, #e0b73f 70%, #8a6a22); background-size: 240% 240%; animation: ha-oro 9s ease-in-out infinite;
          box-shadow: 0 34px 70px rgba(0,0,0,.55), 0 0 60px rgba(224,183,63,.16); }
        @keyframes ha-oro { 0%,100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
        .ha-arch { position: relative; height: 100%; overflow: hidden; background: #050b08; border-radius: 999px 999px 24px 24px; }
        .ha-v { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 40%; opacity: 0; transform: scale(1.08);
          transition: opacity 1.1s ease, transform 8s ease-out; }
        .ha-v.on { opacity: 1; transform: scale(1); }
        /* sombra suave SOLO abajo (las joyas se ven a todo color) + reflejo fino */
        .ha-arch::before { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 22%; z-index: 2; pointer-events: none; background: linear-gradient(0deg, rgba(3,12,8,.45), transparent); }
        .ha-arch::after { content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none;
          background: linear-gradient(112deg, transparent 40%, rgba(255,244,199,.16) 50%, transparent 60%); background-size: 260% 100%; animation: ha-reflejo 8s ease-in-out infinite; }
        @keyframes ha-reflejo { 0% { background-position: 130% 0; } 55%, 100% { background-position: -90% 0; } }

        /* medallón con el logo (se turnan con fundido) */
        .ha-medal { position: absolute; z-index: 4; left: -9%; bottom: 17%; width: clamp(92px, 9.5vw, 132px); aspect-ratio: 1; border-radius: 50%; pointer-events: none; animation: ha-flota 7s ease-in-out infinite; }
        .ha-medal::before { content: ""; position: absolute; inset: -9px; border-radius: 50%; border: 1px dashed rgba(240,214,128,.7); animation: ha-gira 28s linear infinite; }
        .ha-medal-in { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; background: #030c08; border: 3px solid var(--o2);
          box-shadow: 0 0 0 5px rgba(3,12,8,.85), 0 0 0 6px rgba(224,183,63,.5), 0 18px 36px rgba(0,0,0,.6), 0 0 30px rgba(224,183,63,.3); }
        .ha-medal img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(1.1); transition: opacity 1s ease, transform 1.4s ease; }
        .ha-medal img.on { opacity: 1; transform: scale(1); }
        @keyframes ha-flota { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes ha-gira { to { transform: rotate(360deg); } }

        /* chispas */
        .ha-sp { position: absolute; z-index: 4; pointer-events: none; background: var(--o3); opacity: 0; filter: drop-shadow(0 0 6px rgba(240,214,128,.9));
          clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); animation: ha-chispa 4.5s ease-in-out infinite; }
        @keyframes ha-chispa { 0%,100% { opacity: 0; transform: scale(.3) rotate(0); } 45%,55% { opacity: .95; transform: scale(1) rotate(45deg); } }

        /* controles: flechas + barras de progreso */
        .ha-bar { position: absolute; z-index: 5; left: 0; right: 0; bottom: 0; height: 40px; display: flex; align-items: center; justify-content: center; gap: 14px; }
        .ha-bar button.ha-fl { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; font-size: 22px; line-height: 1; padding: 0 0 3px; color: var(--o3);
          background: rgba(3,12,8,.6); border: 1px solid rgba(224,183,63,.5); backdrop-filter: blur(6px); transition: .2s; }
        .ha-bar button.ha-fl:hover { background: var(--o2); color: #1a1405; }
        .ha-segs { display: flex; align-items: center; gap: 8px; }
        .ha-seg { position: relative; width: 46px; height: 18px; padding: 0; border: 0; background: none; cursor: pointer; }
        .ha-seg::before { content: ""; position: absolute; left: 0; right: 0; top: 8px; height: 3px; border-radius: 3px; background: rgba(224,183,63,.28); }
        .ha-seg i { position: absolute; left: 0; right: 0; top: 8px; height: 3px; border-radius: 3px; background: linear-gradient(90deg, var(--o), var(--o3)); transform: scaleX(0); transform-origin: left; box-shadow: 0 0 8px rgba(240,214,128,.6); }
        .ha-cnt { min-width: 44px; text-align: center; font: 600 11px/1 system-ui, sans-serif; letter-spacing: .22em; color: var(--o2); }
        .ha-bar button:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }

        @media (min-width: 601px) and (max-width: 1060px) { .ha-wrap { right: 3vw; max-width: 42vw; } .ha-medal { left: -6%; } }
        @media (prefers-reduced-motion: reduce) {
          .ha-halo, .ha-frame, .ha-arch::after, .ha-medal, .ha-medal::before, .ha-sp { animation: none !important; }
          .ha-v, .ha-medal img { transition: opacity .3s ease; transform: none; }
        }
      `}</style>

      <div className="ha-halo" aria-hidden />
      <div className="ha-back" aria-hidden />

      <div
        className="ha-frame"
        onPointerDown={(e) => { if (e.button === 0) toque.current = e.clientX; }}
        onPointerUp={(e) => {
          const x0 = toque.current;
          toque.current = null;
          if (x0 === null || n < 2) return;
          const dx = e.clientX - x0;
          if (Math.abs(dx) > 40) mover(dx < 0 ? 1 : -1);
          else mover(1);   // un toque sobre el video pasa al siguiente
        }}
        onPointerCancel={() => { toque.current = null; }}
      >
        <div className="ha-arch">
          {srcs.map((s, i) => (
            <video key={s} ref={(el) => { vids.current[i] = el; }} className={`ha-v${i === activo ? ' on' : ''}`}
              src={s} muted loop playsInline preload="auto" autoPlay={i === 0} aria-hidden="true" />
          ))}
        </div>
      </div>

      <div className="ha-medal" aria-hidden>
        <div className="ha-medal-in">
          {logos.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s} src={s} alt="" className={i === activo % L ? 'on' : ''} />
          ))}
        </div>
      </div>

      {CHISPAS.map((c, i) => (
        <i key={i} className="ha-sp" aria-hidden style={{ left: c.l, top: c.t, animationDelay: c.d, width: c.s, height: c.s }} />
      ))}

      {n > 1 && (
        <div className="ha-bar">
          <button type="button" className="ha-fl" aria-label="Video anterior" onClick={() => mover(-1)}>‹</button>
          <div className="ha-segs">
            {srcs.map((s, i) => (
              <button key={s} type="button" className="ha-seg" aria-label={`Ver video ${i + 1}`} aria-current={i === activo} onClick={() => ir(i)}>
                <i ref={(el) => { fills.current[i] = el; }} />
              </button>
            ))}
          </div>
          <span className="ha-cnt" aria-hidden>{String(activo + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span>
          <button type="button" className="ha-fl" aria-label="Video siguiente" onClick={() => mover(1)}>›</button>
        </div>
      )}
    </div>
  );
}

/** Móvil: el HeroVideo de siempre (sin cambios). Web (≥601px): arco vitrina con un video protagonista. */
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
      {web && <Arco srcs={srcs} logos={logos} />}
    </>
  );
}