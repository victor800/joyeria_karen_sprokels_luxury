// 📁 RUTA: src/app/t/[slug]/PromocionesPublicas.tsx   (REEMPLAZA TODO EL ARCHIVO)
// "Alta joyería": tarjetas compactas (foto + descuento + botón "Ver detalle") sobre la FOTO de terciopelo.
// Con movimiento sutil: terciopelo que respira, haz de luz, chispas doradas, tarjeta flotante con destello,
// luz que sigue el cursor, textos dorados con brillo y pasos con íconos Lucide.
// El botón abre un popup (hoja inferior en móvil, ventana centrada en web) con TODO el detalle, código y reserva.
// El componente trae su propia <section id="promociones">: en page.tsx va SIN envolver.
'use client';

import {
  useCallback, useEffect, useRef, useState,
  type CSSProperties, type ImgHTMLAttributes, type PointerEvent as ReactPointerEvent, type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, Gem, ShoppingBag, Sparkles, X } from 'lucide-react';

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

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/* Chispas doradas: valores fijos (así el servidor y el navegador dibujan lo mismo)
   x = posición horizontal (%), s = tamaño (px), d = duración (s), t = retraso (s), dx = deriva lateral (px) */
const CHISPAS = [
  { x: 6, s: 3, d: 15, t: 0, dx: 24 },
  { x: 13, s: 2, d: 19, t: 4, dx: -18 },
  { x: 21, s: 4, d: 17, t: 9, dx: 30 },
  { x: 29, s: 2, d: 21, t: 2, dx: -26 },
  { x: 37, s: 3, d: 16, t: 7, dx: 18 },
  { x: 45, s: 2, d: 20, t: 12, dx: -22 },
  { x: 52, s: 4, d: 18, t: 5, dx: 28 },
  { x: 60, s: 2, d: 22, t: 10, dx: -16 },
  { x: 67, s: 3, d: 15, t: 1, dx: 20 },
  { x: 74, s: 2, d: 19, t: 8, dx: -30 },
  { x: 81, s: 4, d: 17, t: 3, dx: 26 },
  { x: 88, s: 2, d: 21, t: 11, dx: -20 },
  { x: 93, s: 3, d: 16, t: 6, dx: 16 },
  { x: 17, s: 2, d: 23, t: 14, dx: -24 },
  { x: 57, s: 3, d: 20, t: 13, dx: 22 },
  { x: 97, s: 2, d: 18, t: 15, dx: -14 },
];

const fechaLarga = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return m && d ? `${d} ${MESES[m - 1]} ${y}` : iso;
};
const valorDesc = (p: PromoP) => (p.tipo === 'porcentaje' ? `−${p.valor}%` : `−$${numero.format(p.valor)}`);
const pista = (dias: number) => (dias <= 0 ? 'Termina hoy' : dias === 1 ? 'Termina mañana' : `Quedan ${dias} días`);
const dispon = (rest?: number | null) => (rest == null ? 'En tu pedido' : rest === 0 ? 'Agotado' : `${rest} ${rest === 1 ? 'uso' : 'usos'}`);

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

/** <img> con respaldo seguro: si la imagen falló antes de que React conectara el onError, vuelve a la URL original. */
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

/* ═══════════════════════════════════════════════════════════
   POPUP DE DETALLE (hoja inferior en móvil · ventana centrada en web)
   ═══════════════════════════════════════════════════════════ */
