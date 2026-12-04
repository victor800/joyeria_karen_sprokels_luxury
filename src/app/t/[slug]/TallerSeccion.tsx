// 📁 RUTA: src/app/t/[slug]/TallerSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Diseño: VIDEO de fondo a todo el ancho (web y celular) + imagen del anillo al frente, junto al título.
// Requiere en public: taller-anillo.webp, taller-oro.mp4, taller-oro-poster.webp, terciopelo2.webp y logo-jks.webp.
import VideoPerezoso from './VideoPerezoso';

const LOGO = '/logo-jks.webp';
const FONDO = '/terciopelo2.webp';
const IMAGEN = '/taller-anillo.webp';
const VIDEO = '/taller-oro.mp4';
const POSTER = '/taller-oro-poster.webp';
const LUGAR = 'San Andresito Principal · Local 310';

/** Edita aquí los textos del taller */
const SERVICIOS = [
  { t: 'Reparación', d: 'Soldaduras, ajuste de tallas, cambio de broches y pulido para que tu joya quede como nueva.' },
  { t: 'Fabricación', d: 'Fabricamos la pieza a partir de tu idea o de una referencia, en el oro que elijas.' },
  { t: 'Elaboración de joya', d: 'Anillos, argollas, dijes y pulseras hechos a mano en nuestro taller, de principio a fin.' },
  { t: 'Rediseño', d: 'Convertimos una joya que ya no usas en una pieza nueva.' },
];

type Props = { wa: string; marca: string; direccion?: string; horario?: string };

