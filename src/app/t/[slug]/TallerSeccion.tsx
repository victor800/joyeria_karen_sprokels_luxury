// 📁 RUTA: src/app/t/[slug]/TallerSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Optimizado: el video "fundido" ya no se descarga al abrir la página (VideoPerezoso: carga cerca de pantalla y se pausa al salir).
// Requiere haber creado antes: public/taller-web.mp4, public/fundido-web.mp4, public/fundido-poster.webp (comandos ffmpeg) y public/logo-jks.webp.
import SeccionHero from './SeccionHero';
import VideoPerezoso from './VideoPerezoso';

const LOGO = '/logo-jks.webp';
const VIDEO_HERO = '/taller-web.mp4';
const VIDEO_FUNDIDO = '/fundido-pro.mp4';
const POSTER_FUNDIDO = '/fundido-poster-pro.webp';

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
    <SeccionHero
      id="taller"
      logo={LOGO}
      alt={`Taller ${marca}`}
      tag="Taller de joyería"
      titulo={<>Reparación,<br />fabricación<br />y elaboración</>}
      texto="Trabajamos el oro en nuestro propio taller. Repara, crea o transforma tu joya con quien la hace."
      video={VIDEO_HERO}
      videos={[VIDEO_HERO, VIDEO_FUNDIDO]}
      textos={[
        { a: 'Taller', b: 'de joyería', s: 'Hecho a mano' },
        { a: 'Del oro', b: 'fundido', s: 'Proceso en vivo' },
      ]}
      wa={wa}
      msgWa={`Hola ${marca}, quiero consultar por el taller.`}
    >
      <style>{`
        .tl-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 34px; align-items: center; }

        /* ───── Video premium: marco de oro, halo, zoom lento y reflejo ───── */
        .tl-vid { position: relative; isolation: isolate; margin: 0; padding: 7px; border-radius: 24px;
          background: linear-gradient(135deg, #f0d680 0%, #b08d3c 35%, #fff4c7 52%, #e0b73f 70%, #8a6a22 100%);
          box-shadow: 0 28px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(224,183,63,.35);
          transition: transform .6s cubic-bezier(.2,.7,.2,1), box-shadow .6s; }
        .tl-vid::before { content: ""; position: absolute; inset: -8% -6%; z-index: -1; border-radius: 50%;
          background: radial-gradient(ellipse, rgba(224,183,63,.28), rgba(15,95,59,.25) 50%, transparent 72%); filter: blur(34px); animation: tl-halo 6s ease-in-out infinite; }
        .tl-vid:hover { transform: translateY(-6px); box-shadow: 0 40px 80px rgba(0,0,0,.6), 0 0 0 1px rgba(240,214,128,.6), 0 0 50px rgba(224,183,63,.25); }
        .tl-vid-in { position: relative; overflow: hidden; border-radius: 17px; background: #000; border: 1px solid rgba(3,12,8,.9); }
        .tl-vid-in video { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; transform: scale(1.04); animation: tl-zoom 22s ease-in-out infinite alternate; }
        /* viñeta y reflejo que cruza el video */
        .tl-vid-in::before { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
          background: radial-gradient(ellipse 85% 85% at 50% 45%, transparent 55%, rgba(3,12,8,.55) 100%), linear-gradient(0deg, rgba(3,12,8,.85) 0%, transparent 38%); }
        .tl-vid-in::after { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
          background: linear-gradient(115deg, transparent 38%, rgba(255,244,199,.22) 50%, transparent 62%); background-size: 260% 100%; animation: tl-reflejo 7s ease-in-out infinite; }
        .tl-live { position: absolute; top: 14px; left: 14px; z-index: 3; display: inline-flex; align-items: center; gap: 9px; padding: 7px 14px 7px 12px; border-radius: 99px;
          font-size: 10.5px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: #f0d680; background: rgba(3,12,8,.6); backdrop-filter: blur(8px); border: 1px solid rgba(224,183,63,.5); }
        .tl-live::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 0 rgba(74,222,128,.6); animation: tl-vivo 2s ease-out infinite; }
        .tl-vid figcaption { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; padding: 40px 20px 18px; pointer-events: none; font-family: var(--serif), Georgia, serif; font-size: 22px; line-height: 1.2; color: #fbf6e6; text-shadow: 0 2px 14px rgba(0,0,0,.7); }
        .tl-vid figcaption small { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font: 600 10.5px/1 system-ui, sans-serif; letter-spacing: .26em; text-transform: uppercase; color: var(--o2); }
        .tl-vid figcaption small::before { content: ""; width: 28px; height: 1px; background: var(--o2); }
        @keyframes tl-zoom { to { transform: scale(1.12); } }
        @keyframes tl-reflejo { 0% { background-position: 130% 0; } 60%, 100% { background-position: -80% 0; } }
        @keyframes tl-halo { 0%, 100% { opacity: .65; transform: scale(.96); } 50% { opacity: 1; transform: scale(1.04); } }
        @keyframes tl-vivo { to { box-shadow: 0 0 0 9px rgba(74,222,128,0); } }

        /* ───── Servicios numerados ───── */
        .tl-serv { display: grid; gap: 14px; counter-reset: tls; }
        .tl-s { position: relative; padding: 18px 20px 18px 74px; border-radius: 16px; border: 1px solid rgba(224,183,63,.3); overflow: hidden;
          background: linear-gradient(175deg, #0c3322, #07140e 60%, #030806); box-shadow: 0 12px 28px rgba(0,0,0,.35);
          transition: transform .4s cubic-bezier(.2,.7,.2,1), border-color .3s, box-shadow .4s; }
        .tl-s::before { counter-increment: tls; content: "0" counter(tls); position: absolute; left: 18px; top: 50%; transform: translateY(-50%);
          font: 500 34px/1 var(--serif), Georgia, serif; background: linear-gradient(180deg, #fff4c7, #b08d3c); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }
        .tl-s::after { content: ""; position: absolute; left: 0; top: 14%; bottom: 14%; width: 3px; border-radius: 0 3px 3px 0; background: linear-gradient(180deg, var(--o3), var(--o)); opacity: .55; transition: opacity .3s, top .3s, bottom .3s; }
        .tl-s:hover { transform: translateX(8px); border-color: var(--o3); box-shadow: 0 18px 38px rgba(0,0,0,.5), 0 0 28px rgba(224,183,63,.16); }
        .tl-s:hover::after { opacity: 1; top: 0; bottom: 0; }
        .tl-s h4 { margin: 0 0 6px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 21px; color: #f0d680; }
        .tl-s p { margin: 0; font-size: 14px; line-height: 1.6; color: #c5d0c8; }

        /* ───── Ventas físicas ───── */
        .tl-fis { position: relative; overflow: hidden; margin-top: 34px; display: flex; gap: 20px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 26px 28px; border-radius: 20px;
          border: 1px solid rgba(224,183,63,.5); background: linear-gradient(135deg, rgba(224,183,63,.09), rgba(15,95,59,.22)); box-shadow: 0 18px 40px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.06); }
        .tl-fis::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--o2), transparent); }
        .tl-fis h4 { margin: 0 0 6px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 26px; color: #fbf6e6; }
        .tl-fis p { margin: 2px 0; font-size: 14px; color: #c5d0c8; }
        .tl-fis .mw-cta { flex-shrink: 0; flex-wrap: wrap; }

        @media (max-width: 860px) {
          .tl-grid { grid-template-columns: 1fr; gap: 26px; }
          .tl-vid-in video { aspect-ratio: 4 / 3; }
          .tl-vid figcaption { font-size: 19px; }
          .tl-s { padding: 16px 16px 16px 62px; } .tl-s::before { left: 14px; font-size: 28px; }
          .tl-s:hover { transform: none; }
          .tl-fis { padding: 22px 18px; }
          .tl-fis .mw-cta, .tl-fis .mw-btn { width: 100%; }
          /* en celular se apaga el zoom lento del video: ahorra procesador */
          .tl-vid-in video { animation: none; transform: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .tl-vid, .tl-s { transition: none; }
          .tl-vid::before, .tl-vid-in video, .tl-vid-in::after, .tl-live::before { animation: none !important; }
        }
      `}</style>

      <div className="mw-tit"><small>Nuestro taller</small><h3>Del fundido a la joya terminada</h3><i /></div>

      <div className="tl-grid">
        <figure className="tl-vid">
          <div className="tl-vid-in">
            <VideoPerezoso src={VIDEO_FUNDIDO} poster={POSTER_FUNDIDO} label="Proceso de fundición del oro" />
            <span className="tl-live">En el taller</span>
            <figcaption>
              <small>Hecho a mano</small>
              El oro, fundido en el taller
            </figcaption>
          </div>
        </figure>
        <div className="tl-serv">
          {SERVICIOS.map((s) => (
            <div className="tl-s" key={s.t}><h4>{s.t}</h4><p>{s.d}</p></div>
          ))}
        </div>
      </div>

      <div className="tl-fis">
        <div>
          <h4>Ventas físicas</h4>
          <p>Ven a ver las piezas en persona y te asesoramos en el momento.</p>
          {direccion && <p>{direccion}</p>}
          {horario && <p>{horario}</p>}
        </div>
        <div className="mw-cta">
          {/* Estos botones abren CotizacionModal (escucha cualquier [data-cotizar]); la solicitud se guarda en la hoja "Personalizados" */}
          <button type="button" className="mw-btn solid" data-cotizar="reparacion">Cotizar reparación</button>
          <button type="button" className="mw-btn" data-cotizar="personalizado">Cotizar joya a medida</button>
          {wa !== '#' && <a className="mw-btn" href={msg(`Hola ${marca}, quiero consultar por el taller.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {mapa && <a className="mw-btn" href={mapa} target="_blank" rel="noopener noreferrer">Cómo llegar</a>}
        </div>
      </div>
    </SeccionHero>
  );
}