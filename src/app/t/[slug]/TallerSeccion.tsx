// 📁 RUTA: src/app/t/[slug]/TallerSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Diseño: foto de terciopelo de fondo + díptico (imagen del anillo y video del oro) sin marco grueso.
// Requiere en la carpeta public: taller-anillo.webp, taller-oro.mp4, taller-oro-poster.webp, terciopelo2.webp y logo-jks.webp.
import VideoPerezoso from './VideoPerezoso';

const LOGO = '/logo-jks.webp';
const FONDO = '/terciopelo2.webp';
const IMAGEN = '/taller-anillo.webp';
const VIDEO = '/taller-oro.mp4';
const POSTER = '/taller-oro-poster.webp';

/** Edita aquí los textos del taller */
const SERVICIOS = [
  { t: 'Reparación', d: 'Soldaduras, ajuste de tallas, cambio de broches y pulido para que tu joya quede como nueva.' },
  { t: 'Fabricación', d: 'Fabricamos la pieza a partir de tu idea o de una referencia, en el oro que elijas.' },
  { t: 'Elaboración de joya', d: 'Anillos, argollas, dijes y pulseras hechos a mano en nuestro taller, de principio a fin.' },
  { t: 'Rediseño', d: 'Convertimos una joya que ya no usas en una pieza nueva.' },
];

type Props = { wa: string; marca: string; direccion?: string; horario?: string };

