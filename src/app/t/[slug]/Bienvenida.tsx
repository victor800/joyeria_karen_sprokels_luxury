// 📁 RUTA: src/app/t/[slug]/Bienvenida.tsx   (ARCHIVO NUEVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Logo = { src: string; alt: string };
type Props = {
  logos: Logo[];      // uno o varios logos (se muestran en fila)
  video: string;      // video de fondo, ej: '/exhibicion41.mp4'
  ms?: number;        // cuánto dura la bienvenida antes de entrar sola (por defecto 11 s)
};

const LS = 'mw-bienvenida';   // se muestra una vez por sesión del navegador
const SALIDA_MS = 900;

const PARRAFOS = [
  'Aquí no solo encuentras joyas… encuentras piezas que cuentan historias, celebran logros y sellan momentos inolvidables.',
  'Cada diseño ha sido pensado para resaltar tu estilo, tu esencia y tu luz propia.',
  'Permítenos acompañarte en la elección de esa joya especial que hablará por ti sin decir una sola palabra.',
  'Estamos para brindarte una experiencia única y personalizada.',
];

/** Pantalla de bienvenida: video de fondo + logos + mensaje + barra de progreso. Al terminar, entra a la tienda. */
export default function Bienvenida({ logos, video, ms = 11000 }: Props) {
  const [abierto, setAbierto] = useState(true);
  const [salir, setSalir] = useState(false);
  const [on, setOn] = useState(false);
  const cerrando = useRef(false);
  const vid = useRef<HTMLVideoElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  // Si ya la vio en esta sesión, no se vuelve a mostrar
  useEffect(() => {
    let visto = false;
    try { visto = sessionStorage.getItem(LS) === '1'; } catch { /* modo privado */ }
    if (visto) setAbierto(false);
  }, []);

  const cerrar = useCallback(() => {
    if (cerrando.current) return;
    cerrando.current = true;
    try { sessionStorage.setItem(LS, '1'); } catch { /* modo privado */ }
    setSalir(true);
    window.setTimeout(() => setAbierto(false), SALIDA_MS);
  }, []);

  // Mientras está abierta: bloquea el scroll, corre el tiempo y acepta Escape
  useEffect(() => {
    if (!abierto) return;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(cerrar, ms);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    window.addEventListener('keydown', k);
    btn.current?.focus({ preventScroll: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', k);
      document.body.style.overflow = '';
    };
  }, [abierto, ms, cerrar]);

  // Video: silenciado + playsinline antes de play() (necesario en iPhone)
  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => { /* si lo bloquea, queda el fondo verde */ });
  }, [abierto]);

  if (!abierto) return null;

  return (
    <div className={`bv${salir ? ' salir' : ''}`} role="dialog" aria-modal="true" aria-label="Bienvenida a Karen Sprockel’s">
      <style>{`
        .bv { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; overflow: hidden; color: #f4efdc;
          background: radial-gradient(ellipse 70% 70% at 50% 40%, #0f5f3b, #06241a 60%, #030c08);
          transition: opacity ${SALIDA_MS}ms ease, visibility ${SALIDA_MS}ms; }
        .bv.salir { opacity: 0; visibility: hidden; pointer-events: none; }

        .bv-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; opacity: 0; transition: opacity 1.6s ease; pointer-events: none; }
        .bv-video.on { opacity: .85; }
        .bv-vela { position: absolute; inset: 0; pointer-events: none;
          background:
            radial-gradient(ellipse 75% 65% at 50% 45%, rgba(3,12,8,.4), rgba(3,12,8,.8) 100%),
            linear-gradient(0deg, rgba(3,12,8,.92), transparent 38%),
            linear-gradient(180deg, rgba(3,12,8,.65), transparent 26%); }

        .bv-in { position: relative; z-index: 2; width: min(620px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none;
          display: flex; flex-direction: column; align-items: center; text-align: center;
          padding: calc(22px + env(safe-area-inset-top)) 22px calc(20px + env(safe-area-inset-bottom)); }
        .bv-in::-webkit-scrollbar { display: none; }

        .bv-logos { display: flex; justify-content: center; gap: 18px; margin-bottom: clamp(12px, 2.4vh, 22px); }
        .bv-logos img { display: block; width: clamp(64px, 12vh, 118px); aspect-ratio: 1; border-radius: 50%; object-fit: cover; background: #030c08; border: 2px solid #e0b73f;
          box-shadow: 0 0 0 6px rgba(224,183,63,.14), 0 0 0 7px rgba(224,183,63,.38), 0 14px 34px rgba(0,0,0,.55); animation: bv-flota 7s ease-in-out infinite; }
        .bv-logos img:nth-child(2) { animation-delay: -3.5s; }
        @keyframes bv-flota { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }

        .bv-tag { display: inline-flex; align-items: center; gap: 14px; font-size: 14px; letter-spacing: .08em; color: #e9c552; animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .15s both; }
        .bv-tag::before, .bv-tag::after { content: ""; width: 28px; height: 1px; background: linear-gradient(90deg, transparent, #e0b73f); }
        .bv-tag::after { background: linear-gradient(270deg, transparent, #e0b73f); }
        .bv .bv-nombre { margin: 8px 0 0; font-family: var(--serif, Georgia), Georgia, serif; font-weight: 500; font-size: clamp(30px, 7.4vw, 56px); line-height: 1.08; letter-spacing: .03em;
          background: linear-gradient(100deg, #b08d3c 0%, #f0d680 30%, #fff4c7 50%, #e0b73f 70%, #b08d3c 100%); background-size: 220% 100%;
          -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent;
          filter: drop-shadow(0 4px 22px rgba(0,0,0,.55));
          animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .3s both, bv-brillo 6s linear infinite; }
        @keyframes bv-brillo { to { background-position: -220% 0; } }

        .bv-txt { width: 100%; margin-top: clamp(14px, 2.6vh, 24px); padding: clamp(14px, 2.4vh, 22px) clamp(16px, 4vw, 28px); border-radius: 20px; display: grid; gap: clamp(8px, 1.6vh, 14px);
          background: rgba(3,12,8,.5); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); border: 1px solid rgba(224,183,63,.28); box-shadow: 0 18px 44px rgba(0,0,0,.4); }
        .bv-txt p { margin: 0; font-size: clamp(13px, 3.5vw, 16px); line-height: 1.55; color: #e6eae4; text-shadow: 0 1px 10px rgba(0,0,0,.6); animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) both; }
        .bv-txt p.fuerte { font-family: var(--serif, Georgia), Georgia, serif; font-size: clamp(15px, 4vw, 19px); line-height: 1.5; color: #fbf6e6; }
        .bv-txt p:last-child { color: #f0d680; }
        @keyframes bv-sube { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }

        .bv-pie { width: 100%; margin-top: clamp(16px, 3vh, 26px); }
        .bv-barra { position: relative; height: 4px; border-radius: 99px; overflow: hidden; background: rgba(255,255,255,.16); }
        .bv-barra i { display: block; width: 100%; height: 100%; border-radius: inherit; transform-origin: left; transform: scaleX(0);
          background: linear-gradient(90deg, #b08d3c, #e0b73f 60%, #fff4c7); box-shadow: 0 0 12px rgba(240,214,128,.85); animation: bv-llena linear forwards; }
        @keyframes bv-llena { to { transform: scaleX(1); } }
        .bv-fila { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 10px; font-size: 12px; letter-spacing: .06em; color: #b9c8be; }
        .bv-fila button { border: 1px solid rgba(224,183,63,.7); background: rgba(3,12,8,.45); color: #f4efdc; border-radius: 999px; padding: 8px 20px; font: inherit; font-size: 12.5px; font-weight: 600; letter-spacing: .08em; cursor: pointer; transition: background .2s, color .2s; -webkit-tap-highlight-color: transparent; }
        .bv-fila button:hover { background: #e0b73f; color: #1a1405; }
        .bv-fila button:focus-visible { outline: 2px solid #f0d680; outline-offset: 3px; }

        @media (max-width: 600px) {
          .bv-in { padding-left: 16px; padding-right: 16px; }
          .bv-tag::before, .bv-tag::after { width: 18px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .bv-video { display: none; }
          .bv-tag, .bv .bv-nombre, .bv-txt p, .bv-logos img { animation: none; }
        }
      `}</style>

      <video
        ref={vid}
        className={`bv-video${on ? ' on' : ''}`}
        src={video}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => setOn(true)}
      />
      <div className="bv-vela" />

      <div className="bv-in">
        <div className="bv-logos">
          {logos.map((l) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={l.src} src={l.src} alt={l.alt} />
          ))}
        </div>

        <span className="bv-tag">Bienvenido(a) a</span>
        <h2 className="bv-nombre">Joyería Karen Sprockel’s</h2>

        <div className="bv-txt">
          {PARRAFOS.map((t, i) => (
            <p key={i} className={i === 0 ? 'fuerte' : undefined} style={{ animationDelay: `${1 + i * 2.2}s` }}>{t}</p>
          ))}
        </div>

        <div className="bv-pie">
          <div className="bv-barra" aria-hidden="true"><i style={{ animationDuration: `${ms}ms` }} /></div>
          <div className="bv-fila">
            <span>Preparando tu experiencia…</span>
            <button ref={btn} type="button" onClick={cerrar}>Entrar</button>
          </div>
        </div>
      </div>
    </div>
  );
}