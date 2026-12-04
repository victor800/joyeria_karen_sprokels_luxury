// 📁 RUTA: src/app/t/[slug]/UbicacionSeccion.tsx   (ARCHIVO NUEVO)
// Mapa de la joyería con una gema que abre y cierra la tarjeta del local.
// El mapa de Google solo se carga cuando la persona se acerca a la sección (no frena la entrada a la tienda).
'use client';
import { useEffect, useRef, useState } from 'react';

/* ▼▼▼ EDITA AQUÍ ▼▼▼ */
const LOCAL = '310';                                // número del local
const CENTRO = 'San Andresito Principal';
const LAT = 6.2475726;
const LNG = -75.5702657;
const COMO_LLEGAR = 'https://maps.app.goo.gl/eSK6XHkBEXpgcfeJ6';
/* ▲▲▲ */

const MAPA = `https://maps.google.com/maps?q=${LAT},${LNG}&z=17&hl=es&output=embed`;

type Props = { nombre: string; direccion?: string; horario?: string; wa: string };

function Gema({ s = 26 }: { s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 32 32" aria-hidden>
      <path d="M8 5h16l6 8-14 15L2 13z" fill="#fff4c7" />
      <path d="M2 13h28L16 28z" fill="#e0b73f" />
      <path d="M10 13l6 15 6-15z" fill="#f3d77a" />
      <path d="M8 5l2 8 6-8 6 8 2-8M2 13h28" fill="none" stroke="#8a6a22" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export default function UbicacionSeccion({ nombre, direccion, horario, wa }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [cargar, setCargar] = useState(false);
  const [visible, setVisible] = useState(false);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setCargar(true); return; }
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);              // el destello de la gema solo corre cuando se ve
      if (e.isIntersecting) setCargar(true);
    }, { rootMargin: '200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [abierto]);

  const lugar = LOCAL ? `${CENTRO} · Local ${LOCAL}` : CENTRO;

  return (
    <section id="ubicacion" className={`ub${visible ? ' ub-ver' : ''}`} ref={ref} aria-label="Dónde estamos">
      <style>{`
        .ub { position: relative; color: #f4efdc; scroll-margin-top: 68px; background: linear-gradient(180deg, #07251a, #04140d); }
        .ub::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: linear-gradient(90deg, transparent, #f3d77a, transparent); }
        .ub-in { max-width: 1320px; margin: 0 auto; padding: 56px 40px; display: grid; grid-template-columns: minmax(0, .7fr) minmax(0, 1.3fr); gap: 48px; align-items: center; }
        .ub-tag { display: block; font-size: 11px; font-weight: 600; letter-spacing: .3em; text-transform: uppercase; color: #e0b73f; }
        #ubicacion .ub-h { margin: 14px 0 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(32px, 3.6vw, 50px); line-height: 1.08; color: #fbf6e6; }
        #ubicacion .ub-dato { margin: 18px 0 0; font-size: 15px; line-height: 1.7; color: #d3ddd6; }
        #ubicacion .ub-dato b { display: block; font-weight: 600; color: #f3d77a; }
        .ub-cta { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; }
        .ub-b { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 22px; font-size: 11.5px; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; text-decoration: none; border: 1px solid rgba(224,183,63,.75); color: #f4efdc !important; }
        .ub-b.solid { border-color: transparent; background: linear-gradient(135deg, #f3d77a, #e0b73f 55%, #b08d3c); color: #1a1405 !important; }

        .ub-mapa { position: relative; height: clamp(480px, 66svh, 560px); overflow: hidden; border-radius: 8px; background: #0c2c1f; box-shadow: 0 34px 60px -20px rgba(0,0,0,.8); }
        .ub-mapa::after { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(243,215,122,.5), inset 0 0 60px rgba(4,20,13,.35); }
        /* el mapa queda quieto: así la gema no se desplaza y el dedo no se "atrapa" al bajar por la página */
        .ub-mapa iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none; }
        @media (min-width: 901px) { .ub-mapa iframe { filter: sepia(.3) saturate(.85); } }

        .ub-pin { position: absolute; left: 50%; top: 50%; z-index: 3; width: 62px; height: 62px; margin: -74px 0 0 -31px; padding: 0; display: grid; place-items: center; cursor: pointer; border-radius: 50%;
          border: 2px solid #f3d77a; background: radial-gradient(circle at 35% 30%, #17694a, #05251a 75%); box-shadow: 0 12px 26px rgba(0,0,0,.55); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
        .ub-pin::after { content: ""; position: absolute; left: 50%; bottom: -9px; width: 12px; height: 12px; margin-left: -6px; transform: rotate(45deg); background: #05251a; border: solid #f3d77a; border-width: 0 2px 2px 0; }
        .ub-pin svg { position: relative; z-index: 1; }
        .ub-onda { position: absolute; inset: -2px; border-radius: 50%; border: 2px solid #f3d77a; opacity: 0; pointer-events: none; }
        .ub-brillo { position: absolute; right: 8px; top: 7px; z-index: 2; font-size: 15px; line-height: 1; color: #fff; opacity: 0; pointer-events: none; }
        .ub-ver .ub-onda { animation: ub-onda 2.4s ease-out infinite; }
        .ub-ver .ub-brillo { animation: ub-brillo 2.4s ease-in-out infinite; }
        @keyframes ub-onda { 0% { transform: scale(1); opacity: .8; } 100% { transform: scale(1.75); opacity: 0; } }
        @keyframes ub-brillo { 0%, 60%, 100% { transform: scale(.3); opacity: 0; } 78% { transform: scale(1.15); opacity: 1; } }
        .ub-pin:focus-visible, .ub-x:focus-visible, .ub-b:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }
        .ub-pista { position: absolute; left: 50%; top: 50%; z-index: 2; transform: translateX(-50%); margin-top: 6px; padding: 6px 12px; white-space: nowrap; border-radius: 99px; font-size: 12px; color: #fff4c7; background: rgba(4,20,13,.9); pointer-events: none; }

        .ub-pop { position: absolute; left: 50%; bottom: 10px; z-index: 4; width: 300px; transform: translateX(-50%); padding: 18px 20px; text-align: center; border-radius: 14px; border: 1px solid rgba(243,215,122,.75);
          background: linear-gradient(170deg, #0e432e, #04140d); box-shadow: 0 22px 44px rgba(0,0,0,.6); animation: ub-abre .22s cubic-bezier(.2,.7,.2,1) both; }
        @keyframes ub-abre { from { opacity: 0; translate: 0 10px; } to { opacity: 1; translate: 0 0; } }
        #ubicacion .ub-pop h3 { margin: 0; padding: 0 22px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 21px; line-height: 1.2; color: #fff4c7; }
        #ubicacion .ub-pop p { margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: #d3ddd6; }
        #ubicacion .ub-pop p.ub-local { font-size: 14.5px; font-weight: 600; color: #f3d77a; }
        .ub-pop .ub-cta { justify-content: center; margin-top: 14px; gap: 8px; flex-wrap: nowrap; }
        .ub-pop .ub-b { flex: 1; min-height: 42px; padding: 0 8px; letter-spacing: .12em; font-size: 11px; }
        .ub-x { position: absolute; top: 6px; right: 6px; width: 34px; height: 34px; padding: 0 0 3px; cursor: pointer; border: 0; background: none; font-size: 22px; line-height: 1; color: #f3d77a; }

        @media (max-width: 900px) {
          .ub-in { grid-template-columns: minmax(0, 1fr); gap: 24px; padding: 38px 14px; text-align: center; }
          .ub-cta { justify-content: center; }
          .ub-in > div > .ub-cta .ub-b { flex: 1 1 140px; padding: 0 12px; }
          .ub-mapa { height: 480px; }
          .ub-pop { left: 10px; right: 10px; width: auto; transform: none; padding: 14px; }
        }
        @media (prefers-reduced-motion: reduce) { .ub-ver .ub-onda, .ub-ver .ub-brillo, .ub-pop { animation: none; } }
      `}</style>

      <div className="ub-in">
        <div>
          <span className="ub-tag">Dónde estamos</span>
          <h2 className="ub-h">Visítanos y mira el oro brillar de cerca</h2>
          <p className="ub-dato">
            <b>{lugar}</b>
            {direccion && <>{direccion}<br /></>}
            {horario}
          </p>
          <div className="ub-cta">
            <a className="ub-b solid" href={COMO_LLEGAR} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
            {wa !== '#' && <a className="ub-b" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          </div>
        </div>

        <div className="ub-mapa">
          {cargar && <iframe src={MAPA} title={`Mapa de ${nombre} en ${CENTRO}`} loading="lazy" tabIndex={-1} referrerPolicy="no-referrer-when-downgrade" />}
          <button type="button" className="ub-pin" aria-expanded={abierto} aria-label={abierto ? 'Ocultar datos del local' : `Ver datos de ${nombre}`} onClick={() => setAbierto((v) => !v)}>
            <span className="ub-onda" aria-hidden />
            <Gema s={32} />
            <span className="ub-brillo" aria-hidden>✦</span>
          </button>
          {!abierto && <span className="ub-pista">Toca la gema</span>}
          {abierto && (
            <div className="ub-pop" role="dialog" aria-label={`Datos de ${nombre}`}>
              <button type="button" className="ub-x" aria-label="Cerrar" onClick={() => setAbierto(false)}>×</button>
              <h3>{nombre}</h3>
              <p className="ub-local">{lugar}</p>
              {direccion && <p>{direccion}</p>}
              <div className="ub-cta">
                <a className="ub-b solid" href={COMO_LLEGAR} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
                {wa !== '#' && <a className="ub-b" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}