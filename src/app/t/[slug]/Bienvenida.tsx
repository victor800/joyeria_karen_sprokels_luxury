// 📁 RUTA: src/app/t/[slug]/Bienvenida.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Video de la joya (busto dorado girando) en lugar de la foto, sin marco (computador: a la derecha del texto; celular: entre el nombre y el mensaje).
// Requiere en /public: bienvenida-joya.mp4 y bienvenida-joya-poster.webp (la foto vieja queda de respaldo).
// CAMBIOS: (1) La foto se reemplaza por un video liviano (550 KB, sin audio, en bucle suave adelante-atrás).
//          (2) Si el usuario prefiere menos movimiento o el video falla, se muestra la imagen fija.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Logo = { src: string; alt: string };
type Props = {
  logos: Logo[];      // se muestran de a uno en el mismo lugar, turnándose (ej. JKS y luego Hans)
  foto?: string;      // imagen de respaldo (movimiento reducido o si el video falla)
  video?: string;     // ya no se usa; se acepta para no cambiar la página que lo envía
  poster?: string;    // ya no se usa
  ms?: number;        // cuánto dura la bienvenida antes de entrar sola (por defecto 11 s)
};

const LS = 'mw-bienvenida';   // se muestra una vez por sesión del navegador
const SALIDA_MS = 900;

/** Video de la joya y su imagen de carga (en /public) */
const JOYA_VIDEO = '/bienvenida-joya.mp4';
const JOYA_POSTER = '/bienvenida-joya-poster.webp';

/** Nombre gigante: una línea cada uno. Para quitar "Luxury" déjalo en ''. */
const NOMBRE_1 = 'Karen';
const NOMBRE_2 = 'Sprockel’s';
const NOMBRE_LUX = 'Luxury';

const MENSAJE = 'Aquí no solo encuentras joyas… encuentras piezas que cuentan historias, celebran logros y sellan momentos inolvidables.';

/**
 * Bienvenida
 * - Celular: logo y nombre gigante arriba, la joya al centro y el mensaje abajo.
 * - Computador: nombre gigante y mensaje a la izquierda, la joya a la derecha con los bordes difuminados en el fondo.
 */
