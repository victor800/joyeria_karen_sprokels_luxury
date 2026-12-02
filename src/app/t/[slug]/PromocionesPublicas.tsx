// 📁 RUTA: src/app/t/[slug]/PromocionesPublicas.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Versión "alta joyería": un solo dorado mate en líneas finas, tarjetas rectangulares con filete,
// descuento en serif cursiva, botones de línea fina, pasos con números romanos y mucho aire.
// Conserva la FOTO de terciopelo (/terciopelo2.webp en la carpeta public) como fondo continuo, web y móvil.
// El componente trae su propia <section id="promociones">: en page.tsx va SIN envolver.
// Fondo: velo más ligero y foto un poco más viva para que el terciopelo se vea.
'use client';

import { useCallback, useEffect, useRef, useState, type ImgHTMLAttributes, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';

export type PromoP = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  tipo: 'porcentaje' | 'monto';
  valor: number;
  hasta: string; // AAAA-MM-DD
  dias: number; // días que le quedan (calculado en el servidor)
  fotoUrl: string; // ya resuelta con rutaFoto()
  /** Opcional: usos que quedan (null = ilimitado) */
  restantes?: number | null;
};

/* Foto de terciopelo del fondo (carpeta /public). El nombre debe coincidir EXACTO con el archivo. */
const FONDO_PROMOS = '/terciopelo2.webp';

/* Mismas claves/eventos que usa CatalogoPublico (carrito) */
const LS_CUPON = 'mw-cupon';
const EV_CARRITO = 'mw-carrito';
const EV_ABRIR = 'mw-abrir-carrito';

const ROMANOS = ['I', 'II', 'III'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

const fechaLarga = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return m && d ? `${d} ${MESES[m - 1]} ${y}` : iso;
};
const valorDesc = (p: PromoP) => (p.tipo === 'porcentaje' ? `−${p.valor}%` : `−$${numero.format(p.valor)}`);
const pista = (dias: number) => (dias <= 0 ? 'Termina hoy' : dias === 1 ? 'Termina mañana' : `Quedan ${dias} días`);

const ic = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

function leerCupon(): string {
  try {
    const v = localStorage.getItem(LS_CUPON);
    return v ? String((JSON.parse(v) as { codigo?: string }).codigo ?? '') : '';
  } catch {
    return '';
  }
}

/* ═══════════════════════════════════════════════════════════
   Imágenes optimizadas (WebP/AVIF vía /_next/image)
   - Solo se optimizan las fotos de Vercel Blob y las rutas locales sin query.
   - Si /_next/image falla, vuelve solo a la URL original.
   ═══════════════════════════════════════════════════════════ */
const HOST_BLOB = 'public.blob.vercel-storage.com';

function optimizar(url: string | undefined, w: number): string {
  if (!url) return '';
  try {
    const u = new URL(url, 'https://local.invalid');
    const remoto = u.hostname.endsWith(HOST_BLOB);
    const localEstatico = u.hostname === 'local.invalid' && !u.search
      && /\.(jpe?g|png|webp|avif)$/i.test(u.pathname);
    if (!remoto && !localEstatico) return url;
    return `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;
  } catch {
    return url;
  }
}

const alFallar = (original: string) => (e: SyntheticEvent<HTMLImageElement>) => {
  const el = e.currentTarget;
  if (el.dataset.fb || !original) return;
  el.dataset.fb = '1';
  el.src = original;
};

/** <img> con respaldo seguro: si la imagen ya falló ANTES de que React conectara el onError (pasa con el HTML del servidor),
    lo detecta al montar y vuelve a la URL original. */
function Img({ src, original, alt = '', ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string; original: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.dataset.fb && el.complete && el.naturalWidth === 0 && original && el.getAttribute('src') !== original) {
      el.dataset.fb = '1';
      el.src = original;
    }
  }, [src, original]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} onError={alFallar(original)} {...rest} />;
}

/** Visor de foto ampliada: clic fuera, × o Escape para cerrar */
function VisorFoto({ p, logo, onCerrar }: { p: PromoP; logo?: string; onCerrar: () => void }) {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', alTeclear);
    return () => {
      window.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = previo;
    };
  }, [onCerrar]);

  return createPortal(
    <div className="pm-visor" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Foto de ${p.nombre}`}>
      <style>{CSS_VISOR}</style>
      <button type="button" className="pm-visor-x" onClick={onCerrar} aria-label="Cerrar">×</button>
      <div className="pm-visor-marco" onClick={(e) => e.stopPropagation()}>
        <Img className="pm-visor-foto" src={optimizar(p.fotoUrl, 1200)} original={p.fotoUrl} alt={p.nombre} decoding="async" />
        {logo && <Img className="pm-visor-logo" src={logo} original={logo} width={44} height={44} decoding="async" />}
      </div>
      <p onClick={(e) => e.stopPropagation()}>{p.nombre} · {valorDesc(p)}</p>
    </div>,
    document.body,
  );
}

