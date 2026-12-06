// 📁 RUTA: src/app/t/[slug]/CompraOro.tsx   (ARCHIVO NUEVO)
// Sección "Compra de oro": lingote interactivo (se inclina con el mouse y brilla), selector de quilates y peso, y botón de WhatsApp de Hans para COTIZAR.
// No muestra precios: el cliente arma su solicitud (24K o 18K + gramos) y la tienda responde la cotización por WhatsApp.
// La imagen va en /public/compra-oro.webp
'use client';

import Image from 'next/image';
import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Banknote, Minus, Plus, Scale, ShieldCheck, MessageCircle } from 'lucide-react';

/* ═══════════════════════════════════════════════
   ⚙️  TEXTOS Y VALORES EDITABLES
   ═══════════════════════════════════════════════ */
/** Beneficios (cámbialos por lo que realmente ofrece la tienda) */
const BENEFICIOS: { t: string; d: string; i: ReactNode }[] = [
  { t: 'Avalúo transparente', d: 'Pesamos y probamos tu oro frente a ti.', i: <Scale size={20} strokeWidth={1.7} /> },
  { t: 'Cotización sin compromiso', d: 'Te respondemos por WhatsApp con tu cotización.', i: <ShieldCheck size={20} strokeWidth={1.7} /> },
  { t: 'Atención directa', d: 'Coordinamos tu cita por WhatsApp.', i: <Banknote size={20} strokeWidth={1.7} /> },
];

/** Qué piezas compran */
const COMPRAMOS = ['Cadenas', 'Anillos', 'Aretes', 'Pulseras', 'Dijes', 'Lingotes', 'Oro roto'];

const QUILATES = [24, 18];
const G_MIN = 1;
const G_MAX = 120;