export default function TallerSeccion({ wa, marca, horario }: Props) {
  const msg = (t: string) => (wa === '#' ? '#' : `${wa}${wa.includes('?') ? '&' : '?'}text=${encodeURIComponent(t)}`);

  return (
    <section id="taller" className="tl" aria-label="Taller de joyería">
      <style>{`
        .tl { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; background: url('${FONDO}') center / cover no-repeat, #0a2f20; }
        .tl::before, .tl::after { content: ""; position: absolute; left: 0; right: 0; z-index: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(243,215,122,.7), transparent); }
        .tl::before { top: 0; } .tl::after { bottom: 0; }

        /* VIDEO DE FONDO: cubre toda la sección (se recorta con object-fit, igual en web y celular) */
        .tl-bg { position: absolute; inset: 0; z-index: -2; overflow: hidden; background: #05120c; pointer-events: none; }
        .tl-bg > *, .tl-bg video { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; }
        /* Velo: oscuro a la izquierda (texto) y más claro a la derecha (se ve el oro) */
        .tl-vel { position: absolute; inset: 0; z-index: -1; pointer-events: none;
          background:
            linear-gradient(90deg, rgba(3,14,9,.90) 0%, rgba(3,14,9,.64) 42%, rgba(3,14,9,.32) 100%),
            linear-gradient(180deg, rgba(3,14,9,.50) 0%, transparent 22%, transparent 74%, rgba(3,14,9,.72) 100%); }

        .tl-in { position: relative; max-width: 1320px; margin: 0 auto; padding: 64px 40px 56px; }
        .tl-hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .8fr); gap: clamp(32px, 5vw, 76px); align-items: center; }
        .tl-logo { display: block; width: 84px; height: 84px; border-radius: 50%; object-fit: cover; margin-bottom: 26px; box-shadow: 0 14px 30px rgba(0,0,0,.5); }
        .tl-tag { display: flex; align-items: center; gap: 12px; font-size: 11px; font-weight: 600; letter-spacing: .3em; text-transform: uppercase; color: #e0b73f; }
        .tl-tag::before { content: ""; width: 34px; height: 1px; background: currentColor; }
        #taller h2.tl-h { margin: 18px 0 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(34px, 4vw, 58px); line-height: 1.06; letter-spacing: .01em; color: #fbf6e6; text-shadow: 0 4px 24px rgba(0,0,0,.6); }
        .tl-h em { display: block; font-style: italic; color: #f0d680; }
        #taller p.tl-txt { margin: 22px 0 0; max-width: 40ch; font-size: 15.5px; line-height: 1.75; color: #e3ebe5; text-shadow: 0 2px 12px rgba(0,0,0,.6); }
        .tl-cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }

        /* IMAGEN AL FRENTE: tarjeta con filo de oro y un marco desfasado detrás */
        .tl-anillo { position: relative; margin: 0; justify-self: end; width: min(100%, 400px, max(240px, calc((100svh - 220px) * .667))); transform: rotate(1.6deg); transition: transform .6s cubic-bezier(.2,.7,.2,1); }
        .tl-anillo::before { content: ""; position: absolute; inset: 14px -14px -14px 14px; border: 1px solid rgba(243,215,122,.6); border-radius: 8px; pointer-events: none; }
        .tl-foto { position: relative; aspect-ratio: 2 / 3; overflow: hidden; border-radius: 8px; background: #05120c; box-shadow: 0 40px 70px -16px rgba(0,0,0,.85); }
        .tl-foto::after { content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(243,215,122,.55); }
        .tl-foto img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .tl-anillo figcaption { display: flex; align-items: center; gap: 12px; margin-top: 16px; font-family: var(--serif), Georgia, serif; font-style: italic; font-size: 17px; color: #ece3c6; text-shadow: 0 2px 10px rgba(0,0,0,.7); }
        .tl-anillo figcaption::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(224,183,63,.7), transparent); }
        @media (hover: hover) { .tl-anillo:hover { transform: rotate(0deg) translateY(-4px); } }

        /* ── Servicios (plegados) ── */
        .tl-mas { margin-top: 44px; border-top: 1px solid rgba(224,183,63,.3); border-bottom: 1px solid rgba(224,183,63,.3); }
        .tl-mas summary { display: flex; justify-content: center; align-items: center; gap: 14px; min-height: 58px; cursor: pointer; list-style: none; font-size: 11.5px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: #f0d680; }
        .tl-mas summary::-webkit-details-marker { display: none; }
        .tl-mas summary::after { content: "+"; font: 300 22px/1 system-ui, sans-serif; }
        .tl-mas[open] summary::after { content: "−"; }
        .tl-mas summary:focus-visible { outline: 2px solid #f0d680; outline-offset: -2px; }
        .tl-serv { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 28px; padding: 22px 0 30px; }
        .tl-s { padding-left: 16px; border-left: 1px solid rgba(224,183,63,.55); }
        .tl-s h4 { margin: 0 0 8px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 21px; color: #f0d680; }
        #taller .tl-s p { margin: 0; font-size: 14px; line-height: 1.65; color: #d6dfd9; }

        /* ── Ventas físicas ── */
        .tl-fis { display: flex; gap: 22px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-top: 30px; }
        .tl-fis h4 { margin: 0 0 4px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 26px; color: #fbf6e6; }
        #taller .tl-fis p { margin: 2px 0; font-size: 14px; color: #d6dfd9; }
        .tl-fis .tl-cta { margin-top: 0; }
        /* Dirección: enlace al mapa de más abajo (no se repite el texto de la dirección) */
        .tl-lugar { display: inline-block; margin: 2px 0; font-size: 14px; font-weight: 600; color: #f3d77a !important; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: rgba(243,215,122,.55); }
        .tl-lugar:hover { text-decoration-color: #f3d77a; }

        @media (max-width: 900px) {
          .tl-vel { background: linear-gradient(180deg, rgba(3,14,9,.78) 0%, rgba(3,14,9,.55) 40%, rgba(3,14,9,.7) 100%); }
          .tl-bg > *, .tl-bg video { object-position: 50% 50%; }
          .tl-in { padding: 40px 18px 40px; }
          .tl-hero { grid-template-columns: minmax(0, 1fr); gap: 34px; }
          .tl-logo { width: 68px; height: 68px; margin-bottom: 18px; }
          .tl-cta .mw-btn { flex: 1 1 140px; min-height: 48px; padding-left: 14px; padding-right: 14px; }
          .tl-anillo { justify-self: center; width: min(78%, 320px); transform: none; }
          .tl-anillo::before { inset: 10px -10px -10px 10px; }
          .tl-mas { margin-top: 30px; }
          .tl-serv { grid-template-columns: minmax(0, 1fr); gap: 18px; }
          .tl-fis .tl-cta, .tl-fis .mw-btn { width: 100%; flex: none; }
        }
        /* Movimiento reducido: sin video, solo la imagen de portada */
        @media (prefers-reduced-motion: reduce) {
          .tl { background: url('${POSTER}') center / cover no-repeat, #0a2f20; }
          .tl-bg { display: none; }
          .tl-anillo { transition: none; }
        }
      `}</style>

      {/* Video de fondo + velo */}
      <div className="tl-bg" aria-hidden>
        <VideoPerezoso src={VIDEO} poster={POSTER} label="Del oro fundido a la cadena terminada" />
      </div>
      <div className="tl-vel" aria-hidden />

      <div className="tl-in">
        <div className="tl-hero">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="tl-logo" src={LOGO} alt={`Taller ${marca}`} width={84} height={84} loading="lazy" decoding="async" />
            <span className="tl-tag">Taller de joyería</span>
            <h2 className="tl-h">Reparación, fabricación<em>y elaboración</em></h2>
            <p className="tl-txt">Trabajamos el oro en nuestro propio taller. Repara, crea o transforma tu joya con quien la hace.</p>
            <div className="tl-cta">
              <button type="button" className="mw-btn solid" data-cotizar="personalizado">Cotizar mi joya</button>
              {wa !== '#' && <a className="mw-btn" href={msg(`Hola ${marca}, quiero consultar por el taller.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
            </div>
          </div>

          <figure className="tl-anillo">
            <div className="tl-foto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={IMAGEN} alt="Joyeros en miniatura elaborando un anillo de oro con diamante" width={736} height={1104} loading="lazy" decoding="async" />
            </div>
            <figcaption>Hecho a mano</figcaption>
          </figure>
        </div>

        <details className="tl-mas">
          <summary>Ver servicios del taller</summary>
          <div className="tl-serv">
            {SERVICIOS.map((s) => (
              <div className="tl-s" key={s.t}><h4>{s.t}</h4><p>{s.d}</p></div>
            ))}
          </div>
        </details>

        <div className="tl-fis">
          <div>
            <h4>Ventas físicas</h4>
            <p>Ven a ver las piezas en persona y te asesoramos en el momento.</p>
            <a className="tl-lugar" href="#mapa-local">{LUGAR}</a>
            {horario && <p>{horario}</p>}
          </div>
          <div className="tl-cta">
            {/* Este botón abre CotizacionModal (escucha cualquier [data-cotizar]) */}
            <button type="button" className="mw-btn" data-cotizar="reparacion">Cotizar reparación</button>
            <a className="mw-btn" href="#mapa-local">Ver en el mapa</a>
          </div>
        </div>
      </div>
    </section>
  );
}