export default function PromocionesPublicas({ promos, logo }: { promos: PromoP[]; wa?: string; logo?: string }) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const [aplicado, setAplicado] = useState('');
  const [visor, setVisor] = useState<PromoP | null>(null);
  const cerrarVisor = useCallback(() => setVisor(null), []);
  const pistaRef = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState(0);
  const [nav, setNav] = useState({ ant: false, sig: false, hay: false });

  useEffect(() => {
    const sync = () => setAplicado(leerCupon());
    sync();
    window.addEventListener(EV_CARRITO, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EV_CARRITO, sync); window.removeEventListener('storage', sync); };
  }, []);

  const medir = useCallback(() => {
    const el = pistaRef.current;
    if (!el) return;
    const hijo = el.firstElementChild as HTMLElement | null;
    const paso = hijo ? hijo.offsetWidth + 28 : el.clientWidth;
    setIndice(Math.min(promos.length - 1, Math.round(el.scrollLeft / paso)));
    const hay = el.scrollWidth > el.clientWidth + 4;
    const ant = el.scrollLeft > 4;
    const sig = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    // Si nada cambió, no re-renderiza
    setNav((n) => (n.hay === hay && n.ant === ant && n.sig === sig ? n : { hay, ant, sig }));
  }, [promos.length]);

  /* Un solo cálculo por frame mientras se desliza el carrusel */
  const tick = useRef(0);
  const alScroll = useCallback(() => {
    if (tick.current) return;
    tick.current = requestAnimationFrame(() => { tick.current = 0; medir(); });
  }, [medir]);
  useEffect(() => () => { if (tick.current) cancelAnimationFrame(tick.current); }, []);

  useEffect(() => {
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [medir]);

  const mover = (dir: 1 | -1) => {
    const el = pistaRef.current;
    const hijo = el?.firstElementChild as HTMLElement | null;
    if (el && hijo) el.scrollBy({ left: dir * (hijo.offsetWidth + 28), behavior: 'smooth' });
  };
  const irA = (i: number) => {
    const el = pistaRef.current;
    const hijo = el?.firstElementChild as HTMLElement | null;
    if (el && hijo) el.scrollTo({ left: i * (hijo.offsetWidth + 28), behavior: 'smooth' });
  };

  async function copiar(p: PromoP) {
    try {
      await navigator.clipboard.writeText(p.codigo);
      setCopiado(p.id);
      setTimeout(() => setCopiado((c) => (c === p.id ? null : c)), 1800);
    } catch {
      /* sin portapapeles: el código igual se ve */
    }
  }

  function aplicar(p: PromoP) {
    try {
      localStorage.setItem(LS_CUPON, JSON.stringify({
        codigo: p.codigo, nombre: p.nombre, tipo: p.tipo, valor: p.valor, hasta: p.hasta,
      }));
    } catch { /* modo privado */ }
    setAplicado(p.codigo);
    window.dispatchEvent(new Event(EV_CARRITO));
    window.dispatchEvent(new Event(EV_ABRIR)); // abre el carrito para ver el descuento
  }

  const hayAplicado = promos.some((p) => p.codigo === aplicado);

  return (
    <section className="pr" id="promociones">
      <style>{CSS}</style>
      {/* Foto de terciopelo: cubre toda la sección y se funde arriba y abajo con el resto de la página */}
      <div className="pr-fondo" aria-hidden="true" />
      <div className="pr-giant" aria-hidden>Promociones</div>

      <div className="mw-wrap">
        <header className="pr-head pr-rev">
          <span className="pr-kick">Selección de temporada</span>
          <h3>Colección <em>privada</em></h3>
          <i className="pr-filete" aria-hidden="true" />
          <p>Beneficios reservados para nuestros clientes. Resérvalos en tu carrito antes de realizar tu pedido.</p>
        </header>

        <div className={`pm-vit ${promos.length === 1 ? 'uno' : ''}`}>
          <div className="pm-col">
            <div className="pm-carrusel">
              {nav.hay && (
                <button type="button" className="pm-flecha ant" onClick={() => mover(-1)} disabled={!nav.ant} aria-label="Beneficio anterior">
                  <svg {...ic} width={18} height={18}><path d="M15 5l-7 7 7 7" /></svg>
                </button>
              )}

              <div className="pm-pista" ref={pistaRef} onScroll={alScroll} tabIndex={0} aria-label="Lista de beneficios">
                {promos.map((p) => {
                  const activo = aplicado === p.codigo;
                  const urgente = p.dias <= 2;
                  const rest = p.restantes;
                  return (
                    <article key={p.id} className="pm-card pr-rev">
                      {/* Foto a sangre completa, con el beneficio en serif */}
                      <div className="pm-foto">
                        {p.fotoUrl ? (
                          <Img src={optimizar(p.fotoUrl, 720)} original={p.fotoUrl} alt={p.nombre} width={560} height={448} loading="lazy" decoding="async" />
                        ) : (
                          <span className="pm-vacio" aria-hidden="true">
                            <svg {...ic} width={48} height={48} strokeWidth={1}>
                              <path d="M6 4h12l4 5-10 11L2 9z" />
                              <path d="M2 9h20M9 4l-2 5 5 11 5-11-2-5" />
                            </svg>
                          </span>
                        )}
                        <div className="pm-velo" />
                        {p.fotoUrl && <button type="button" className="pm-zoom" onClick={() => setVisor(p)} aria-label={`Ver foto ampliada de ${p.nombre}`} />}
                        <div className="pm-desc">
                          <b>{valorDesc(p)}</b>
                          <small>{p.tipo === 'porcentaje' ? 'Beneficio exclusivo' : 'Beneficio exclusivo en COP'}</small>
                        </div>
                      </div>

                      {/* Detalle */}
                      <div className="pm-cuerpo">
                        <span className="pm-ey">Invitación</span>
                        <h4 className="pm-nom">{p.nombre}</h4>
                        <p className="pm-txt">{p.descripcion || 'Disfruta de este beneficio en piezas seleccionadas.'}</p>
                        <dl className="pm-datos">
                          <div>
                            <dt>Válido hasta</dt>
                            <dd>{fechaLarga(p.hasta)}</dd>
                          </div>
                          <div>
                            <dt>Vigencia</dt>
                            <dd className={urgente ? 'urg' : ''}>{pista(p.dias)}</dd>
                          </div>
                          <div>
                            <dt>Disponibilidad</dt>
                            <dd>{rest == null ? 'En tu pedido' : rest === 0 ? 'Agotado' : `${rest} ${rest === 1 ? 'uso' : 'usos'}`}</dd>
                          </div>
                        </dl>
                      </div>

                      {/* Código y reserva */}
                      <div className="pm-talon">
                        <button type="button" className={`pm-codigo ${copiado === p.id ? 'ok' : ''}`} onClick={() => copiar(p)} aria-label={`Copiar código ${p.codigo}`}>
                          <span className="pm-codigo-t">{p.codigo}</span>
                          <span className="pm-codigo-a">
                            <svg {...ic} width={13} height={13}>
                              {copiado === p.id ? <path d="M5 12l4 4 10-10" /> : <path d="M9 9h11v11H9zM5 15V5h10" />}
                            </svg>
                            {copiado === p.id ? 'Copiado' : 'Copiar'}
                          </span>
                        </button>
                        <button type="button" className={`pm-pedir ${activo ? 'ok' : ''}`} onClick={() => (activo ? window.dispatchEvent(new Event(EV_ABRIR)) : aplicar(p))}>
                          {activo && <svg {...ic} width={15} height={15} strokeWidth={1.8}><path d="M5 12l4 4 10-10" /></svg>}
                          {activo ? 'Beneficio reservado · Ver carrito' : 'Reservar beneficio'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {nav.hay && (
                <button type="button" className="pm-flecha sig" onClick={() => mover(1)} disabled={!nav.sig} aria-label="Beneficio siguiente">
                  <svg {...ic} width={18} height={18}><path d="M9 5l7 7-7 7" /></svg>
                </button>
              )}
            </div>

            {nav.hay && (
              <div className="pm-puntos" role="tablist" aria-label="Elegir beneficio">
                {promos.map((p, i) => (
                  <button key={p.id} type="button" role="tab" aria-selected={i === indice} aria-label={`Ir a ${p.nombre}`} className={i === indice ? 'on' : ''} onClick={() => irA(i)} />
                ))}
              </div>
            )}
          </div>

          {/* Pasos: texto sobre el terciopelo, sin caja, con numeración romana */}
          <aside className="pm-pasos-caja pr-rev" aria-label="Cómo reservar tu beneficio">
            <h4 className="pm-pasos-h">Cómo reservar <em>tu beneficio</em></h4>
            <ol className="pm-pasos">
              <li className="pm-paso">
                <span className="pm-num">{ROMANOS[0]}</span>
                <div><b>Elige tu joya</b><small>Explora el catálogo y agrégala a tu carrito.</small></div>
              </li>
              <li className={`pm-paso ${hayAplicado ? 'hecho' : ''}`}>
                <span className="pm-num">
                  {hayAplicado ? <svg {...ic} width={16} height={16} strokeWidth={1.8}><path d="M5 12l4 4 10-10" /></svg> : ROMANOS[1]}
                </span>
                <div><b>Reserva el beneficio</b><small>Pulsa «Reservar beneficio» o copia el código.</small></div>
              </li>
              <li className="pm-paso">
                <span className="pm-num">{ROMANOS[2]}</span>
                <div><b>Finaliza tu pedido</b><small>Verás tu ahorro reflejado en el total.</small></div>
              </li>
            </ol>
          </aside>
        </div>
      </div>

      {visor && <VisorFoto p={visor} logo={logo} onCerrar={cerrarVisor} />}
    </section>
  );
}

/* El visor va en un portal (fuera de la sección), por eso lleva su propio CSS */
const CSS_VISOR = `
  .pm-visor { position: fixed; inset: 0; z-index: 2000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 20px 16px;
    background: rgba(2,6,4,.95); cursor: zoom-out; animation: pm-in .25s ease; touch-action: manipulation; }
  @keyframes pm-in { from { opacity: 0; } to { opacity: 1; } }
  .pm-visor-marco { position: relative; max-width: min(94vw, 820px); cursor: default; }
  .pm-visor-foto { display: block; max-width: 100%; max-height: 78dvh; width: auto; height: auto; margin: 0 auto; object-fit: contain; border-radius: 4px;
    border: 1px solid rgba(201,178,120,.35); box-shadow: 0 24px 70px rgba(0,0,0,.65); }
  .pm-visor-logo { position: absolute; right: 12px; bottom: 12px; width: 44px; height: 44px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(201,178,120,.7); box-shadow: 0 3px 12px rgba(0,0,0,.55); pointer-events: none; }
  .pm-visor p { margin: 0; text-align: center; font-family: var(--serif, Georgia, serif); font-style: italic; font-size: 18px; letter-spacing: .02em; color: #d9c58f; }
  .pm-visor-x { position: absolute; top: 14px; right: 14px; width: 42px; height: 42px; border-radius: 50%; border: 1px solid rgba(201,178,120,.4); background: rgba(5,16,12,.8); color: #d9c58f; font-size: 24px; font-weight: 200; line-height: 1; cursor: pointer; }
  .pm-visor-x:focus-visible { outline: 1px solid #d9c58f; outline-offset: -3px; }
  @media (prefers-reduced-motion: reduce) { .pm-visor { animation: none; } }
`;

const CSS = `
  /* ───────── Paleta: un solo dorado mate, usado únicamente en líneas finas y detalles ───────── */
  .pr { --au: #c2ab72; --au-t: #d9c58f; --au-l: rgba(194,171,114,.42); --au-h: rgba(194,171,114,.22);
    position: relative; isolation: isolate; overflow: hidden; color: #efe9d8; scroll-margin-top: 68px; padding: 120px 0 112px; background: #020805;
    content-visibility: auto; contain-intrinsic-size: auto 950px; }

  /* Foto de terciopelo: cubre todo el alto (web y móvil), más viva, y se funde con el negro de arriba y de abajo → continua, sin bordes */
  .pr-fondo { position: absolute; inset: 0; z-index: -2; pointer-events: none;
    background: url('${FONDO_PROMOS}') 50% 50% / cover no-repeat, #020805;
    filter: saturate(1.12) brightness(1.12);
    -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
    mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%); }
  /* Velo oscuro más ligero: deja ver los pliegues del terciopelo y mantiene legibles textos y tarjetas */
  .pr::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background:
      radial-gradient(ellipse 55% 30% at 50% 0%, rgba(29,106,67,.18), transparent 70%),
      linear-gradient(180deg, rgba(2,8,5,.46) 0%, rgba(2,8,5,.12) 28%, rgba(2,8,5,.16) 72%, rgba(2,8,5,.56) 100%); }
  /* filete dorado finísimo arriba (sustituye la cadena gruesa) */
  .pr::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; z-index: 2;
    background: linear-gradient(90deg, transparent, var(--au) 50%, transparent); opacity: .7; }
  /* palabra de fondo casi invisible: solo da profundidad */
  .pr-giant { position: absolute; z-index: -1; left: 50%; top: 40px; transform: translateX(-50%); white-space: nowrap; pointer-events: none; user-select: none;
    font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-size: clamp(70px, 14vw, 250px); line-height: 1; letter-spacing: -.02em;
    color: transparent; -webkit-text-stroke: 1px rgba(194,171,114,.07);
    background: linear-gradient(180deg, rgba(150,215,178,.05), transparent 80%); -webkit-background-clip: text; background-clip: text; }

  /* ───────── Entrada suave al hacer scroll (solo donde el navegador lo soporta; si no, todo se ve normal) ───────── */
  @keyframes pr-rev { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @supports (animation-timeline: view()) {
    .pr-rev { animation: pr-rev linear both; animation-timeline: view(); animation-range: entry 0% entry 35%; }
  }

  /* ───────── Encabezado ───────── */
  .pr-head { text-align: center; margin-bottom: 72px; }
  .pr-kick { display: inline-block; font-size: 10.5px; font-weight: 500; letter-spacing: .38em; text-transform: uppercase; color: var(--au-t); text-shadow: 0 1px 12px rgba(0,0,0,.6); }
  .pr-head h3 { margin: 22px 0 0; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: clamp(36px, 5vw, 60px); line-height: 1.06; letter-spacing: .005em; color: #f7f1e1; text-shadow: 0 2px 24px rgba(0,0,0,.55); }
  .pr-head h3 em { font-style: italic; font-weight: 400; color: var(--au-t); }
  .pr-filete { display: block; width: 72px; height: 1px; margin: 26px auto 22px; background: linear-gradient(90deg, transparent, var(--au), transparent); }
  .pr-head p { margin: 0 auto; max-width: 430px; font-size: 14.5px; font-weight: 300; line-height: 1.8; color: #d6dfd8; text-shadow: 0 2px 12px rgba(0,0,0,.65); }

  /* Toques inmediatos (sin espera de doble toque) */
  .pm-card button, .pm-flecha, .pm-puntos button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }

  /* ───────── Carrusel ───────── */
  .pm-carrusel { position: relative; }
  .pm-pista { display: flex; gap: 28px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; padding: 10px 6px 28px;
    scrollbar-width: none; -ms-overflow-style: none; outline: none; overscroll-behavior-x: contain; }
  .pm-pista::-webkit-scrollbar { display: none; }
  /* Centra cuando caben todas, sin cortar la primera cuando hay scroll */
  .pm-pista > .pm-card:first-child { margin-left: auto; }
  .pm-pista > .pm-card:last-child { margin-right: auto; }

  /* Tarjeta: rectángulo de esquinas casi rectas con filete dorado fino (sin muescas ni punteados) */
  .pm-card { position: relative; flex: 0 0 340px; scroll-snap-align: start; display: flex; flex-direction: column; overflow: hidden; border-radius: 4px; color: #efe9d8;
    border: 1px solid var(--au-l); background: rgba(4,14,10,.84); contain: layout style;
    box-shadow: 0 30px 60px rgba(0,0,0,.5); }
  .pm-card::after { content: ""; position: absolute; inset: 6px; border: 1px solid var(--au-h); border-radius: 2px; pointer-events: none; }

  /* Foto a sangre completa */
  .pm-foto { position: relative; aspect-ratio: 5 / 4; background: #07211a; overflow: hidden; }
  .pm-foto > img:first-child { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pm-zoom { position: absolute; inset: 0; z-index: 1; padding: 0; border: 0; background: transparent; cursor: zoom-in; }
  .pm-zoom:focus-visible { outline: 1px solid var(--au-t); outline-offset: -4px; }
  .pm-desc { z-index: 2; pointer-events: none; }
  .pm-vacio { position: absolute; inset: 0; display: grid; place-items: center; color: var(--au); opacity: .45; }
  .pm-velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(3,8,6,.12) 0%, transparent 38%, rgba(3,8,6,.88) 100%); }
  /* Beneficio en serif cursiva y ligero: elegante, no grita */
  .pm-desc { position: absolute; left: 24px; right: 24px; bottom: 18px; display: flex; flex-direction: column; gap: 4px; }
  .pm-desc b { font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-variant-numeric: lining-nums; font-feature-settings: "lnum" 1;
    font-size: 40px; line-height: 1; letter-spacing: .01em; color: #f4ead0; text-shadow: 0 2px 16px rgba(0,0,0,.6); }
  .pm-desc small { font-size: 10px; font-weight: 500; letter-spacing: .3em; text-transform: uppercase; color: var(--au-t); }

  /* Cuerpo */
  .pm-cuerpo { display: flex; flex-direction: column; gap: 8px; padding: 26px 28px 8px; }
  .pm-ey { font-size: 10px; font-weight: 500; letter-spacing: .34em; text-transform: uppercase; color: var(--au-t); }
  .pm-nom { margin: 0; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: 26px; line-height: 1.14; color: #f7f1e1; }
  .pm-txt { margin: 0; font-size: 14px; font-weight: 300; line-height: 1.7; color: rgba(239,233,216,.78); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .pm-datos { margin: 14px 0 0; padding: 0; border-top: 1px solid var(--au-h); }
  .pm-datos > div { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 11px 0; border-bottom: 1px solid var(--au-h); }
  .pm-datos dt { font-size: 10px; font-weight: 500; letter-spacing: .24em; text-transform: uppercase; color: #8fa397; }
  .pm-datos dd { margin: 0; font-size: 13px; font-weight: 300; color: #e3ddc9; text-align: right; }
  .pm-datos dd.urg { color: #e6b9b0; }

  /* Código + reserva */
  .pm-talon { display: flex; flex-direction: column; gap: 12px; padding: 22px 28px 28px; margin-top: auto; }
  .pm-codigo { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 13px 16px; border-radius: 2px; cursor: pointer; font: inherit;
    color: var(--au-t); background: transparent; border: 1px solid var(--au-l); transition: background .3s, border-color .3s; }
  .pm-codigo:hover { background: rgba(194,171,114,.08); border-color: var(--au); }
  .pm-codigo.ok { border-color: #9fcfb2; color: #9fcfb2; }
  .pm-codigo-t { font-size: 14px; font-weight: 500; letter-spacing: .3em; text-transform: uppercase; }
  .pm-codigo-a { display: inline-flex; align-items: center; gap: 6px; font-size: 10px; font-weight: 500; letter-spacing: .24em; text-transform: uppercase; opacity: .85; }

  /* Botón de línea fina: borde dorado, relleno suave al pasar el cursor */
  .pm-pedir { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 50px; padding: 0 18px; border-radius: 2px; cursor: pointer;
    font-family: inherit; font-size: 11px; font-weight: 500; line-height: 1; letter-spacing: .26em; text-transform: uppercase; color: #f4ecd4; background: transparent; border: 1px solid var(--au);
    transition: background .35s ease, color .35s ease, border-color .35s ease; }
  .pm-pedir:hover { background: var(--au); color: #14100a; }
  .pm-pedir.ok { color: #cfe8d9; background: rgba(159,207,178,.1); border-color: rgba(159,207,178,.65); }
  .pm-pedir.ok:hover { background: rgba(159,207,178,.2); color: #e4f3ea; }
  .pm-codigo:focus-visible, .pm-pedir:focus-visible, .pm-flecha:focus-visible, .pm-puntos button:focus-visible, .pm-pista:focus-visible { outline: 1px solid var(--au-t); outline-offset: 3px; }

  /* Flechas finas */
  .pm-flecha { position: absolute; top: calc(50% - 28px); z-index: 3; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: var(--au-t);
    background: rgba(3,12,8,.72); border: 1px solid var(--au-l); transition: opacity .25s, background .25s, border-color .25s; }
  .pm-flecha:hover:not(:disabled) { background: rgba(194,171,114,.16); border-color: var(--au); }
  .pm-flecha:disabled { opacity: 0; pointer-events: none; }
  .pm-flecha.ant { left: -16px; }
  .pm-flecha.sig { right: -16px; }

  /* Puntos como líneas */
  .pm-puntos { display: flex; justify-content: center; align-items: center; gap: 10px; }
  .pm-puntos button { width: 18px; height: 11px; padding: 0; border: 0; background: transparent; cursor: pointer; position: relative; }
  .pm-puntos button::before { content: ""; position: absolute; left: 0; right: 0; top: 5px; height: 1px; background: rgba(194,171,114,.38); transition: background .3s; }
  .pm-puntos button.on { width: 34px; }
  .pm-puntos button.on::before { background: var(--au-t); height: 2px; top: 4px; }

  /* ───────── Composición: pasos + tarjeta ───────── */
  .pm-vit { display: grid; gap: 48px; }
  .pm-col { min-width: 0; }
  .pm-vit.uno { grid-template-columns: minmax(0, 380px) 340px; justify-content: center; align-items: center; gap: 96px; }
  .pm-vit.uno .pm-pasos-caja { order: -1; }

  /* Pasos: sin caja, texto sobre el terciopelo con una línea fina vertical */
  .pm-pasos-caja { min-width: 0; padding: 0; background: none; border: 0; box-shadow: none; }
  .pm-pasos-h { margin: 0 0 34px; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: 28px; line-height: 1.15; color: #f7f1e1; text-shadow: 0 2px 18px rgba(0,0,0,.6); }
  .pm-pasos-h em { font-style: italic; color: var(--au-t); }
  .pm-pasos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 32px; }
  .pm-paso { position: relative; display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 18px; align-items: start; }
  .pm-paso:not(:last-child)::after { content: ""; position: absolute; left: 14px; top: 34px; bottom: -26px; width: 1px; background: linear-gradient(var(--au-l), transparent); }
  .pm-num { display: block; height: 28px; font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-size: 22px; line-height: 28px; color: var(--au-t); letter-spacing: .04em; }
  .pm-num svg { display: block; margin-top: 6px; }
  .pm-paso.hecho .pm-num { color: #9fcfb2; }
  .pm-paso b { display: block; font-size: 15px; font-weight: 500; letter-spacing: .02em; color: #f7f1e1; margin-top: 3px; text-shadow: 0 1px 10px rgba(0,0,0,.6); }
  .pm-paso small { display: block; margin-top: 5px; font-size: 13.5px; font-weight: 300; line-height: 1.65; color: #cbd7ce; text-shadow: 0 1px 10px rgba(0,0,0,.65); }

  /* Varias promos: pasos en fila debajo del carrusel */
  .pm-vit:not(.uno) .pm-pasos-caja { max-width: 960px; width: 100%; margin: 14px auto 0; padding-top: 44px; border-top: 1px solid var(--au-h); }
  .pm-vit:not(.uno) .pm-pasos-h { text-align: center; }
  .pm-vit:not(.uno) .pm-pasos { flex-direction: row; gap: 36px; }
  .pm-vit:not(.uno) .pm-paso { flex: 1; }
  .pm-vit:not(.uno) .pm-paso::after { display: none; }

  @media (max-width: 900px) {
    .pm-vit.uno { grid-template-columns: minmax(0, 1fr); gap: 44px; }
    .pm-vit.uno .pm-pasos-caja { order: 2; max-width: 400px; width: 100%; margin: 0 auto; }
    .pm-vit.uno .pm-col { max-width: 340px; margin: 0 auto; }
    .pm-vit:not(.uno) .pm-pasos { flex-direction: column; gap: 30px; }
    .pm-vit:not(.uno) .pm-paso:not(:last-child)::after { display: block; }
    .pm-vit:not(.uno) .pm-pasos-caja { max-width: 400px; }
    .pm-vit:not(.uno) .pm-pasos-h { text-align: left; }
  }

  /* Móvil: tarjeta a casi todo el ancho, pasos compactos y mismo aire */
  @media (max-width: 600px) {
    .pr { padding: 80px 0 76px; }
    /* En pantallas altas y angostas la foto se amplía para cubrir: se centra en los pliegues más bonitos */
    .pr-fondo { background-position: 50% 38%;
      -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 9%, #000 91%, transparent 100%);
      mask-image: linear-gradient(180deg, transparent 0%, #000 9%, #000 91%, transparent 100%); }
    .pr-head { margin-bottom: 44px; }
    .pr-head p { font-size: 14px; padding: 0 6px; }
    .pm-pista { gap: 16px; padding: 8px 0 22px; }
    .pm-card { flex-basis: min(330px, 86vw); scroll-snap-align: center; box-shadow: 0 18px 40px rgba(0,0,0,.5); }
    .pm-vit.uno .pm-col { max-width: min(340px, 90vw); }
    .pm-cuerpo { padding: 24px 24px 6px; }
    .pm-talon { padding: 20px 24px 26px; }
    .pm-nom { font-size: 24px; }
    .pm-desc { left: 22px; right: 22px; }
    .pm-desc b { font-size: 36px; }
    .pm-flecha { display: none; }
    .pm-pasos-h { font-size: 24px; margin-bottom: 28px; }
    .pm-pasos { gap: 28px; }
    .pm-vit:not(.uno) .pm-pasos-caja { padding-top: 36px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pm-pista { scroll-behavior: auto; }
    .pr-rev { animation: none !important; }
    .pm-pedir, .pm-codigo, .pm-flecha, .pm-puntos button::before { transition: none; }
  }
`;