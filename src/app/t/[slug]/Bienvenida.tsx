// 📁 RUTA: src/app/t/[slug]/Bienvenida.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Logo = { src: string; alt: string };
type Props = {
  logos: Logo[];      // se muestran de a uno en el mismo lugar, turnándose (ej. JKS y luego Hans)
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

/** Bienvenida: video de fondo bien visible, logos grandes que se turnan, mensaje abajo y barra + botón al final. */
export default function Bienvenida({ logos, video, ms = 11000 }: Props) {
  const [abierto, setAbierto] = useState(true);
  const [salir, setSalir] = useState(false);
  const [on, setOn] = useState(false);
  const [logo, setLogo] = useState(0);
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

  // Los logos se turnan en el mismo lugar: el tiempo se reparte en partes iguales
  useEffect(() => {
    if (!abierto || logos.length < 2) return;
    const t = window.setInterval(() => setLogo((i) => (i + 1) % logos.length), Math.max(3000, ms / logos.length));
    return () => window.clearInterval(t);
  }, [abierto, logos.length, ms]);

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
        .bv { position: fixed; inset: 0; z-index: 200; display: flex; justify-content: center; align-items: stretch; overflow: hidden; color: #f4efdc;
          background: radial-gradient(ellipse 70% 70% at 50% 40%, #0f5f3b, #06241a 60%, #030c08);
          transition: opacity ${SALIDA_MS}ms ease, visibility ${SALIDA_MS}ms; }
        .bv.salir { opacity: 0; visibility: hidden; pointer-events: none; }

        /* Video a plena luz: la sombra se concentra solo donde va el texto */
        .bv-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; opacity: 0; transition: opacity 1.6s ease; pointer-events: none; }
        .bv-video.on { opacity: 1; }
        .bv-vela { position: absolute; inset: 0; pointer-events: none;
          background:
            radial-gradient(ellipse 65% 34% at 50% 24%, rgba(3,12,8,.34), transparent 72%),
            linear-gradient(0deg, rgba(3,12,8,.9) 0%, rgba(3,12,8,.62) 34%, rgba(3,12,8,0) 60%),
            linear-gradient(180deg, rgba(3,12,8,.3), transparent 22%); }

        /* Arriba: logos y nombre. Abajo: mensaje, barra y botón. En medio queda libre para ver el video. */
        .bv-in { position: relative; z-index: 2; width: min(620px, 100%); height: 100%; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none;
          display: flex; flex-direction: column; align-items: center; text-align: center;
          padding: calc(24px + env(safe-area-inset-top)) 22px calc(18px + env(safe-area-inset-bottom)); }
        .bv-in::-webkit-scrollbar { display: none; }
        .bv-cab { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; margin-bottom: clamp(12px, 2.4vh, 20px); }

        /* Logos grandes: se muestran de a uno, con fundido de uno al otro */
        .bv-logos { position: relative; width: clamp(116px, 22vh, 196px); aspect-ratio: 1; margin: 0 auto clamp(10px, 2vh, 18px); animation: bv-flota 7s ease-in-out infinite; }
        .bv-logos img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; border-radius: 50%; object-fit: cover; background: #030c08; border: 2px solid #e0b73f;
          box-shadow: 0 0 0 7px rgba(224,183,63,.16), 0 0 0 8px rgba(224,183,63,.42), 0 0 46px rgba(224,183,63,.38), 0 16px 38px rgba(0,0,0,.55);
          opacity: 0; transform: scale(.92); transition: opacity 1.3s ease, transform 1.3s ease; }
        .bv-logos img.on { opacity: 1; transform: none; }
        @keyframes bv-flota { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.04); } }

        .bv-tag { display: inline-flex; align-items: center; gap: 14px; font-size: 14px; letter-spacing: .08em; color: #f0d680; text-shadow: 0 1px 10px rgba(0,0,0,.7); animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .15s both; }
        .bv-tag::before, .bv-tag::after { content: ""; width: 28px; height: 1px; background: linear-gradient(90deg, transparent, #e0b73f); }
        .bv-tag::after { background: linear-gradient(270deg, transparent, #e0b73f); }
        .bv .bv-nombre { margin: 8px 0 0; font-family: var(--serif, Georgia), Georgia, serif; font-weight: 500; font-size: clamp(30px, 7.4vw, 54px); line-height: 1.08; letter-spacing: .03em;
          background: linear-gradient(100deg, #b08d3c 0%, #f0d680 30%, #fff4c7 50%, #e0b73f 70%, #b08d3c 100%); background-size: 220% 100%;
          -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent;
          filter: drop-shadow(0 2px 16px rgba(0,0,0,.8));
          animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .3s both, bv-brillo 6s linear infinite; }
        @keyframes bv-brillo { to { background-position: -220% 0; } }

        .bv-txt { width: 100%; margin-top: auto; padding: clamp(12px, 2vh, 18px) clamp(14px, 4vw, 24px); border-radius: 18px; display: grid; gap: clamp(8px, 1.5vh, 12px);
          background: rgba(3,12,8,.26); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); border: 1px solid rgba(224,183,63,.26); }
        .bv-txt p { margin: 0; font-size: clamp(13px, 3.4vw, 16px); line-height: 1.55; color: #eef1ec; text-shadow: 0 1px 12px rgba(0,0,0,.85), 0 0 3px rgba(0,0,0,.6); animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) both; }
        .bv-txt p.fuerte { font-family: var(--serif, Georgia), Georgia, serif; font-size: clamp(15px, 4vw, 19px); line-height: 1.5; color: #fffaf0; }
        .bv-txt p:last-child { color: #f0d680; }
        @keyframes bv-sube { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }

        .bv-pie { flex: 0 0 auto; width: 100%; margin-top: clamp(14px, 2.4vh, 22px); display: flex; flex-direction: column; align-items: center; }
        .bv-barra { position: relative; width: 100%; height: 4px; border-radius: 99px; overflow: hidden; background: rgba(255,255,255,.2); }
        .bv-barra i { display: block; width: 100%; height: 100%; border-radius: inherit; transform-origin: left; transform: scaleX(0);
          background: linear-gradient(90deg, #b08d3c, #e0b73f 60%, #fff4c7); box-shadow: 0 0 12px rgba(240,214,128,.85); animation: bv-llena linear forwards; }
        @keyframes bv-llena { to { transform: scaleX(1); } }
        .bv-etq { margin: 9px 0 14px; font-size: 12px; letter-spacing: .08em; color: #dbe3dd; text-shadow: 0 1px 8px rgba(0,0,0,.8); }
        .bv-pie button { min-width: 168px; min-height: 46px; border: 0; border-radius: 999px; padding: 0 32px; font: inherit; font-size: 13px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; cursor: pointer;
          background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405; box-shadow: 0 8px 24px rgba(0,0,0,.45); transition: filter .2s, transform .1s; -webkit-tap-highlight-color: transparent; }
        .bv-pie button:hover { filter: brightness(1.08); }
        .bv-pie button:active { transform: translateY(1px); }
        .bv-pie button:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }

        @media (max-width: 600px) {
          .bv-in { padding-left: 16px; padding-right: 16px; }
          .bv-tag::before, .bv-tag::after { width: 18px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .bv-video { display: none; }
          .bv-tag, .bv .bv-nombre, .bv-txt p, .bv-logos { animation: none; }
          .bv-logos img { transition: none; }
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
        <div className="bv-cab">
          <div className="bv-logos">
            {logos.map((l, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={l.src} className={i === logo ? 'on' : undefined} src={l.src} alt={l.alt} aria-hidden={i !== logo} />
            ))}
          </div>
          <span className="bv-tag">Bienvenido(a) a</span>
          <h2 className="bv-nombre">Joyería Karen Sprockel’s</h2>
        </div>

        <div className="bv-txt">
          {PARRAFOS.map((t, i) => (
            <p key={i} className={i === 0 ? 'fuerte' : undefined} style={{ animationDelay: `${1 + i * 2.2}s` }}>{t}</p>
          ))}
        </div>

        <div className="bv-pie">
          <div className="bv-barra" aria-hidden="true"><i style={{ animationDuration: `${ms}ms` }} /></div>
          <span className="bv-etq">Preparando tu experiencia…</span>
          <button ref={btn} type="button" onClick={cerrar}>Entrar</button>
        </div>
      </div>
    </div>
  );
}