export default function CompraOro({ wa, imagen = '/compra-oro.webp', fondo = '/terciopelo2.webp', adorno }: {
  wa: string;           // enlace wa.me de Hans
  imagen?: string;
  fondo?: string;
  adorno?: ReactNode;   // destellos de diamante (viene de page.tsx)
}) {
  const [k, setK] = useState(18);
  const [g, setG] = useState(10);
  const marco = useRef<HTMLDivElement>(null);

  /* Inclinación 3D con el mouse (se pinta directo en el DOM, sin re-renderizar) */
  const mover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = marco.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${((x - 0.5) * 14).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 10).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    el.dataset.on = '1';
  };
  const salir = () => {
    const el = marco.current;
    if (!el) return;
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
    el.dataset.on = '';
  };

  /* Mensaje de WhatsApp con lo que armó el cliente */
  const mensaje = [
    'Hola, Joyería Hans 👋',
    'Quiero cotizar la venta de mi oro.',
    '',
    `• Quilates: ${k}K`,
    `• Peso aproximado: ${g} g`,
    '',
    '¿Me ayudan con la cotización? ¡Gracias!',
  ].join('\n');
  const enlace = wa === '#' ? '#' : `${wa}${wa.includes('?') ? '&' : '?'}text=${encodeURIComponent(mensaje)}`;

  return (
    <section className="co" id="compra-oro" style={{ '--co-fondo': `url('${fondo}')` } as CSSProperties}>
      <style>{CSS}</style>
      {adorno}

      <div className="co-in">
        {/* ───── Imagen ───── */}
        <div className="co-visual" onPointerMove={mover} onPointerLeave={salir}>
          <div className="co-aura" aria-hidden />
          <div className="co-marco" ref={marco}>
            <Image src={imagen} alt="Lingote de oro sobre terciopelo negro" fill sizes="(max-width: 900px) 86vw, 440px" quality={85} />
            <span className="co-sombra" aria-hidden />
            <span className="co-brillo" aria-hidden />
            <span className="co-barrido" aria-hidden />
          </div>
          <span className="co-chip a" aria-hidden><i /> Compra de oro</span>
          <span className="co-chip b" aria-hidden>24K · 18K</span>
        </div>

        {/* ───── Texto + calculadora ───── */}
        <div className="co-txt">
          <span className="co-kick">Compra de oro</span>
          <h2 className="co-h">Convierte tu <span className="mw-oroTxt">oro</span> en dinero</h2>
          <p className="co-p">¿Tienes joyas que ya no usas, oro roto o un lingote? Te lo valoramos con báscula y prueba de quilates. Escríbenos y te cotizamos.</p>

          <ul className="co-tags" aria-label="Qué compramos">
            {COMPRAMOS.map((t) => <li key={t}>{t}</li>)}
          </ul>

          <div className="co-calc">
            <div className="co-calc-h">
              <b>Cotiza tu oro</b>
              <small>Sin precio fijo, te respondemos</small>
            </div>

            <div className="co-quil" role="group" aria-label="Quilates">
              {QUILATES.map((q) => (
                <button key={q} type="button" aria-pressed={q === k} onClick={() => setK(q)}>{q}K</button>
              ))}
            </div>

            <div className="co-peso">
              <label htmlFor="co-g">Peso aproximado</label>
              <div className="co-peso-r">
                <button type="button" aria-label="Menos un gramo" disabled={g <= G_MIN} onClick={() => setG((x) => Math.max(G_MIN, x - 1))}><Minus size={16} strokeWidth={2.2} /></button>
                <input id="co-g" type="range" min={G_MIN} max={G_MAX} step={1} value={g} onChange={(e) => setG(Number(e.target.value))} />
                <button type="button" aria-label="Más un gramo" disabled={g >= G_MAX} onClick={() => setG((x) => Math.min(G_MAX, x + 1))}><Plus size={16} strokeWidth={2.2} /></button>
                <output htmlFor="co-g"><b>{g}</b> g</output>
              </div>
            </div>

            <div className="co-res" aria-live="polite">
              <span>Tu solicitud</span>
              <b>{k}K · {g} g</b>
              <em>Te respondemos con la cotización por WhatsApp</em>
            </div>
          </div>

          <a className="co-cta" href={enlace} target={wa === '#' ? undefined : '_blank'} rel="noopener noreferrer">
            <MessageCircle size={20} strokeWidth={2} aria-hidden />
            <span>Cotizar mi oro por WhatsApp</span>
          </a>
          <p className="co-nota">Te enviamos la cotización por WhatsApp. El avalúo final se confirma en la tienda, después de pesar y probar tu oro.</p>

          <ul className="co-ben">
            {BENEFICIOS.map((b) => (
              <li key={b.t}>
                <span aria-hidden>{b.i}</span>
                <div><b>{b.t}</b><small>{b.d}</small></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const CSS = `
.co { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; padding: 88px 28px 96px; scroll-margin-top: 68px;
  background:
    radial-gradient(ellipse 60% 55% at 18% 18%, rgba(255,236,170,.16), transparent 65%),
    radial-gradient(ellipse 55% 50% at 90% 95%, rgba(240,214,128,.12), transparent 62%),
    linear-gradient(180deg, rgba(3,14,9,.58), rgba(3,14,9,.78)),
    var(--co-fondo) center / cover no-repeat,
    #04130c;
  content-visibility: auto; contain-intrinsic-size: auto 860px; }
/* cadena dorada superior, como en las demás secciones */
.co::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 8px; z-index: 3; background: repeating-linear-gradient(90deg, #b08d3c 0 10px, #f0d680 10px 16px, #b08d3c 16px 24px); }
.co > .dz { z-index: 1; }

.co-in { position: relative; z-index: 2; max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, .86fr) minmax(0, 1.14fr); gap: clamp(32px, 5.5vw, 76px); align-items: center; }

/* ── Imagen ── */
.co-visual { position: relative; width: min(100%, 440px); justify-self: center; perspective: 1100px; animation: co-flota 7s ease-in-out infinite; }
@keyframes co-flota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
.co-aura { position: absolute; inset: -14% -18%; z-index: 0; pointer-events: none; background: radial-gradient(ellipse 55% 50% at 50% 50%, rgba(240,214,128,.34), rgba(224,183,63,.08) 50%, transparent 72%); animation: co-aura 5s ease-in-out infinite; }
@keyframes co-aura { 0%, 100% { opacity: .55; transform: scale(.96); } 50% { opacity: 1; transform: scale(1.04); } }
.co-marco { --rx: 0deg; --ry: 0deg; --gx: 30%; --gy: 20%;
  position: relative; z-index: 1; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 28px; border: 1px solid rgba(240,214,128,.75); background: #050a07;
  box-shadow: 0 34px 70px rgba(0,0,0,.55), 0 0 0 7px rgba(240,214,128,.09), 0 0 64px rgba(224,183,63,.24);
  transform: rotateX(var(--rx)) rotateY(var(--ry)); transition: transform .28s ease-out, box-shadow .3s; will-change: transform; }
.co-marco[data-on="1"] { box-shadow: 0 40px 80px rgba(0,0,0,.6), 0 0 0 7px rgba(240,214,128,.16), 0 0 90px rgba(224,183,63,.4); }
.co-marco img { object-fit: cover; object-position: 50% 42%; }
.co-sombra { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(2,8,5,.28) 0%, transparent 28%, transparent 66%, rgba(2,8,5,.5) 100%); }
/* Reflejo que sigue al mouse */
.co-brillo { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .3s; background: radial-gradient(circle at var(--gx) var(--gy), rgba(255,244,199,.5), rgba(255,244,199,.12) 28%, transparent 52%); }
.co-marco[data-on="1"] .co-brillo { opacity: 1; }
/* Destello que cruza de vez en cuando */
.co-barrido { position: absolute; top: 0; bottom: 0; left: -70%; width: 45%; pointer-events: none; background: linear-gradient(105deg, transparent, rgba(255,247,214,.5), transparent); transform: translateX(0) skewX(-18deg); animation: co-barrido 6.5s ease-in-out infinite; }
@keyframes co-barrido { 0%, 55% { transform: translateX(0) skewX(-18deg); } 100% { transform: translateX(520%) skewX(-18deg); } }

.co-chip { position: absolute; z-index: 3; display: inline-flex; align-items: center; gap: 9px; padding: 9px 15px; border-radius: 999px; white-space: nowrap; pointer-events: none;
  font: 600 11.5px/1 system-ui, -apple-system, 'Segoe UI', sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #1a1405;
  background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); box-shadow: 0 12px 26px rgba(0,0,0,.45); }
.co-chip i { width: 8px; height: 8px; border-radius: 50%; background: #0b4a2e; box-shadow: 0 0 0 3px rgba(11,74,46,.22); }
.co-chip.a { top: 22px; left: -16px; animation: co-chip 6s ease-in-out infinite; }
.co-chip.b { bottom: 30px; right: -16px; color: #f4efdc; background: linear-gradient(160deg, rgba(6,32,22,.94), rgba(2,10,6,.96)); border: 1px solid rgba(240,214,128,.6); font-variant-numeric: lining-nums tabular-nums; animation: co-chip 6s ease-in-out -3s infinite; }
@keyframes co-chip { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }

/* ── Texto ── */
.co-txt { display: grid; gap: 18px; min-width: 0; }
.co-kick { display: inline-flex; align-items: center; gap: 14px; font-size: 11px; font-weight: 600; letter-spacing: .36em; text-transform: uppercase; color: var(--o3, #f0d680); }
.co-kick::before { content: ""; width: 38px; height: 1px; background: linear-gradient(90deg, transparent, var(--o3, #f0d680)); }
.co-h { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(36px, 4.6vw, 60px); line-height: 1.04; color: #fbf6e6; text-shadow: 0 4px 28px rgba(0,0,0,.55); }
.co-p { margin: 0; max-width: 54ch; font-size: 15.5px; font-weight: 300; line-height: 1.7; color: #e1ece5; text-shadow: 0 2px 12px rgba(0,0,0,.55); }

.co-tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.co-tags li { padding: 7px 14px; border-radius: 999px; font-size: 12.5px; color: #f3dc8f; border: 1px solid rgba(240,214,128,.5); background: rgba(8,44,30,.4); }

/* ── Calculadora ── */
.co-calc { display: grid; gap: 16px; padding: 20px 22px 22px; border-radius: 22px; border: 1px solid rgba(243,215,122,.5);
  background: linear-gradient(165deg, rgba(14,70,46,.62), rgba(4,20,13,.82) 72%); box-shadow: 0 26px 60px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,236,170,.25); }
.co-calc-h { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.co-calc-h b { font: 600 12px/1 system-ui, sans-serif; letter-spacing: .24em; text-transform: uppercase; color: #f0d680; }
.co-calc-h small { font-size: 11.5px; color: #9fb7a8; }

.co-quil { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.co-quil button { min-height: 44px; border-radius: 12px; cursor: pointer; font: 700 14px/1 system-ui, sans-serif; letter-spacing: .04em; color: #d6e0d9; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.16); transition: color .2s, background .2s, border-color .2s, transform .2s; }
.co-quil button:hover { border-color: rgba(240,214,128,.7); color: #fff; }
.co-quil button[aria-pressed="true"] { color: #1a1405; border-color: transparent; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); transform: translateY(-1px); }

.co-peso { display: grid; gap: 8px; }
.co-peso label { font-size: 12px; font-weight: 600; letter-spacing: .04em; color: #b9c4be; }
.co-peso-r { display: grid; grid-template-columns: 36px minmax(0, 1fr) 36px auto; align-items: center; gap: 10px; }
.co-peso-r button { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: #f0d680; background: rgba(255,255,255,.06); border: 1px solid rgba(224,183,63,.5); }
.co-peso-r button:hover:not(:disabled) { background: rgba(224,183,63,.22); }
.co-peso-r button:disabled { opacity: .3; cursor: not-allowed; }
.co-peso-r input[type="range"] { width: 100%; height: 30px; accent-color: #e0b73f; cursor: pointer; background: none; }
.co-peso-r output { min-width: 58px; text-align: right; font-size: 13px; color: #b9c4be; }
.co-peso-r output b { font: 700 20px/1 system-ui, sans-serif; color: #fff4c7; font-variant-numeric: lining-nums tabular-nums; }

.co-res { display: grid; gap: 4px; padding: 14px 16px; border-radius: 16px; text-align: center; border: 1px dashed rgba(240,214,128,.55); background: rgba(224,183,63,.07); }
.co-res span { font-size: 11.5px; letter-spacing: .2em; text-transform: uppercase; color: #cfe0d5; }
.co-res b { font: 700 clamp(30px, 4vw, 40px)/1.1 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #f6dd8e; font-variant-numeric: lining-nums tabular-nums; text-shadow: 0 0 26px rgba(240,214,128,.35); }
.co-res em { font-style: normal; font-size: 12px; color: #9fb7a8; }

/* ── Botón de WhatsApp ── */
.co-cta { position: relative; display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 58px; padding: 0 28px; border-radius: 999px; font: 700 14px/1 system-ui, -apple-system, 'Segoe UI', sans-serif; letter-spacing: .12em; text-transform: uppercase;
  color: #1a1405 !important; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); box-shadow: 0 16px 34px rgba(0,0,0,.4); transition: transform .25s, filter .25s; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.co-cta:hover { transform: translateY(-3px); filter: brightness(1.07); }
.co-cta:focus-visible { outline: 2px solid #fff4c7; outline-offset: 3px; }
.co-cta::after { content: ""; position: absolute; inset: 0; border-radius: inherit; border: 2px solid rgba(240,214,128,.75); pointer-events: none; animation: co-pulso 2.6s ease-out infinite; }
@keyframes co-pulso { 0% { transform: scale(1); opacity: .8; } 70%, 100% { transform: scale(1.14, 1.4); opacity: 0; } }
.co-nota { margin: -6px 0 0; text-align: center; font-size: 12px; line-height: 1.5; color: #9fb7a8; }

.co-ben { list-style: none; margin: 4px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.co-ben li { display: grid; gap: 10px; justify-items: start; padding: 14px; border-radius: 16px; border: 1px solid rgba(240,214,128,.28); background: rgba(4,20,13,.55); }
.co-ben li > span { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; color: #f0d680; border: 1px solid rgba(240,214,128,.55); background: rgba(224,183,63,.1); }
.co-ben b { display: block; font-size: 13.5px; font-weight: 600; color: #fbf6e6; margin-bottom: 3px; }
.co-ben small { display: block; font-size: 12px; line-height: 1.45; color: #b9c8be; }

/* ── Celular ── */
@media (max-width: 900px) {
  .co { padding: 56px 16px 64px; }
  .co-in { grid-template-columns: minmax(0, 1fr); gap: 34px; }
  .co-visual { width: min(86%, 360px); }
  .co-marco { aspect-ratio: 4 / 5; border-radius: 24px; }
  .co-chip { padding: 8px 12px; font-size: 10.5px; }
  .co-chip.a { left: -8px; top: 16px; } .co-chip.b { right: -8px; bottom: 22px; }
  .co-txt { gap: 16px; }
  .co-h, .co-p, .co-kick { text-align: center; }
  .co-kick { justify-self: center; }
  .co-kick::after { content: ""; width: 38px; height: 1px; background: linear-gradient(270deg, transparent, var(--o3, #f0d680)); }
  .co-p { margin-inline: auto; font-size: 14.5px; }
  .co-tags { justify-content: center; }
  .co-calc { padding: 18px 16px 18px; }
  .co-ben { grid-template-columns: 1fr; }
  .co-ben li { grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 12px; padding: 12px 14px; }
  /* en el celular: sin movimiento continuo que cueste batería; el botón y el reflejo se quedan */
  .co-visual, .co-aura, .co-chip { animation: none; }
  .co-marco { will-change: auto; }
}
@media (max-width: 420px) {
  .co-peso-r { grid-template-columns: 34px minmax(0, 1fr) 34px; }
  .co-peso-r output { grid-column: 1 / -1; text-align: center; }
  .co-cta { padding: 0 18px; font-size: 13px; letter-spacing: .08em; }
}
@media (prefers-reduced-motion: reduce) {
  .co-visual, .co-aura, .co-chip, .co-barrido, .co-cta::after { animation: none !important; }
  .co-marco { transition: none; }
}
`;