export default function Bienvenida({ logos, foto = '/bienvenida-joya.webp', ms = 11000 }: Props) {
  const [abierto, setAbierto] = useState(true);
  const [salir, setSalir] = useState(false);
  const [logo, setLogo] = useState(0);
  const [sinVideo, setSinVideo] = useState(false); // movimiento reducido o error al cargar: se usa la imagen
  const cerrando = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);

  // Si ya la vio en esta sesión, no se vuelve a mostrar
  useEffect(() => {
    let visto = false;
    try { visto = sessionStorage.getItem(LS) === '1'; } catch { /* modo privado */ }
    if (visto) setAbierto(false);
  }, []);

  // Quien pide menos movimiento ve la imagen fija
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setSinVideo(true);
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

  // Los logos se turnan en el mismo lugar
  useEffect(() => {
    if (!abierto || logos.length < 2) return;
    const t = window.setInterval(() => setLogo((i) => (i + 1) % logos.length), Math.max(3000, ms / logos.length));
    return () => window.clearInterval(t);
  }, [abierto, logos.length, ms]);

  if (!abierto) return null;

  return (
    <div className={`bv${salir ? ' salir' : ''}`} role="dialog" aria-modal="true" aria-label="Bienvenida a Karen Sprockel’s Luxury">
      <style>{`
        .bv { position: fixed; inset: 0; z-index: 200; overflow: hidden; color: #f4efdc;
          background:
            radial-gradient(ellipse 60% 70% at 0% 100%, rgba(15,95,59,.55), transparent 70%),
            radial-gradient(ellipse 50% 45% at 8% 0%, rgba(15,95,59,.28), transparent 70%),
            #020605;
          transition: opacity ${SALIDA_MS}ms ease, visibility ${SALIDA_MS}ms; }
        .bv.salir { opacity: 0; visibility: hidden; pointer-events: none; }

        /* La joya (video): sin marco, los bordes se funden con el fondo.
           El video es vertical (484×848): ocupa todo el alto de la caja y se centra, sin recortarse. */
        .bv-joya { position: relative; flex: 1 1 0; width: 100%; min-height: 150px; margin: 4px 0 10px; pointer-events: none; animation: bv-aparece 1.6s ease .15s both; }
        .bv-joya video, .bv-joya img { position: absolute; top: 0; bottom: 0; left: 50%; height: 100%; width: auto; aspect-ratio: 484 / 848; max-width: none; transform: translateX(-50%); display: block; object-fit: cover; filter: brightness(1.05) contrast(1.03);
          -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 7%, #000 88%, transparent 100%);
          mask-image: linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 7%, #000 88%, transparent 100%);
          -webkit-mask-composite: source-in; mask-composite: intersect; }
        @keyframes bv-aparece { from { opacity: 0; } to { opacity: 1; } }

        .bv-in { position: relative; z-index: 2; height: 100%; margin: 0 auto; width: min(620px, 100%);
          overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none;
          display: flex; flex-direction: column; align-items: center; text-align: center;
          padding: calc(18px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom)); }
        .bv-in::-webkit-scrollbar { display: none; }
        .bv-cab { flex: none; display: flex; flex-direction: column; align-items: center; width: 100%; }

        .bv-logos { position: relative; flex: none; width: clamp(60px, 9vh, 110px); aspect-ratio: 1; margin-bottom: clamp(8px, 1.6vh, 14px); animation: bv-flota 7s ease-in-out infinite; }
        .bv-logos img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; border-radius: 50%; object-fit: cover; background: #030c08; border: 2px solid #e0b73f;
          box-shadow: 0 0 0 6px rgba(224,183,63,.14), 0 0 0 7px rgba(224,183,63,.38), 0 0 40px rgba(224,183,63,.32), 0 14px 32px rgba(0,0,0,.55);
          opacity: 0; transform: scale(.94); transition: opacity 1.2s ease, transform 1.2s ease; }
        .bv-logos img.on { opacity: 1; transform: none; }
        @keyframes bv-flota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }

        .bv-tag { display: inline-flex; align-items: center; gap: 12px; font-size: 11.5px; letter-spacing: .26em; text-transform: uppercase; color: #f0d680;
          text-shadow: 0 1px 10px rgba(0,0,0,.7); animation: bv-sube .8s cubic-bezier(.2,.7,.2,1) .1s both; }
        .bv-tag::before, .bv-tag::after { content: ""; width: 30px; height: 1px; background: linear-gradient(90deg, transparent, #e0b73f); }
        .bv-tag::after { background: linear-gradient(270deg, transparent, #e0b73f); }

        /* ───── NOMBRE GIGANTE: Karen / Sprockel’s / Luxury ───── */
        .bv .bv-nombre { --fs: clamp(46px, 15.4vw, 84px); margin: 6px 0 0; width: 100%; font-family: var(--serif, Georgia), Georgia, serif; font-weight: 500; font-size: var(--fs); line-height: .98; letter-spacing: -.012em;
          filter: drop-shadow(0 4px 22px rgba(0,0,0,.8)); }
        .bv-nombre > span { display: block; white-space: nowrap; }
        .bv-nombre .k, .bv-nombre .s {
          background: linear-gradient(100deg, #b08d3c 0%, #f0d680 30%, #fff4c7 50%, #e0b73f 70%, #b08d3c 100%); background-size: 220% 100%;
          -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent;
          animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .2s both, bv-brillo 6s linear infinite; }
        .bv-nombre .k { font-style: italic; font-weight: 400; font-size: .74em; line-height: 1; padding: 0 .1em .02em 0; }
        .bv-nombre .s { font-size: 1em; padding: 0 .06em .06em 0; animation-delay: .32s, 0s; }
        @keyframes bv-brillo { to { background-position: -220% 0; } }
        .bv-nombre .l { display: flex; align-items: center; justify-content: center; gap: clamp(10px, 2.4vw, 22px); margin-top: .16em;
          font-family: var(--sans, system-ui), system-ui, sans-serif; font-style: normal; font-weight: 500; font-size: .21em; line-height: 1; letter-spacing: .62em; text-transform: uppercase; color: #f0d680;
          animation: bv-sube .9s cubic-bezier(.2,.7,.2,1) .5s both; }
        .bv-nombre .l::before, .bv-nombre .l::after { content: ""; flex: 1 1 0; max-width: 2.6em; height: 1px; background: linear-gradient(90deg, transparent, #f0d680); }
        .bv-nombre .l::after { background: linear-gradient(270deg, transparent, #f0d680); }
        .bv-nombre .l b { font-weight: inherit; padding-left: .62em; }

        .bv-txt { flex: none; width: 100%; display: grid; gap: 10px; padding: 14px 18px; border-radius: 18px;
          background: rgba(3,12,8,.34); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); border: 1px solid rgba(224,183,63,.22); }
        .bv-txt p { margin: 0; font-family: var(--serif, Georgia), Georgia, serif; font-size: clamp(15px, 4vw, 18px); line-height: 1.5; color: #fffaf0; text-shadow: 0 1px 10px rgba(0,0,0,.8);
          animation: bv-sube .7s cubic-bezier(.2,.7,.2,1) .7s both; }
        @keyframes bv-sube { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

        .bv-pie { flex: none; width: 100%; margin-top: 16px; display: flex; flex-direction: column; align-items: center; }
        .bv-barra { position: relative; width: 100%; height: 3px; border-radius: 99px; overflow: hidden; background: rgba(255,255,255,.16); }
        .bv-barra i { display: block; width: 100%; height: 100%; border-radius: inherit; transform-origin: left; transform: scaleX(0);
          background: linear-gradient(90deg, #b08d3c, #e0b73f 60%, #fff4c7); box-shadow: 0 0 10px rgba(240,214,128,.8); animation: bv-llena linear forwards; }
        @keyframes bv-llena { to { transform: scaleX(1); } }
        .bv-etq { margin: 9px 0 12px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: #cdd8d1; text-shadow: 0 1px 8px rgba(0,0,0,.8); }
        .bv-pie button { min-width: 176px; min-height: 48px; border: 0; border-radius: 999px; padding: 0 34px; font: inherit; font-size: 13px; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; cursor: pointer;
          background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405; box-shadow: 0 10px 28px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.4);
          transition: filter .2s, transform .15s; -webkit-tap-highlight-color: transparent; }
        .bv-pie button:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .bv-pie button:active { transform: translateY(1px); }
        .bv-pie button:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }

        /* ───────── Computador: nombre gigante y mensaje a la izquierda, joya a la derecha ───────── */
        @media (min-width: 900px) {
          .bv-in { width: 100%; max-width: none; margin: 0; align-items: flex-start; justify-content: flex-start; text-align: left;
            padding: 48px clamp(48px, 7vw, 120px); }
          .bv-col { width: min(900px, 62vw); display: flex; flex-direction: column; margin: auto 0; }
          .bv-joya { position: absolute; z-index: 1; top: 0; bottom: 0; right: max(0px, calc(22vw - min(26vw, 44vh))); width: min(52vw, 88vh); margin: 0; min-height: 0; }
          .bv-cab { align-items: flex-start; }
          .bv-logos { width: clamp(76px, 11vh, 112px); margin-bottom: 22px; }
          .bv-tag::before { display: none; }
          .bv .bv-nombre { --fs: clamp(84px, min(9.6vw, 17vh), 168px); margin-top: 12px; }
          .bv-nombre .l { justify-content: flex-start; }
          .bv-nombre .l::before { display: none; }
          .bv-nombre .l::after { flex: 0 1 auto; width: 3.6em; }
          .bv-nombre .l b { padding-left: 0; }
          .bv-txt { max-width: 470px; margin-top: 28px; padding: 0 0 0 20px; border: 0; border-left: 1px solid rgba(224,183,63,.55); border-radius: 0; background: none; backdrop-filter: none; -webkit-backdrop-filter: none; gap: 12px; }
          .bv-txt p { font-size: clamp(16px, 1.45vw, 20px); }
          .bv-pie { margin-top: 30px; align-items: flex-start; }
          .bv-barra { width: 100%; max-width: 360px; }
          .bv-etq { margin: 10px 0 18px; }
          .bv-marca-agua { position: absolute; right: clamp(32px, 5vw, 80px); bottom: 40px; z-index: 2; font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: rgba(240,214,128,.7); text-shadow: 0 1px 8px rgba(0,0,0,.8); }
        }
        @media (max-width: 899px) {
          .bv-col { display: contents; }
          .bv-marca-agua { display: none; }
        }
        /* Celulares bajitos: se achica un poco todo para que quepa sin scroll */
        @media (max-height: 720px) and (max-width: 899px) {
          .bv .bv-nombre { --fs: clamp(40px, 13vw, 64px); }
          .bv-logos { width: 54px; }
          .bv-joya { min-height: 90px; }
          .bv-etq { margin: 6px 0 8px; }
        }
        @media (max-height: 760px) and (min-width: 900px) {
          .bv-in { padding-top: 20px; padding-bottom: 20px; }
          .bv-logos { margin-bottom: 12px; }
          .bv-txt { margin-top: 18px; }
          .bv-pie { margin-top: 18px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .bv-tag, .bv-nombre .k, .bv-nombre .s, .bv-nombre .l, .bv-txt p, .bv-logos, .bv-joya { animation: none; }
          .bv-logos img { transition: none; }
        }
      `}</style>

      <div className="bv-in">
        <div className="bv-col">
          <div className="bv-cab">
            <div className="bv-logos">
              {logos.map((l, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={l.src} className={i === logo ? 'on' : undefined} src={l.src} alt={l.alt} aria-hidden={i !== logo} fetchPriority={i === 0 ? 'high' : 'low'} />
              ))}
            </div>
            <span className="bv-tag">Bienvenido(a) a</span>
            <h2 className="bv-nombre" aria-label={`${NOMBRE_1} ${NOMBRE_2} ${NOMBRE_LUX}`.trim()}>
              <span className="k" aria-hidden="true">{NOMBRE_1}</span>
              <span className="s" aria-hidden="true">{NOMBRE_2}</span>
              {NOMBRE_LUX && <span className="l" aria-hidden="true"><b>{NOMBRE_LUX}</b></span>}
            </h2>
          </div>

          {/* En computador sale a la derecha; en celular queda entre el nombre y el mensaje */}
          <div className="bv-joya" aria-hidden="true">
            {sinVideo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt="" fetchPriority="high" decoding="async" />
            ) : (
              <video
                src={JOYA_VIDEO}
                poster={JOYA_POSTER}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                onError={() => setSinVideo(true)}
              />
            )}
          </div>

          <div className="bv-txt">
            <p>{MENSAJE}</p>
          </div>

          <div className="bv-pie">
            <div className="bv-barra" aria-hidden="true"><i style={{ animationDuration: `${ms}ms` }} /></div>
            <span className="bv-etq">Preparando tu experiencia…</span>
            <button ref={btn} type="button" onClick={cerrar}>Entrar</button>
          </div>
        </div>
      </div>

      <span className="bv-marca-agua" aria-hidden="true">Oro certificado · Alta joyería</span>
    </div>
  );
}