export default function TallerSeccion({ wa, marca, direccion, horario }: Props) {
  const mapa = direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}` : '';
  const msg = (t: string) => (wa === '#' ? '#' : `${wa}${wa.includes('?') ? '&' : '?'}text=${encodeURIComponent(t)}`);

  return (
    <section id="taller" className="tl" aria-label="Taller de joyería">
      <style>{`
        .tl { position: relative; overflow: hidden; color: #f4efdc;
          background:
            linear-gradient(90deg, rgba(3,14,9,.88) 0%, rgba(3,14,9,.62) 46%, rgba(3,14,9,.30) 100%),
            url('${FONDO}') center / cover no-repeat, #0a2f20; }
        .tl::before, .tl::after { content: ""; position: absolute; left: 0; right: 0; height: 1px; background: linear-gradient(90deg, transparent, rgba(243,215,122,.7), transparent); }
        .tl::before { top: 0; } .tl::after { bottom: 0; }
        .tl-in { max-width: 1320px; margin: 0 auto; padding: 56px 40px; }

        .tl-hero { display: grid; grid-template-columns: minmax(0, .82fr) minmax(0, 1.18fr); gap: clamp(32px, 5vw, 76px); align-items: center; }
        .tl-logo { display: block; width: 84px; height: 84px; border-radius: 50%; object-fit: cover; margin-bottom: 26px; box-shadow: 0 14px 30px rgba(0,0,0,.5); }
        .tl-tag { display: flex; align-items: center; gap: 12px; font-size: 11px; font-weight: 600; letter-spacing: .3em; text-transform: uppercase; color: #e0b73f; }
        .tl-tag::before { content: ""; width: 34px; height: 1px; background: currentColor; }
        #taller h2.tl-h { margin: 18px 0 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(34px, 4vw, 58px); line-height: 1.06; letter-spacing: .01em; color: #fbf6e6; }
        .tl-h em { display: block; font-style: italic; color: #f0d680; }
        #taller p.tl-txt { margin: 22px 0 0; max-width: 40ch; font-size: 15.5px; line-height: 1.75; color: #d6dfd9; }
        .tl-cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }

        /* ── Díptico: dos piezas escalonadas, solo un filo de oro ── */
        .tl-media { display: grid; grid-template-columns: minmax(0, 1.185fr) minmax(0, 1fr); gap: clamp(12px, 1.6vw, 22px); align-items: start;
          width: min(100%, max(460px, calc((100svh - 170px) * 1.22))); justify-self: end; }
        .tl-pz { margin: 0; min-width: 0; }
        .tl-pz:nth-child(2) { margin-top: 48px; }
        .tl-foto { position: relative; overflow: hidden; border-radius: 6px; background: #05120c; box-shadow: 0 34px 60px -18px rgba(0,0,0,.75); }
        .tl-foto::after { content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(243,215,122,.38); }
        .tl-foto img, .tl-foto video { display: block; width: 100%; height: 100%; object-fit: cover; }
        .tl-foto > * { width: 100%; height: 100%; }
        .tl-img { aspect-ratio: 2 / 3; }
        .tl-img img { transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
        .tl-vid { aspect-ratio: 9 / 16; }
        .tl-pz figcaption { display: flex; align-items: center; gap: 12px; margin-top: 14px; font-family: var(--serif), Georgia, serif; font-style: italic; font-size: 17px; color: #ece3c6; }
        .tl-pz figcaption::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(224,183,63,.6), transparent); }
        @media (hover: hover) { .tl-img:hover img { transform: scale(1.05); } }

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
        #taller .tl-s p { margin: 0; font-size: 14px; line-height: 1.65; color: #cdd8d1; }

        /* ── Ventas físicas ── */
        .tl-fis { display: flex; gap: 22px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-top: 30px; }
        .tl-fis h4 { margin: 0 0 4px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 26px; color: #fbf6e6; }
        #taller .tl-fis p { margin: 2px 0; font-size: 14px; color: #cdd8d1; }
        .tl-fis .tl-cta { margin-top: 0; }

        @media (max-width: 900px) {
          .tl { background: linear-gradient(180deg, rgba(3,14,9,.82), rgba(3,14,9,.55)), url('${FONDO}') center / cover no-repeat, #0a2f20; }
          .tl-in { padding: 36px 18px 40px; }
          .tl-hero { grid-template-columns: minmax(0, 1fr); gap: 30px; }
          .tl-logo { width: 68px; height: 68px; margin-bottom: 18px; }
          .tl-cta .mw-btn { flex: 1 1 140px; min-height: 48px; padding-left: 14px; padding-right: 14px; }
          .tl-media { width: 100%; max-width: 560px; justify-self: center; gap: 10px; }
          .tl-pz:nth-child(2) { margin-top: 28px; }
          .tl-pz figcaption { font-size: 14px; gap: 8px; margin-top: 10px; }
          .tl-mas { margin-top: 30px; }
          .tl-serv { grid-template-columns: minmax(0, 1fr); gap: 18px; }
          .tl-fis .tl-cta, .tl-fis .mw-btn { width: 100%; flex: none; }
        }
        @media (prefers-reduced-motion: reduce) { .tl-img img { transition: none; } }
      `}</style>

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

          <div className="tl-media">
            <figure className="tl-pz">
              <div className="tl-foto tl-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={IMAGEN} alt="Joyeros en miniatura elaborando un anillo de oro con diamante" width={736} height={1104} loading="lazy" decoding="async" />
              </div>
              <figcaption>Hecho a mano</figcaption>
            </figure>
            <figure className="tl-pz">
              <div className="tl-foto tl-vid">
                <VideoPerezoso src={VIDEO} poster={POSTER} label="Del oro fundido a la cadena terminada" />
              </div>
              <figcaption>Del oro fundido</figcaption>
            </figure>
          </div>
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
            {direccion && <p>{direccion}</p>}
            {horario && <p>{horario}</p>}
          </div>
          <div className="tl-cta">
            {/* Estos botones abren CotizacionModal (escucha cualquier [data-cotizar]) */}
            <button type="button" className="mw-btn" data-cotizar="reparacion">Cotizar reparación</button>
            {mapa && <a className="mw-btn" href={mapa} target="_blank" rel="noopener noreferrer">Cómo llegar</a>}
          </div>
        </div>
      </div>
    </section>
  );
}