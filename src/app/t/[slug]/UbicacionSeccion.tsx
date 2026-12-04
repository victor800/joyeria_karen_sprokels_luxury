// 📁 RUTA: src/app/t/[slug]/UbicacionSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Mapa de la joyería: etiqueta con los nombres de las dos marcas (sin gema).
// A los pocos segundos de verse la sección se abre sola la tarjeta con el local; después se abre/cierra al tocar.
// La dirección (San Andresito Principal · Local 310) aparece UNA sola vez en el texto, clicable y anclada al mapa.
// El mapa de Google solo se carga cuando la persona se acerca a la sección.
'use client';
import { useEffect, useRef, useState } from 'react';

/* ▼▼▼ EDITA AQUÍ ▼▼▼ */
const LOCAL = '310';                                // número del local
const CENTRO = 'San Andresito Principal';
const MARCAS = "Karen Sprockel's · Joyería Hans";   // texto de la etiqueta del mapa
const LAT = 6.2475726;
const LNG = -75.5702657;
const COMO_LLEGAR = 'https://maps.app.goo.gl/eSK6XHkBEXpgcfeJ6';
const ABRE_EN_MS = 2500;                            // tiempo visible antes de abrir sola la tarjeta
/* ▲▲▲ */

const MAPA = `https://maps.google.com/maps?q=${LAT},${LNG}&z=17&hl=es&output=embed`;

type Props = { nombre: string; direccion?: string; horario?: string; wa: string };