function Detalle({
  p, logo, activo, copiado, onCopiar, onReservar, onVerCarrito, onCerrar,
}: {
  p: PromoP; logo?: string; activo: boolean; copiado: boolean;
  onCopiar: () => void; onReservar: () => void; onVerCarrito: () => void; onCerrar: () => void;
}) {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const agotado = p.restantes === 0;

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', alTeclear);
    cerrarRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = previo;
    };
  }, [onCerrar]);

  return createPortal(
    <div className="pm-ov" onClick={onCerrar}>
      <style>{CSS_MODAL}</style>
      <div className="pm-dlg" role="dialog" aria-modal="true" aria-label={`Detalle de ${p.nombre}`} onClick={(e) => e.stopPropagation()}>
        <button ref={cerrarRef} type="button" className="pm-dlg-x" onClick={onCerrar} aria-label="Cerrar">
          <X size={18} strokeWidth={1.5} aria-hidden />
        </button>

        <div className="pm-dlg-foto">
          {p.fotoUrl ? (
            <Img src={optimizar(p.fotoUrl, 828)} original={p.fotoUrl} alt={p.nombre} decoding="async" />
          ) : (
            <span className="pm-dlg-vacio" aria-hidden="true">
              <Gem size={54} strokeWidth={1} />
            </span>
          )}
          <div className="pm-dlg-velo" />
          <div className="pm-dlg-desc">
            <b>{valorDesc(p)}</b>
            <small>{p.tipo === 'porcentaje' ? 'Beneficio exclusivo' : 'Beneficio exclusivo en COP'}</small>
          </div>
          {logo && <Img className="pm-dlg-logo" src={logo} original={logo} width={40} height={40} alt="" decoding="async" />}
        </div>

        <div className="pm-dlg-body">
          <div className="pm-dlg-txt">
            <span className="pm-dlg-ey">Invitación</span>
            <h4>{p.nombre}</h4>
            <p>{p.descripcion || 'Disfruta de este beneficio en piezas seleccionadas.'}</p>
            <dl>
              <div><dt>Válido hasta</dt><dd>{fechaLarga(p.hasta)}</dd></div>
              <div><dt>Vigencia</dt><dd className={p.dias <= 2 ? 'urg' : ''}>{pista(p.dias)}</dd></div>
              <div><dt>Disponibilidad</dt><dd>{dispon(p.restantes)}</dd></div>
            </dl>
          </div>

          <div className="pm-dlg-acc">
            <button type="button" className={`pm-dlg-cod ${copiado ? 'ok' : ''}`} onClick={onCopiar} aria-label={`Copiar código ${p.codigo}`}>
              <span className="t">{p.codigo}</span>
              <span className="a">
                {copiado ? <Check size={13} strokeWidth={1.6} aria-hidden /> : <Copy size={13} strokeWidth={1.5} aria-hidden />}
                {copiado ? 'Copiado' : 'Copiar'}
              </span>
            </button>
            <button type="button" className={`pm-dlg-res ${activo ? 'ok' : ''}`} disabled={agotado && !activo} onClick={() => (activo ? onVerCarrito() : onReservar())}>
              {activo && <Check size={15} strokeWidth={1.8} aria-hidden />}
              {activo ? 'Beneficio reservado · Ver carrito' : agotado ? 'Agotado' : 'Reservar beneficio'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function PromocionesPublicas({ promos, logo }: { promos: PromoP[]; wa?: string; logo?: string }) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const [aplicado, setAplicado] = useState('');
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const cerrarDetalle = useCallback(() => setDetalleId(null), []);
  const pistaRef = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState(0);
  const [nav, setNav] = useState({ ant: false, sig: false, hay: false });

  /** Deja que la pantalla responda al toque y abre el popup justo después */
  const abrirDetalle = useCallback((id: string) => { requestAnimationFrame(() => window.setTimeout(() => setDetalleId(id), 0)); }, []);

  const detalle = promos.find((p) => p.id === detalleId) ?? null;

  useEffect(() => {
    const sync = () => setAplicado(leerCupon());
    sync();
    window.addEventListener(EV_CARRITO, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EV_CARRITO, sync); window.removeEventListener('storage', sync); };
  }, []);

  /** Ancho de una tarjeta + el espacio entre tarjetas (lee el gap real del CSS) */
  const paso = useCallback(() => {
    const el = pistaRef.current;
    const hijo = el?.firstElementChild as HTMLElement | null;
    if (!el || !hijo) return 0;
    const cs = getComputedStyle(el);
    const g = parseFloat(cs.columnGap || cs.gap) || 0;
    return hijo.offsetWidth + g;
  }, []);

  const medir = useCallback(() => {
    const el = pistaRef.current;
    if (!el) return;
    const w = paso() || el.clientWidth;
    setIndice(Math.max(0, Math.min(promos.length - 1, Math.round(el.scrollLeft / w))));
    const hay = el.scrollWidth > el.clientWidth + 4;
    const ant = el.scrollLeft > 4;
    const sig = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setNav((n) => (n.hay === hay && n.ant === ant && n.sig === sig ? n : { hay, ant, sig }));
  }, [promos.length, paso]);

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

  const mover = (dir: 1 | -1) => pistaRef.current?.scrollBy({ left: dir * paso(), behavior: 'smooth' });
  const irA = (i: number) => pistaRef.current?.scrollTo({ left: i * paso(), behavior: 'smooth' });

  /** Luz que sigue al cursor sobre la foto (solo mouse; no re-renderiza React, solo mueve variables CSS) */
  const seguirLuz = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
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
  /* Paso "en curso": el II mientras no reservas, el III cuando ya reservaste */
  const pasoActual = hayAplicado ? 2 : 1;

  return (
    <section className="pr" id="promociones">
      <style>{CSS}</style>
      {/* Foto de terciopelo: cubre toda la sección, respira lento y se funde arriba y abajo */}
      <div className="pr-fondo" aria-hidden="true" />
      <div className="pr-luz" aria-hidden="true" />
      <div className="pr-chispas" aria-hidden="true">
        {CHISPAS.map((c, i) => (
          <i
            key={i}
            style={{ left: `${c.x}%`, '--s': `${c.s}px`, '--d': `${c.d}s`, '--t': `${c.t}s`, '--x': `${c.dx}px` } as CSSProperties}
          />
        ))}
      </div>
      <div className="pr-giant" aria-hidden>Promociones</div>

      <div className="mw-wrap">
        <header className="pr-head pr-rev">
          <span className="pr-kick">
            <Gem size={12} strokeWidth={1.5} aria-hidden />
            Selección de temporada
            <Gem size={12} strokeWidth={1.5} aria-hidden />
          </span>
          <h3>Colección <em>privada</em></h3>
          <i className="pr-filete" aria-hidden="true" />
          <p>Beneficios reservados para nuestros clientes. Resérvalos en tu carrito antes de realizar tu pedido.</p>
        </header>

        <div className={`pm-vit ${promos.length === 1 ? 'uno' : ''}`}>
          <div className="pm-col">
            <div className="pm-carrusel">
              {nav.hay && (
                <button type="button" className="pm-flecha ant" onClick={() => mover(-1)} disabled={!nav.ant} aria-label="Beneficio anterior">
                  <ChevronLeft size={18} strokeWidth={1.5} aria-hidden />
                </button>
              )}

              <div className="pm-pista" ref={pistaRef} onScroll={alScroll} tabIndex={0} aria-label="Lista de beneficios">
                {promos.map((p) => {
                  const activo = aplicado === p.codigo;
                  return (
                    <article key={p.id} className="pm-card pr-rev">
                      {/* Solo la foto, con el beneficio y el nombre encima */}
                      <div className="pm-foto" onPointerMove={seguirLuz}>
                        {p.fotoUrl ? (
                          <Img src={optimizar(p.fotoUrl, 640)} original={p.fotoUrl} alt={p.nombre} width={400} height={440} loading="lazy" decoding="async" />
                        ) : (
                          <span className="pm-vacio" aria-hidden="true">
                            <Gem size={48} strokeWidth={1} />
                          </span>
                        )}
                        <div className="pm-velo" />
                        <div className="pm-spot" aria-hidden="true" />
                        <div className="pm-brillo" aria-hidden="true" />
                        {activo && (
                          <span className="pm-badge">
                            <Check size={11} strokeWidth={2} aria-hidden />
                            Reservada
                          </span>
                        )}
                        <button type="button" className="pm-zoom" onClick={() => abrirDetalle(p.id)} aria-label={`Ver detalle de ${p.nombre}`} />
                        <div className="pm-desc">
                          <b>{valorDesc(p)}</b>
                          <small>{p.nombre}</small>
                        </div>
                      </div>

                      {/* Solo el botón */}
                      <div className="pm-pie">
                        <button type="button" className="pm-ver" onClick={() => abrirDetalle(p.id)}>
                          <span>Ver detalle</span>
                          <ArrowRight size={14} strokeWidth={1.6} aria-hidden />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {nav.hay && (
                <button type="button" className="pm-flecha sig" onClick={() => mover(1)} disabled={!nav.sig} aria-label="Beneficio siguiente">
                  <ChevronRight size={18} strokeWidth={1.5} aria-hidden />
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

          {/* Pasos: texto sobre el terciopelo, sin caja, con íconos Lucide */}
          <aside className="pm-pasos-caja pr-rev" aria-label="Cómo reservar tu beneficio">
            <h4 className="pm-pasos-h">Cómo reservar <em>tu beneficio</em></h4>
            <ol className="pm-pasos">
              <li className="pm-paso">
                <span className="pm-ico"><Gem size={15} strokeWidth={1.5} aria-hidden /></span>
                <div><b>Elige tu joya</b><small>Explora el catálogo y agrégala a tu carrito.</small></div>
              </li>
              <li className={`pm-paso ${hayAplicado ? 'hecho' : ''} ${pasoActual === 1 ? 'act' : ''}`}>
                <span className="pm-ico">
                  {hayAplicado ? <Check size={15} strokeWidth={1.8} aria-hidden /> : <Sparkles size={15} strokeWidth={1.5} aria-hidden />}
                </span>
                <div><b>Reserva el beneficio</b><small>Abre «Ver detalle» y pulsa «Reservar beneficio» o copia el código.</small></div>
              </li>
              <li className={`pm-paso ${pasoActual === 2 ? 'act' : ''}`}>
                <span className="pm-ico"><ShoppingBag size={15} strokeWidth={1.5} aria-hidden /></span>
                <div><b>Finaliza tu pedido</b><small>Verás tu ahorro reflejado en el total.</small></div>
              </li>
            </ol>
          </aside>
        </div>
      </div>

      {detalle && (
        <Detalle
          p={detalle}
          logo={logo}
          activo={aplicado === detalle.codigo}
          copiado={copiado === detalle.id}
          onCopiar={() => copiar(detalle)}
          onReservar={() => { setDetalleId(null); aplicar(detalle); }}
          onVerCarrito={() => { setDetalleId(null); window.dispatchEvent(new Event(EV_ABRIR)); }}
          onCerrar={cerrarDetalle}
        />
      )}
    </section>
  );
}

/* El popup va en un portal (fuera de la sección), por eso lleva su propio CSS y sus propios colores */
const CSS_MODAL = `
  .pm-ov { --au: #c2ab72; --au-t: #d9c58f; --au-l: rgba(194,171,114,.42); --au-h: rgba(194,171,114,.22);
    position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 20px;
    background: rgba(2,6,4,.9); animation: pm-fade .25s ease; touch-action: manipulation; }
  @keyframes pm-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes pm-pop { from { opacity: 0; transform: translateY(16px) scale(.98); } to { opacity: 1; transform: none; } }
  @keyframes pm-sheet { from { transform: translateY(100%); } to { transform: none; } }

  .pm-dlg { position: relative; width: min(880px, 100%); max-height: min(88dvh, 620px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); overflow: hidden;
    color: #efe9d8; border: 1px solid var(--au-l); border-radius: 6px; background: linear-gradient(165deg, #0a2a1c, #040f0a 62%);
    box-shadow: 0 40px 90px rgba(0,0,0,.7); animation: pm-pop .35s cubic-bezier(.2,.7,.2,1) both; }
  .pm-dlg::after { content: ""; position: absolute; inset: 6px; border: 1px solid var(--au-h); border-radius: 3px; pointer-events: none; z-index: 2; }

  .pm-dlg-x { position: absolute; top: 14px; right: 14px; z-index: 4; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; padding: 0;
    color: var(--au-t); background: rgba(3,12,8,.78); border: 1px solid var(--au-l); transition: background .25s, border-color .25s, transform .25s; }
  .pm-dlg-x:hover { background: rgba(194,171,114,.2); border-color: var(--au); transform: rotate(90deg); }
  .pm-dlg-x:focus-visible, .pm-dlg-cod:focus-visible, .pm-dlg-res:focus-visible { outline: 1px solid var(--au-t); outline-offset: 3px; }

  .pm-dlg-foto { position: relative; min-height: 0; background: #07211a; overflow: hidden; }
  .pm-dlg-foto > img:first-child { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pm-dlg-vacio { position: absolute; inset: 0; display: grid; place-items: center; color: var(--au); opacity: .45; }
  .pm-dlg-velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(3,8,6,.1) 0%, transparent 40%, rgba(3,8,6,.88) 100%); }
  .pm-dlg-desc { position: absolute; left: 26px; right: 26px; bottom: 22px; display: flex; flex-direction: column; gap: 5px; }
  .pm-dlg-desc b { font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-variant-numeric: lining-nums; font-feature-settings: "lnum" 1;
    font-size: 44px; line-height: 1; color: #f4ead0; text-shadow: 0 2px 16px rgba(0,0,0,.6); }
  .pm-dlg-desc small { font-size: 10px; font-weight: 500; letter-spacing: .3em; text-transform: uppercase; color: var(--au-t); }
  .pm-dlg-logo { position: absolute; left: 14px; top: 14px; width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(201,178,120,.7); box-shadow: 0 3px 12px rgba(0,0,0,.55); }

  .pm-dlg-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; padding: 34px 34px 0; }
  .pm-dlg-txt { display: flex; flex-direction: column; gap: 10px; padding-right: 4px; }
  .pm-dlg-ey { font-size: 10px; font-weight: 500; letter-spacing: .34em; text-transform: uppercase; color: var(--au-t); }
  .pm-dlg-txt h4 { margin: 0; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: 30px; line-height: 1.12; color: #f7f1e1; }
  .pm-dlg-txt p { margin: 0; font-size: 14.5px; font-weight: 300; line-height: 1.75; color: rgba(239,233,216,.82); }
  .pm-dlg-txt dl { margin: 10px 0 0; padding: 0; border-top: 1px solid var(--au-h); }
  .pm-dlg-txt dl > div { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--au-h); }
  .pm-dlg-txt dt { font-size: 10px; font-weight: 500; letter-spacing: .24em; text-transform: uppercase; color: #8fa397; }
  .pm-dlg-txt dd { margin: 0; font-size: 13.5px; font-weight: 300; color: #e3ddc9; text-align: right; }
  .pm-dlg-txt dd.urg { color: #e6b9b0; }

  .pm-dlg-acc { position: sticky; bottom: 0; margin-top: auto; display: flex; flex-direction: column; gap: 12px; padding: 22px 0 30px;
    background: linear-gradient(180deg, rgba(4,15,10,0), #040f0a 26%); }
  .pm-dlg-cod { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 13px 16px; border-radius: 2px; cursor: pointer; font: inherit;
    color: var(--au-t); background: transparent; border: 1px solid var(--au-l); transition: background .3s, border-color .3s; }
  .pm-dlg-cod:hover { background: rgba(194,171,114,.08); border-color: var(--au); }
  .pm-dlg-cod.ok { border-color: #9fcfb2; color: #9fcfb2; }
  .pm-dlg-cod .t { font-size: 14px; font-weight: 500; letter-spacing: .3em; text-transform: uppercase; }
  .pm-dlg-cod .a { display: inline-flex; align-items: center; gap: 6px; font-size: 10px; font-weight: 500; letter-spacing: .24em; text-transform: uppercase; opacity: .85; }
  .pm-dlg-res { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 50px; padding: 0 18px; border-radius: 2px; cursor: pointer;
    font-family: inherit; font-size: 11px; font-weight: 500; line-height: 1; letter-spacing: .26em; text-transform: uppercase; color: #14100a; background: var(--au); border: 1px solid var(--au);
    transition: background .3s, color .3s, border-color .3s; }
  .pm-dlg-res:hover:not(:disabled) { background: var(--au-t); }
  .pm-dlg-res:disabled { opacity: .45; cursor: not-allowed; }
  .pm-dlg-res.ok { color: #cfe8d9; background: rgba(159,207,178,.1); border-color: rgba(159,207,178,.65); }

  /* Móvil: hoja que sube desde abajo */
  @media (max-width: 700px) {
    .pm-ov { align-items: flex-end; padding: 0; }
    .pm-dlg { width: 100%; max-height: 92dvh; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
      border-radius: 18px 18px 0 0; border-bottom: 0; animation: pm-sheet .22s cubic-bezier(.2,.8,.2,1) both; }
    .pm-dlg::after { border-radius: 14px 14px 0 0; }
    .pm-dlg-foto { height: clamp(150px, 28dvh, 230px); }
    .pm-dlg-desc { left: 20px; right: 20px; bottom: 14px; }
    .pm-dlg-desc b { font-size: 36px; }
    .pm-dlg-body { padding: 20px 22px 0; }
    .pm-dlg-txt h4 { font-size: 25px; }
    .pm-dlg-txt p { font-size: 14px; line-height: 1.65; }
    .pm-dlg-acc { padding: 18px 0 calc(22px + env(safe-area-inset-bottom)); }
  }
  @media (max-height: 520px) and (min-width: 701px) { .pm-dlg { max-height: 94dvh; } .pm-dlg-body { padding-top: 22px; } }
  @media (prefers-reduced-motion: reduce) { .pm-ov, .pm-dlg { animation: none; } .pm-dlg-x:hover { transform: none; } }
`;

const CSS = `
  /* ───────── Paleta: un solo dorado mate, usado únicamente en líneas finas y detalles ───────── */
  .pr { --au: #c2ab72; --au-t: #d9c58f; --au-l: rgba(194,171,114,.42); --au-h: rgba(194,171,114,.22);
    position: relative; isolation: isolate; overflow: hidden; color: #efe9d8; scroll-margin-top: 68px; padding: 100px 0 96px; background: #020805;
    content-visibility: auto; contain-intrinsic-size: auto 800px; }
  /* El contenido va por encima de las chispas y del haz de luz */
  .pr .mw-wrap { position: relative; z-index: 1; }

  /* Foto de terciopelo: cubre todo el alto (web y móvil), "respira" muy despacio y se funde con el negro de arriba y de abajo */
  .pr-fondo { position: absolute; inset: 0; z-index: -2; pointer-events: none; transform-origin: 50% 40%;
    background: url('${FONDO_PROMOS}') 50% 50% / cover no-repeat, #020805;
    filter: saturate(1.12) brightness(1.12);
    -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
    mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
    animation: pr-resp 32s ease-in-out infinite alternate; will-change: transform; }
  @keyframes pr-resp { from { transform: scale(1.03) translate3d(0, 0, 0); } to { transform: scale(1.13) translate3d(-1.6%, -1.2%, 0); } }

  .pr::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background:
      radial-gradient(ellipse 55% 30% at 50% 0%, rgba(29,106,67,.18), transparent 70%),
      linear-gradient(180deg, rgba(2,8,5,.46) 0%, rgba(2,8,5,.12) 28%, rgba(2,8,5,.16) 72%, rgba(2,8,5,.56) 100%); }
  .pr::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; z-index: 2;
    background: linear-gradient(90deg, transparent, var(--au) 50%, transparent); opacity: .7; }
  .pr-giant { position: absolute; z-index: -1; left: 50%; top: 40px; transform: translateX(-50%); white-space: nowrap; pointer-events: none; user-select: none;
    font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-size: clamp(70px, 14vw, 250px); line-height: 1; letter-spacing: -.02em;
    color: transparent; -webkit-text-stroke: 1px rgba(194,171,114,.07);
    background: linear-gradient(180deg, rgba(150,215,178,.05), transparent 80%); -webkit-background-clip: text; background-clip: text; }

  /* Haz de luz dorada que cruza la sección en diagonal */
  .pr-luz { position: absolute; z-index: 0; top: -20%; bottom: -20%; left: -45%; width: 34%; pointer-events: none; mix-blend-mode: screen; filter: blur(10px);
    background: linear-gradient(100deg, transparent 0%, rgba(217,197,143,.10) 45%, rgba(255,240,200,.16) 50%, rgba(217,197,143,.10) 55%, transparent 100%);
    transform: skewX(-18deg); animation: pr-haz 13s ease-in-out infinite; will-change: transform; }
  @keyframes pr-haz { 0%, 18% { transform: translate3d(0, 0, 0) skewX(-18deg); opacity: 0; } 30% { opacity: 1; } 70% { opacity: 1; } 88%, 100% { transform: translate3d(480%, 0, 0) skewX(-18deg); opacity: 0; } }

  /* Chispas doradas que suben y titilan */
  .pr-chispas { position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
  .pr-chispas i { position: absolute; bottom: -12px; width: var(--s); height: var(--s); border-radius: 50%; opacity: 0;
    background: radial-gradient(circle, #fff3cf 0%, #d9c58f 45%, rgba(217,197,143,0) 72%); box-shadow: 0 0 8px 1px rgba(217,197,143,.55);
    animation: pr-sube var(--d) linear var(--t) infinite; will-change: transform, opacity; }
  @keyframes pr-sube {
    0% { transform: translate3d(0, 0, 0) scale(.6); opacity: 0; }
    12% { opacity: .95; }
    30% { transform: translate3d(calc(var(--x) * .4), -260px, 0) scale(1); opacity: .35; }
    45% { opacity: .9; }
    75% { opacity: .5; }
    100% { transform: translate3d(var(--x), -860px, 0) scale(.5); opacity: 0; }
  }

  /* Entrada suave al hacer scroll (solo donde el navegador lo soporta) */
  @keyframes pr-rev { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @supports (animation-timeline: view()) {
    .pr-rev { animation: pr-rev linear both; animation-timeline: view(); animation-range: entry 0% entry 35%; }
  }

  /* ───────── Encabezado ───────── */
  .pr-head { text-align: center; margin-bottom: 52px; }
  .pr-kick { display: inline-flex; align-items: center; gap: 12px; font-size: 10.5px; font-weight: 500; letter-spacing: .38em; text-transform: uppercase; color: var(--au-t); text-shadow: 0 1px 12px rgba(0,0,0,.6); }
  .pr-kick svg { flex: 0 0 auto; animation: pr-titila 3.2s ease-in-out infinite; }
  .pr-kick svg:last-child { animation-delay: 1.6s; }
  @keyframes pr-titila { 0%, 100% { opacity: .45; transform: scale(.85) rotate(0deg); } 50% { opacity: 1; transform: scale(1.15) rotate(12deg); } }
  .pr-head h3 { margin: 20px 0 0; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: clamp(34px, 5vw, 58px); line-height: 1.06; letter-spacing: .005em; color: #f7f1e1; text-shadow: 0 2px 24px rgba(0,0,0,.55); }
  /* "privada" con brillo dorado que la recorre */
  .pr-head h3 em { display: inline-block; font-style: italic; font-weight: 400; padding: 0 .1em .06em 0; color: var(--au-t);
    background: linear-gradient(100deg, #b79b5a 0%, #d9c58f 32%, #fff6d8 50%, #d9c58f 68%, #b79b5a 100%); background-size: 240% 100%;
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: pr-brillo 7s linear infinite; filter: drop-shadow(0 2px 14px rgba(0,0,0,.5)); }
  @keyframes pr-brillo { to { background-position: -240% 0; } }
  .pr-filete { display: block; width: 72px; height: 1px; margin: 22px auto 18px; background: linear-gradient(90deg, transparent, var(--au), transparent); animation: pr-filete 5s ease-in-out infinite; }
  @keyframes pr-filete { 0%, 100% { width: 48px; opacity: .6; } 50% { width: 110px; opacity: 1; } }
  .pr-head p { margin: 0 auto; max-width: 430px; font-size: 14.5px; font-weight: 300; line-height: 1.8; color: #d6dfd8; text-shadow: 0 2px 12px rgba(0,0,0,.65); }

  .pm-card button, .pm-flecha, .pm-puntos button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }

  /* ───────── Carrusel ───────── */
  .pm-col { position: relative; z-index: 0; }
  /* Halo dorado que respira detrás de la tarjeta */
  .pm-col::before { content: ""; position: absolute; z-index: -1; left: 50%; top: 46%; width: 118%; aspect-ratio: 1; transform: translate(-50%, -50%); pointer-events: none; border-radius: 50%;
    background: radial-gradient(circle, rgba(217,197,143,.22), rgba(194,171,114,.07) 42%, transparent 68%); filter: blur(22px); animation: pr-halo 6s ease-in-out infinite; }
  @keyframes pr-halo { 0%, 100% { opacity: .5; transform: translate(-50%, -50%) scale(.92); } 50% { opacity: 1; transform: translate(-50%, -50%) scale(1.06); } }

  .pm-carrusel { position: relative; animation: pr-flota 7s ease-in-out infinite; }
  @keyframes pr-flota { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(0, -7px, 0); } }

  .pm-pista { display: flex; gap: 24px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; padding: 10px 6px 22px;
    scrollbar-width: none; -ms-overflow-style: none; outline: none; overscroll-behavior-x: contain; }
  .pm-pista::-webkit-scrollbar { display: none; }
  .pm-pista > .pm-card:first-child { margin-left: auto; }
  .pm-pista > .pm-card:last-child { margin-right: auto; }

  /* Tarjeta compacta: foto + botón */
  .pm-card { position: relative; flex: 0 0 300px; scroll-snap-align: start; display: flex; flex-direction: column; overflow: hidden; border-radius: 4px; color: #efe9d8;
    border: 1px solid var(--au-l); background: rgba(4,14,10,.86); contain: layout style; box-shadow: 0 26px 54px rgba(0,0,0,.5); transition: border-color .4s; }
  .pm-card:hover { border-color: var(--au); }
  .pm-card::after { content: ""; position: absolute; inset: 6px; border: 1px solid var(--au-h); border-radius: 2px; pointer-events: none; transition: border-color .4s; }
  .pm-card:hover::after { border-color: rgba(217,197,143,.5); }

  .pm-foto { position: relative; aspect-ratio: 1 / 1.08; background: #07211a; overflow: hidden; --mx: 50%; --my: 30%; }
  .pm-foto > img:first-child { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .8s cubic-bezier(.2,.7,.2,1); }
  .pm-card:hover .pm-foto > img:first-child { transform: scale(1.05); }
  .pm-zoom { position: absolute; inset: 0; z-index: 3; padding: 0; border: 0; background: transparent; cursor: pointer; }
  .pm-zoom:focus-visible { outline: 1px solid var(--au-t); outline-offset: -4px; }
  .pm-vacio { position: absolute; inset: 0; display: grid; place-items: center; color: var(--au); opacity: .45; }
  .pm-velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(3,8,6,.12) 0%, transparent 40%, rgba(3,8,6,.9) 100%); }
  /* Luz que sigue al cursor (solo escritorio) */
  .pm-spot { position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity .4s ease;
    background: radial-gradient(240px circle at var(--mx) var(--my), rgba(255,236,170,.24), transparent 62%); mix-blend-mode: screen; }
  .pm-foto:hover .pm-spot { opacity: 1; }
  /* Destello diagonal que cruza la foto cada tanto */
  .pm-brillo { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
  .pm-brillo::before { content: ""; position: absolute; top: -20%; bottom: -20%; left: -60%; width: 38%;
    background: linear-gradient(100deg, transparent, rgba(255,244,205,.30), transparent); transform: skewX(-20deg); animation: pr-destello 7s ease-in-out 1.5s infinite; }
  @keyframes pr-destello { 0%, 55% { left: -60%; } 100% { left: 150%; } }

  .pm-badge { position: absolute; top: 14px; left: 14px; z-index: 4; display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 2px; font-size: 9.5px; font-weight: 500; letter-spacing: .24em; text-transform: uppercase;
    color: #cfe8d9; background: rgba(3,12,8,.78); border: 1px solid rgba(159,207,178,.6); pointer-events: none; }
  .pm-desc { position: absolute; z-index: 2; left: 22px; right: 22px; bottom: 16px; display: flex; flex-direction: column; gap: 5px; pointer-events: none; }
  /* Descuento con brillo dorado que lo recorre */
  .pm-desc b { align-self: flex-start; font-family: var(--serif, Georgia, serif); font-style: italic; font-weight: 400; font-variant-numeric: lining-nums; font-feature-settings: "lnum" 1;
    font-size: 38px; line-height: 1.08; letter-spacing: .01em; padding-right: .1em; color: #f4ead0;
    background: linear-gradient(100deg, #e9d9a8 0%, #f4ead0 35%, #ffffff 50%, #f4ead0 65%, #e9d9a8 100%); background-size: 240% 100%;
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: pr-brillo 6s linear infinite; filter: drop-shadow(0 2px 12px rgba(0,0,0,.65)); }
  .pm-desc small { font-size: 10px; font-weight: 500; letter-spacing: .26em; text-transform: uppercase; color: var(--au-t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .pm-pie { padding: 16px 18px 18px; }
  .pm-ver { position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 46px; padding: 0 16px; border-radius: 2px; cursor: pointer;
    font-family: inherit; font-size: 11px; font-weight: 500; line-height: 1; letter-spacing: .26em; text-transform: uppercase; color: #f4ecd4; background: transparent; border: 1px solid var(--au);
    transition: background .35s ease, color .35s ease, box-shadow .35s ease; }
  .pm-ver > * { position: relative; z-index: 1; }
  .pm-ver::after { content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; background: linear-gradient(100deg, transparent, rgba(255,244,205,.30), transparent); transform: skewX(-20deg); animation: pr-destello 5.5s ease-in-out 2.5s infinite; }
  .pm-ver svg { animation: pr-nudge 1.9s ease-in-out infinite; }
  @keyframes pr-nudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
  .pm-ver:hover { background: var(--au); color: #14100a; box-shadow: 0 0 22px rgba(217,197,143,.35); }
  .pm-ver:focus-visible, .pm-flecha:focus-visible, .pm-puntos button:focus-visible, .pm-pista:focus-visible { outline: 1px solid var(--au-t); outline-offset: 3px; }

  /* Flechas finas */
  .pm-flecha { position: absolute; top: calc(50% - 20px); z-index: 3; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: var(--au-t); padding: 0;
    background: rgba(3,12,8,.72); border: 1px solid var(--au-l); transition: opacity .25s, background .25s, border-color .25s, transform .25s; }
  .pm-flecha:hover:not(:disabled) { background: rgba(194,171,114,.16); border-color: var(--au); transform: scale(1.08); }
  .pm-flecha:disabled { opacity: 0; pointer-events: none; }
  .pm-flecha.ant { left: -16px; }
  .pm-flecha.sig { right: -16px; }

  /* Puntos como líneas */
  .pm-puntos { display: flex; justify-content: center; align-items: center; gap: 10px; }
  .pm-puntos button { width: 18px; height: 11px; padding: 0; border: 0; background: transparent; cursor: pointer; position: relative; transition: width .3s; }
  .pm-puntos button::before { content: ""; position: absolute; left: 0; right: 0; top: 5px; height: 1px; background: rgba(194,171,114,.38); transition: background .3s; }
  .pm-puntos button.on { width: 34px; }
  .pm-puntos button.on::before { background: var(--au-t); height: 2px; top: 4px; }

  /* ───────── Composición: pasos + tarjeta ───────── */
  .pm-vit { display: grid; gap: 40px; }
  .pm-col { min-width: 0; }
  .pm-vit.uno { grid-template-columns: minmax(0, 380px) 300px; justify-content: center; align-items: center; gap: 96px; }
  .pm-vit.uno .pm-pasos-caja { order: -1; }

  .pm-pasos-caja { min-width: 0; padding: 0; background: none; border: 0; box-shadow: none; }
  .pm-pasos-h { margin: 0 0 30px; font-family: var(--serif, Georgia, serif); font-weight: 400; font-size: 28px; line-height: 1.15; color: #f7f1e1; text-shadow: 0 2px 18px rgba(0,0,0,.6); }
  .pm-pasos-h em { font-style: italic; color: var(--au-t); }
  .pm-pasos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 30px; }
  .pm-paso { position: relative; display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 18px; align-items: start; }
  .pm-paso:not(:last-child)::after { content: ""; position: absolute; left: 17px; top: 40px; bottom: -26px; width: 1px; background: linear-gradient(var(--au-l), transparent); }

  /* Ícono Lucide dentro de un círculo fino */
  .pm-ico { position: relative; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--au-t);
    border: 1px solid var(--au-l); background: rgba(3,12,8,.55); transition: transform .35s cubic-bezier(.2,.7,.2,1), border-color .35s, background .35s; }
  .pm-paso:hover .pm-ico { transform: scale(1.1) rotate(-6deg); border-color: var(--au); background: rgba(194,171,114,.14); }
  /* Paso en curso: anillo que pulsa */
  .pm-paso.act .pm-ico { border-color: var(--au); background: rgba(194,171,114,.14); }
  .pm-paso.act .pm-ico::after { content: ""; position: absolute; inset: -1px; border-radius: 50%; border: 1px solid var(--au-t); animation: pr-pulso 2.4s ease-out infinite; }
  @keyframes pr-pulso { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(1.8); opacity: 0; } }
  .pm-paso.hecho .pm-ico { color: #9fcfb2; border-color: rgba(159,207,178,.6); background: rgba(159,207,178,.08); }
  .pm-paso b { display: block; font-size: 15px; font-weight: 500; letter-spacing: .02em; color: #f7f1e1; margin-top: 6px; text-shadow: 0 1px 10px rgba(0,0,0,.6); }
  .pm-paso small { display: block; margin-top: 5px; font-size: 13.5px; font-weight: 300; line-height: 1.65; color: #cbd7ce; text-shadow: 0 1px 10px rgba(0,0,0,.65); }

  /* Varias promos: pasos en fila debajo del carrusel */
  .pm-vit:not(.uno) .pm-pasos-caja { max-width: 960px; width: 100%; margin: 10px auto 0; padding-top: 40px; border-top: 1px solid var(--au-h); }
  .pm-vit:not(.uno) .pm-pasos-h { text-align: center; }
  .pm-vit:not(.uno) .pm-pasos { flex-direction: row; gap: 36px; }
  .pm-vit:not(.uno) .pm-paso { flex: 1; }
  .pm-vit:not(.uno) .pm-paso::after { display: none; }

  @media (max-width: 900px) {
    .pm-vit.uno { grid-template-columns: minmax(0, 1fr); gap: 34px; }
    .pm-vit.uno .pm-pasos-caja { order: 2; max-width: 400px; width: 100%; margin: 0 auto; }
    .pm-vit.uno .pm-col { max-width: 300px; margin: 0 auto; }
    .pm-vit:not(.uno) .pm-pasos { flex-direction: column; gap: 26px; }
    .pm-vit:not(.uno) .pm-paso:not(:last-child)::after { display: block; }
    .pm-vit:not(.uno) .pm-pasos-caja { max-width: 400px; }
    .pm-vit:not(.uno) .pm-pasos-h { text-align: left; }
  }

  /* Móvil: todo compacto para que se vea la sección completa */
  @media (max-width: 600px) {
    .pr { padding: 56px 0 56px; }
    .pr-fondo { background-position: 50% 38%;
      -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 8%, #000 92%, transparent 100%);
      mask-image: linear-gradient(180deg, transparent 0%, #000 8%, #000 92%, transparent 100%); }
    /* Menos chispas y halo más liviano en el celular */
    .pr-chispas i:nth-child(n+9) { display: none; }
    .pm-col::before { filter: blur(14px); }
    .pr-head { margin-bottom: 24px; }
    .pr-head h3 { margin-top: 14px; font-size: 32px; }
    .pr-filete { margin: 16px auto 14px; }
    .pr-head p { font-size: 13px; line-height: 1.6; padding: 0 6px; }
    .pm-vit { gap: 26px; }
    .pm-carrusel { animation-duration: 8s; }
    @keyframes pr-flota { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(0, -4px, 0); } }
    .pm-pista { gap: 14px; padding: 6px 0 16px; }
    .pm-card { flex-basis: min(240px, 66vw); scroll-snap-align: center; box-shadow: 0 16px 36px rgba(0,0,0,.5); }
    .pm-vit.uno .pm-col { max-width: min(240px, 66vw); }
    .pm-foto { aspect-ratio: 1 / 1; }
    .pm-desc { left: 18px; right: 18px; bottom: 12px; }
    .pm-desc b { font-size: 31px; }
    .pm-desc small { font-size: 9.5px; letter-spacing: .22em; }
    .pm-pie { padding: 12px 14px 14px; }
    .pm-ver { min-height: 42px; font-size: 10.5px; }
    .pm-flecha { display: none; }
    .pm-pasos-h { font-size: 22px; margin-bottom: 18px; }
    .pm-pasos { gap: 18px; }
    .pm-paso { grid-template-columns: 30px minmax(0, 1fr); gap: 12px; }
    .pm-paso:not(:last-child)::after { left: 15px; top: 35px; bottom: -16px; }
    .pm-ico { width: 30px; height: 30px; }
    .pm-paso b { font-size: 14px; margin-top: 5px; }
    .pm-paso small { font-size: 12.5px; line-height: 1.5; margin-top: 3px; }
    .pm-vit:not(.uno) .pm-pasos-caja { padding-top: 26px; margin-top: 4px; }
  }

  /* Quien prefiere menos movimiento: todo queda quieto */
  @media (prefers-reduced-motion: reduce) {
    .pr-fondo, .pr-luz, .pr-chispas i, .pr-kick svg, .pr-head h3 em, .pr-filete, .pm-col::before, .pm-carrusel,
    .pm-brillo::before, .pm-desc b, .pm-ver::after, .pm-ver svg, .pm-paso.act .pm-ico::after { animation: none !important; }
    .pr-luz, .pr-chispas { display: none; }
    .pm-pista { scroll-behavior: auto; }
    .pr-rev { animation: none !important; }
    .pm-ver, .pm-flecha, .pm-puntos button::before, .pm-foto > img:first-child, .pm-ico, .pm-spot { transition: none; }
  }

  /* ───────── CELULAR Y TABLET: quieto y liviano (el diseño se conserva) ───────── */
  @media (max-width: 860px) {
    .pr-fondo, .pr-kick svg, .pr-head h3 em, .pr-filete, .pm-carrusel, .pm-desc b, .pm-ver svg, .pr-rev { animation: none; }
    .pr-fondo { filter: none; will-change: auto; -webkit-mask-image: none; mask-image: none; }
    .pr-luz, .pr-chispas, .pm-col::before, .pm-brillo, .pm-spot, .pm-ver::after, .pm-paso.act .pm-ico::after { display: none; }
    .pr-head h3 em, .pm-desc b { filter: none; }
  }
`;