export default function UbicacionSeccion({ nombre, horario, wa }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [cargar, setCargar] = useState(false);
  const [visible, setVisible] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const yaAbrio = useRef(false);                    // la apertura automática ocurre una sola vez

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setCargar(true); return; }
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (e.isIntersecting) setCargar(true);
    }, { rootMargin: '200px 0px', threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Apertura automática: cuando la sección lleva un rato a la vista */
  useEffect(() => {
    if (!visible || yaAbrio.current) return;
    const t = window.setTimeout(() => { yaAbrio.current = true; setAbierto(true); }, ABRE_EN_MS);
    return () => window.clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    if (!abierto) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [abierto]);

  const alternar = () => { yaAbrio.current = true; setAbierto((v) => !v); };
  const lugar = LOCAL ? `${CENTRO} · Local ${LOCAL}` : CENTRO;

  return (
    <section id="ubicacion" className="ub" ref={ref} aria-label="Dónde estamos">
      <style>{`
        .ub { position: relative; color: #f4efdc; scroll-margin-top: 68px; background: linear-gradient(180deg, #07251a, #04140d); }
        .ub::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: linear-gradient(90deg, transparent, #f3d77a, transparent); }
        .ub-in { max-width: 1320px; margin: 0 auto; padding: 56px 40px; display: grid; grid-template-columns: minmax(0, .7fr) minmax(0, 1.3fr); gap: 48px; align-items: center; }
        .ub-tag { display: block; font-size: 11px; font-weight: 600; letter-spacing: .3em; text-transform: uppercase; color: #e0b73f; }
        #ubicacion .ub-h { margin: 14px 0 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(32px, 3.6vw, 50px); line-height: 1.08; color: #fbf6e6; }

        /* Dirección: UNA sola vez, clicable, ancla al mapa y abre la tarjeta */
        .ub-lugar { display: inline-flex; align-items: center; gap: 10px; margin-top: 20px; padding: 10px 16px 10px 12px; border-radius: 999px; font-size: 15px; font-weight: 600; line-height: 1.3; text-decoration: none;
          color: #f3d77a !important; border: 1px solid rgba(243,215,122,.55); background: rgba(243,215,122,.07); transition: background .2s, color .2s; }
        .ub-lugar:hover { background: #f3d77a; color: #1a1405 !important; }
        .ub-lugar svg { flex: 0 0 auto; }
        .ub-lugar:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }
        #ubicacion .ub-hor { margin: 12px 0 0; font-size: 14px; line-height: 1.6; color: #d3ddd6; }

        .ub-cta { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
        .ub-b { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 22px; font-size: 11.5px; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; text-decoration: none; border: 1px solid rgba(224,183,63,.75); color: #f4efdc !important; }
        .ub-b.solid { border-color: transparent; background: linear-gradient(135deg, #f3d77a, #e0b73f 55%, #b08d3c); color: #1a1405 !important; }

        .ub-mapa { position: relative; scroll-margin-top: 90px; height: clamp(480px, 66svh, 560px); overflow: hidden; border-radius: 8px; background: #0c2c1f; box-shadow: 0 34px 60px -20px rgba(0,0,0,.8); }
        .ub-mapa::after { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(243,215,122,.5), inset 0 0 60px rgba(4,20,13,.35); }
        /* el mapa queda quieto para que la etiqueta no se desplace y el dedo no se "atrape" al bajar por la página */
        .ub-mapa iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none; }
        @media (min-width: 901px) { .ub-mapa iframe { filter: sepia(.3) saturate(.85); } }

        /* Etiqueta con los nombres (reemplaza a la gema). La punta apunta al local */
        .ub-pin { position: absolute; left: 50%; top: 50%; z-index: 3; transform: translate(-50%, calc(-100% - 12px)); max-width: calc(100% - 24px); padding: 10px 18px 11px; cursor: pointer; text-align: center; border-radius: 12px;
          border: 1.5px solid #f3d77a; background: linear-gradient(170deg, #11593d, #05251a); box-shadow: 0 12px 26px rgba(0,0,0,.55); touch-action: manipulation; -webkit-tap-highlight-color: transparent;
          font-family: var(--serif), Georgia, serif; font-size: 17px; font-weight: 500; line-height: 1.25; color: #fff4c7; }
        .ub-pin::after { content: ""; position: absolute; left: 50%; bottom: -8px; width: 13px; height: 13px; margin-left: -6.5px; transform: rotate(45deg); background: #05251a; border: solid #f3d77a; border-width: 0 1.5px 1.5px 0; }
        .ub-pin span { display: block; }
        .ub-pin span + span { margin-top: 1px; font-size: 14px; font-style: italic; color: #f3d77a; }
        .ub-pin:hover { filter: brightness(1.1); }
        .ub-pin:focus-visible, .ub-x:focus-visible, .ub-b:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }

        .ub-pop { position: absolute; left: 50%; bottom: 10px; z-index: 4; width: 300px; transform: translateX(-50%); padding: 18px 20px; text-align: center; border-radius: 14px; border: 1px solid rgba(243,215,122,.75);
          background: linear-gradient(170deg, #0e432e, #04140d); box-shadow: 0 22px 44px rgba(0,0,0,.6); animation: ub-abre .25s cubic-bezier(.2,.7,.2,1) both; }
        @keyframes ub-abre { from { opacity: 0; translate: 0 10px; } to { opacity: 1; translate: 0 0; } }
        #ubicacion .ub-pop h3 { margin: 0; padding: 0 22px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 20px; line-height: 1.2; color: #fff4c7; }
        #ubicacion .ub-pop p { margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: #d3ddd6; }
        #ubicacion .ub-pop p.ub-local { font-size: 15px; font-weight: 600; color: #f3d77a; }
        .ub-pop .ub-cta { justify-content: center; margin-top: 14px; gap: 8px; flex-wrap: nowrap; }
        .ub-pop .ub-b { flex: 1; min-height: 42px; padding: 0 8px; letter-spacing: .12em; font-size: 11px; }
        .ub-x { position: absolute; top: 6px; right: 6px; width: 34px; height: 34px; padding: 0 0 3px; cursor: pointer; border: 0; background: none; font-size: 22px; line-height: 1; color: #f3d77a; }

        @media (max-width: 900px) {
          .ub-in { grid-template-columns: minmax(0, 1fr); gap: 24px; padding: 38px 14px; text-align: center; }
          .ub-cta { justify-content: center; }
          .ub-in > div > .ub-cta .ub-b { flex: 1 1 140px; padding: 0 12px; }
          .ub-mapa { height: 480px; }
          .ub-pin { font-size: 15.5px; padding: 9px 14px 10px; }
          .ub-pin span + span { font-size: 13px; }
          .ub-pop { left: 10px; right: 10px; width: auto; transform: none; padding: 14px; }
        }
        @media (prefers-reduced-motion: reduce) { .ub-pop { animation: none; } }
      `}</style>

      <div className="ub-in">
        <div>
          <span className="ub-tag">Dónde estamos</span>
          <h2 className="ub-h">Visítanos y mira el oro brillar de cerca</h2>

          {/* La única vez que aparece la dirección: clicable, baja al mapa y abre la tarjeta */}
          <a className="ub-lugar" href="#mapa-local" onClick={() => { yaAbrio.current = true; setAbierto(true); }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>{lugar}</span>
          </a>
          {horario && <p className="ub-hor">{horario}</p>}

          <div className="ub-cta">
            <a className="ub-b solid" href={COMO_LLEGAR} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
            {wa !== '#' && <a className="ub-b" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          </div>
        </div>

        <div className="ub-mapa" id="mapa-local">
          {cargar && <iframe src={MAPA} title={`Mapa de ${nombre} en ${CENTRO}`} loading="lazy" tabIndex={-1} referrerPolicy="no-referrer-when-downgrade" />}

          <button type="button" className="ub-pin" aria-expanded={abierto} aria-label={abierto ? 'Ocultar datos del local' : `Ver datos de ${MARCAS}`} onClick={alternar}>
            <span>Karen Sprockel&apos;s</span>
            <span>Joyería Hans</span>
          </button>

          {abierto && (
            <div className="ub-pop" role="dialog" aria-label={`Datos de ${MARCAS}`}>
              <button type="button" className="ub-x" aria-label="Cerrar" onClick={() => setAbierto(false)}>×</button>
              <h3>{MARCAS}</h3>
              <p className="ub-local">{lugar}</p>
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