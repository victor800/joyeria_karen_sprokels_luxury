// 📁 RUTA: src/app/t/[slug]/HansSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { HansPub } from '@/lib/hans-publico';

const LOGO_HANS = '/hans.webp';
const FONDO = '/terciopelo2.webp';
const LS_KEY = 'hans-carrito-v1';
const LS_LIKES = 'hans-likes-v1';
const PAGOS = ['Efectivo', 'Transferencia', 'Contra entrega', 'Tarjeta / PSE'];

const cop = (n: number) => (n > 0 ? `$${n.toLocaleString('es-CO')}` : 'Consultar');
const enlace = (wa: string, t: string) => (wa === '#' ? '#' : `${wa}?text=${encodeURIComponent(t)}`);
const catDe = (x: HansPub) => x.categoria.trim() || 'Otras piezas';
const hayMayor = (x: HansPub) => x.tipo === 'mayorista' || x.tipo === 'ambos';
const hayMenudeo = (x: HansPub) => x.tipo !== 'mayorista';
const tipoTxt = (x: HansPub) => (x.tipo === 'mayorista' ? 'Solo al por mayor' : x.tipo === 'ambos' ? 'Individual y al por mayor' : 'Venta individual');

type Modo = 'menudeo' | 'mayorista';
type Linea = { key: string; codigo: string; nombre: string; modo: Modo; cant: number; precio: number; min: number; max: number; foto: string };

const precioDe = (x: HansPub, m: Modo) => (m === 'mayorista' ? x.mayorista || x.menudeo : x.menudeo || x.mayorista);
const minDe = (x: HansPub, m: Modo) => (m === 'mayorista' ? Math.max(1, x.minMayorista || 1) : 1);
const maxDe = (x: HansPub) => (x.stock > 0 ? x.stock : 999);
const modoBase = (x: HansPub): Modo => (hayMenudeo(x) ? 'menudeo' : 'mayorista');

/* ---------- Galería (cruce lento entre fotos) ---------- */
function Galeria({ fotos, alt, auto }: { fotos: string[]; alt: string; auto?: boolean }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const n = fotos.length;
  const idx = Math.min(i, Math.max(n - 1, 0));

  useEffect(() => {
    if (!auto || n < 2 || pausa) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((k) => (k + 1) % n), 5500);
    return () => clearInterval(t);
  }, [auto, n, pausa]);

  const ir = (d: number) => setI((k) => (k + d + n) % n);

  return (
    <div className="hh-gal" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
      {n === 0 && <span className="hh-nofoto">Sin foto</span>}
      {fotos.map((u, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={u + k} src={u} alt={k === idx ? alt : ''} loading={k === 0 ? 'eager' : 'lazy'} draggable={false} style={{ opacity: k === idx ? 1 : 0 }} />
      ))}
      {n > 1 && (
        <>
          <button type="button" className="hh-arr prev" aria-label="Foto anterior" onClick={() => ir(-1)}>‹</button>
          <button type="button" className="hh-arr next" aria-label="Foto siguiente" onClick={() => ir(1)}>›</button>
          <div className="hh-dots">
            {fotos.map((u, k) => (
              <button key={u + k} type="button" aria-label={`Ver foto ${k + 1}`} aria-pressed={k === idx} onClick={() => setI(k)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Bloque de precios ---------- */
function Precios({ x }: { x: HansPub }) {
  return (
    <div className="hh-pre">
      {hayMenudeo(x) && <div><span>{x.tipo === 'tejida' ? 'Precio' : 'Individual'}</span><b>{cop(x.menudeo)}</b></div>}
      {hayMayor(x) && (
        <div>
          <span>Al por mayor</span><b>{cop(x.mayorista)}</b>
          {x.minMayorista > 0 && <em>desde {x.minMayorista} unidades</em>}
        </div>
      )}
    </div>
  );
}

const IcoBolsa = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 7h12l1 13H5z" /><path d="M9 7a3 3 0 0 1 6 0" />
  </svg>
);

const IcoCorazon = ({ on }: { on: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.7 3.6 4.5 6.9 4.5c2 0 3.5 1.1 5.1 3 1.6-1.9 3.1-3 5.1-3 3.3 0 5.5 3.2 4.2 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" />
  </svg>
);

/* ---------- Detalle (popup) ---------- */
function Detalle({ x, wa, liked, onLike, onClose, onAdd }: { x: HansPub; wa: string; liked: boolean; onLike: () => void; onClose: () => void; onAdd: (m: Modo) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);

  const agotado = x.stock <= 0;
  const filas: [string, string][] = [
    ['Código', x.codigo],
    ['Tipo de pieza', catDe(x)],
    ['Venta', tipoTxt(x)],
    ...(x.material ? [['Material', x.material] as [string, string]] : []),
    ...(x.oro ? [['Oro', `${x.oro}${x.gramos ? ` · ${x.gramos} g` : ''}`] as [string, string]] : []),
    ...(hayMayor(x) && x.minMayorista > 0 ? [['Pedido mínimo mayor', `${x.minMayorista} unidades`] as [string, string]] : []),
    ['Disponibles', x.stock > 0 ? `${x.stock}` : 'Agotado por ahora'],
  ];

  return (
    <div className="hh-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hh-hoja" role="dialog" aria-modal="true" aria-label={x.nombre}>
        <button type="button" className="hh-x" aria-label="Cerrar" onClick={onClose}>×</button>
        <Galeria fotos={x.fotos} alt={x.nombre} />
        <div className="hh-det">
          <div className="hh-meta">
            <span className="hh-cod">{x.codigo}</span>
            {agotado ? <span className="hh-pill off">Agotado</span> : x.oro && <span className="hh-pill">Oro {x.oro}</span>}
            <span className="hh-pill soft">{tipoTxt(x)}</span>
          </div>
          <h4>{x.nombre}</h4>
          {x.descripcion && <p className="hh-desc">{x.descripcion}</p>}
          <Precios x={x} />
          <dl className="hh-dl">
            {filas.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {x.detalles.length > 0 && (
            <ul className="hh-ul">{x.detalles.map((d) => <li key={d}>{d}</li>)}</ul>
          )}
          {x.video && <video className="hh-video" src={x.video} controls playsInline preload="metadata" />}
          <div className="hh-btns">
            {hayMenudeo(x) && (
              <button type="button" className="hh-b" disabled={agotado || precioDe(x, 'menudeo') <= 0} onClick={() => { onAdd('menudeo'); onClose(); }}>
                <IcoBolsa /> Agregar 1 pieza
              </button>
            )}
            {hayMayor(x) && (
              <button type="button" className={`hh-b${hayMenudeo(x) ? ' ghost' : ''}`} disabled={agotado || precioDe(x, 'mayorista') <= 0} onClick={() => { onAdd('mayorista'); onClose(); }}>
                <IcoBolsa /> Agregar al por mayor{x.minMayorista > 1 ? ` (${x.minMayorista} u.)` : ''}
              </button>
            )}
            <div className="hh-sec">
              <button type="button" className={`hh-b ghost hh-like${liked ? ' on' : ''}`} aria-pressed={liked} onClick={onLike}>
                <IcoCorazon on={liked} /> {liked ? 'Te gusta' : 'Me gusta'}
              </button>
              {wa !== '#' && (
                <a className="hh-b ghost" href={enlace(wa, `Hola, me interesa ${x.nombre} (código ${x.codigo}) de Joyería Hans.`)} target="_blank" rel="noopener noreferrer">
                  Preguntar por WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Rueda de piezas (disco a la DERECHA) ---------- */
type Geo = { w: number; h: number; cx: number; r1: number; r2: number; paso: number; hueco: number };
/* r1 = radio del disco, r2 = radio exterior, paso = grados por foto. cx > w deja medio disco fuera, como en el catálogo */
const GEO: Geo = { w: 400, h: 520, cx: 435, r1: 210, r2: 445, paso: 40, hueco: 8 };
const AUTO_MS = 4500;
const PAUSA_MS = 8000;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const sinMov = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Forma de un segmento del anillo centrado en el ángulo "a" (espejado: el centro está a la derecha) */
function segmento(g: Geo, a: number) {
  const rad = Math.PI / 180;
  const P = (r: number, d: number): [number, number] => [g.cx - r * Math.cos(d * rad), g.h / 2 + r * Math.sin(d * rad)];
  const medio = (r: number) => g.paso / 2 - Math.asin(g.hueco / 2 / r) / rad;
  const A = P(g.r1, a - medio(g.r1)), B = P(g.r2, a - medio(g.r2)), C = P(g.r2, a + medio(g.r2)), D = P(g.r1, a + medio(g.r1));
  const m = P((g.r1 + g.r2) / 2, a);
  const lado = 2.08 * Math.max(...[A, B, C, D, P(g.r1, a), P(g.r2, a)].map((q) => Math.max(Math.abs(q[0] - m[0]), Math.abs(q[1] - m[1]))));
  return { d: `M${A}L${B}A${g.r2} ${g.r2} 0 0 0 ${C}L${D}A${g.r1} ${g.r1} 0 0 1 ${A}Z`, m, lado };
}

function Disco({ lista, cats, cat, setCat, conteo, quieto, liked, onLike, onVer, onAdd }: {
  lista: HansPub[]; cats: string[]; cat: string; setCat: (c: string) => void; conteo: (c: string) => number; quieto: boolean;
  liked: (c: string) => boolean; onLike: (c: string) => void; onVer: (x: HansPub) => void; onAdd: (x: HansPub, m: Modo) => void;
}) {
  const g = GEO;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const n = lista.length;
  const circular = n >= 5;                      // con 5 o más piezas la rueda gira sin fin
  const inicio = circular ? 0 : Math.floor(Math.max(n - 1, 0) / 2);

  const [pos, setPos] = useState(inicio);
  const posRef = useRef(inicio);
  const destino = useRef(inicio);
  const raf = useRef(0);
  const caja = useRef<HTMLDivElement>(null);
  const encima = useRef(false);
  const pausaHasta = useRef(0);
  const arrastre = useRef<{ x: number; y: number; pos: number; movio: boolean } | null>(null);
  const ignorarClic = useRef(false);

  const limitar = useCallback((v: number) => (circular ? v : Math.max(0, Math.min(n - 1, v))), [circular, n]);
  const girarA = useCallback((meta: number) => {
    cancelAnimationFrame(raf.current);
    const fin = limitar(meta);
    destino.current = fin;
    const de = posRef.current;
    const ir = (v: number) => { posRef.current = v; setPos(v); };
    if (sinMov()) return ir(fin);
    const t0 = performance.now();
    const dura = window.innerWidth <= 760 ? 380 : 700;
    const f = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / dura));
      ir(de + (fin - de) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf.current = requestAnimationFrame(f);
    };
    raf.current = requestAnimationFrame(f);
  }, [limitar]);

  const mover = (d: number) => {
    if (!n) return;
    pausaHasta.current = Date.now() + PAUSA_MS;
    const sig = destino.current + d;
    girarA(!circular && (sig > n - 1 || sig < 0) ? mod(sig, n) : sig);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* Precarga las fotos para que no aparezcan huecos al girar */
  const ids = lista.map((x) => x.id).join('|');
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      [0, 1, 2, 3, -1, -2, -3].forEach((k) => {
        const u = lista[mod(k, lista.length)]?.fotos[0];
        if (!u) return;
        const im = new Image();
        im.decoding = 'async';
        im.src = u;
      });
    }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  /* Giro automático (se detiene con el mouse encima, al tocar, con una ventana abierta o fuera de pantalla) */
  useEffect(() => {
    if (quieto || n < 2 || sinMov()) return;
    const t = window.setInterval(() => {
      const r = caja.current?.getBoundingClientRect();
      if (!r || r.bottom < 80 || r.top > window.innerHeight - 80) return;
      if (document.hidden || encima.current || arrastre.current || Date.now() < pausaHasta.current) return;
      const sig = destino.current + 1;
      girarA(!circular && sig > n - 1 ? 0 : sig);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [quieto, n, circular, girarA]);

  const soltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a) return;
    if (!a.movio) return girarA(Math.round(posRef.current));
    ignorarClic.current = true;
    window.setTimeout(() => { ignorarClic.current = false; }, 80);
    const delta = posRef.current - a.pos;
    girarA(Math.abs(delta) > 0.15 && Math.abs(delta) < 0.5 ? Math.round(a.pos) + Math.sign(delta) : Math.round(posRef.current));
  };

  const actual = n ? mod(Math.round(pos), n) : 0;
  const activo = lista[actual];
  const centro = Math.round(pos);
  const slots = Array.from({ length: 9 }, (_, i) => centro - 4 + i).filter((k) => Math.abs((k - pos) * g.paso) < 135);
  const etiquetas = ['todas', ...cats];

  /* datos de la ficha lateral */
  const base = activo ? modoBase(activo) : 'menudeo';
  const agotado = !!activo && activo.stock <= 0;
  const pocas = !!activo && activo.stock > 0 && activo.stock <= 5;
  const specs: [string, string][] = activo
    ? [
        ['Tipo de pieza', catDe(activo)],
        ['Venta', tipoTxt(activo)],
        ...(activo.material ? [['Material', activo.material] as [string, string]] : []),
        ...(activo.oro ? [['Oro', `${activo.oro}${activo.gramos ? ` · ${activo.gramos} g` : ''}`] as [string, string]] : []),
        ['Disponibles', activo.stock > 0 ? `${activo.stock}` : 'Agotado por ahora'],
      ]
    : [];

  return (
    <div className="hn-disc">
      <div className="hw" ref={caja}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
        onPointerLeave={() => { encima.current = false; }}>
        <div className="hw-escena" style={{ aspectRatio: `${g.w} / ${g.h}` }}>
          <svg className="hw-svg" viewBox={`0 0 ${g.w} ${g.h}`} role="group" tabIndex={0}
            aria-label="Piezas de Hans. Usa las flechas del teclado para girar."
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
              if (e.key === 'Enter' && activo) onVer(activo);
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              cancelAnimationFrame(raf.current);
              pausaHasta.current = Date.now() + PAUSA_MS;
              arrastre.current = { x: e.clientX, y: e.clientY, pos: posRef.current, movio: false };
            }}
            onPointerMove={(e) => {
              const a = arrastre.current;
              if (!a || n < 2) return;
              const dx = e.clientX - a.x, dy = e.clientY - a.y;
              const d = e.pointerType === 'touch' || Math.abs(dx) > Math.abs(dy) ? dx : dy;
              if (!a.movio) {
                if (Math.abs(d) < 8) return;
                a.movio = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }
              const v2 = limitar(a.pos - d / 140);
              destino.current = v2;
              posRef.current = v2;
              setPos(v2);
            }}
            onPointerUp={soltar} onPointerCancel={soltar}
            onPointerLeave={() => { if (arrastre.current && !arrastre.current.movio) { arrastre.current = null; girarA(Math.round(posRef.current)); } }}>

            <circle className="hw-disco-fondo" cx={g.cx} cy={g.h / 2} r={g.r1 - 6} />
            <circle className="hw-aro" cx={g.cx} cy={g.h / 2} r={g.r1 - 6} />
            <circle className="hw-aro puntos" cx={g.cx} cy={g.h / 2} r={g.r1 - 12} style={{ strokeDashoffset: -pos * 60 }} />

            {slots.map((k) => {
              const s = segmento(g, (k - pos) * g.paso);
              const p = n && (circular || (k >= 0 && k < n)) ? lista[mod(k, n)] : null;
              const f = p ? p.fotos[0] ?? '' : '';
              const lejos = Math.min(1, Math.abs(k - pos));
              const clip = `${uid}s${k + 1000}`;
              return (
                <g key={k} className={p ? 'hw-seg' : 'hw-seg vacio'}
                  {...(p ? {
                    role: 'button', 'aria-label': `Ver ${p.nombre}`,
                    onClick: () => {
                      if (ignorarClic.current) return;
                      pausaHasta.current = Date.now() + PAUSA_MS;
                      if (lejos < 0.5) onVer(p); else girarA(k);   // la del centro se abre; las otras giran hasta el centro
                    },
                  } : {})}>
                  <clipPath id={clip}><path d={s.d} /></clipPath>
                  <path d={s.d} className="hw-fondo" />
                  <g clipPath={`url(#${clip})`}>
                    {f ? (
                      <image className="hw-img" href={f} x={s.m[0] - s.lado / 2} y={s.m[1] - s.lado / 2}
                        width={s.lado} height={s.lado} preserveAspectRatio="xMidYMid slice" />
                    ) : (
                      <path className="hw-gema" transform={`translate(${s.m[0] - 24} ${s.m[1] - 24}) scale(2)`}
                        d="M6 4h12l4 5-10 11L2 9zM2 9h20M9 4l-2 5 5 11 5-11-2-5" />
                    )}
                  </g>
                  <path d={s.d} className="hw-sombra" style={{ opacity: lejos * 0.42 }} />
                  <path d={s.d} className="hw-borde" style={{ opacity: p ? 1 - lejos * 0.8 : 0.2, strokeWidth: lejos < 0.5 ? 2.2 : 1.4 }} />
                </g>
              );
            })}
          </svg>

          {/* Disco: icono, "Joyería" y tipos de pieza (HTML, legible en móvil) */}
          <div className="hw-disco">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hw-logo" src={LOGO_HANS} alt="Hans" />
            <span className="hw-raya" aria-hidden />
            <small>Manillas</small>
            <span className="hw-raya" aria-hidden />
            <ul className="hw-cats" aria-label="Tipos de pieza">
              {etiquetas.map((c) => (
                <li key={c}>
                  <button type="button" aria-pressed={c === cat} onClick={() => setCat(c)}>
                    {c === 'todas' ? 'Todas' : c}<sup>{conteo(c)}</sup>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {n > 1 && <p className="hw-pista">Desliza hacia los lados para girar · toca la pieza del centro para verla</p>}
      </div>

      {/* Celular: resumen de la pieza protagonista + "Ver más" (abre todos los detalles) */}
      {activo && (
        <div className="hn-mini">
          <div className="hn-mini-fila">
            <button type="button" className="hn-nav" aria-label="Pieza anterior" disabled={n < 2} onClick={() => mover(-1)}>‹</button>
            <div className="hn-mini-txt">
              <small>{activo.codigo} · {actual + 1} de {n}</small>
              <h4>{activo.nombre}</h4>
              <b>{cop(precioDe(activo, base))}{base === 'mayorista' && <em> al por mayor</em>}</b>
              {agotado && <span className="hh-pill off">Agotado</span>}
            </div>
            <button type="button" className="hn-nav" aria-label="Pieza siguiente" disabled={n < 2} onClick={() => mover(1)}>›</button>
          </div>
          <button type="button" className="hh-b big" onClick={() => onVer(activo)}>Ver más</button>
        </div>
      )}

      {activo ? (
        <article className="hn-foco" aria-live="polite">
          <div className="hn-top">
            <span className="hh-cod">{activo.codigo}</span>
            <div className="hn-ctl">
              <span className="hn-cont"><b>{String(actual + 1).padStart(2, '0')}</b> / {String(n).padStart(2, '0')}</span>
              <button type="button" className="hn-nav" aria-label="Pieza anterior" disabled={n < 2} onClick={() => mover(-1)}>‹</button>
              <button type="button" className="hn-nav" aria-label="Pieza siguiente" disabled={n < 2} onClick={() => mover(1)}>›</button>
            </div>
          </div>

          <div className="hn-cuerpo" key={activo.id}>
            <div className="hn-pills">
              {agotado ? <span className="hh-pill off">Agotado</span> : pocas ? <span className="hh-pill">Últimas {activo.stock}</span> : activo.oro ? <span className="hh-pill">Oro {activo.oro}</span> : null}
              <span className="hh-pill soft">{catDe(activo)}</span>
            </div>
            <h4>{activo.nombre}</h4>
            {activo.descripcion && <p className="hn-desc">{activo.descripcion}</p>}

            <div className="hn-pre">
              {hayMenudeo(activo) && (
                <div className="hn-pre-main">
                  <span>{activo.tipo === 'tejida' ? 'Precio' : 'Individual'}</span>
                  <b>{cop(precioDe(activo, 'menudeo'))}</b>
                </div>
              )}
              {hayMayor(activo) && (
                <div className={hayMenudeo(activo) ? 'hn-pre-may' : 'hn-pre-main'}>
                  <span>Al por mayor</span>
                  <b>{cop(activo.mayorista)}</b>
                  {activo.minMayorista > 0 && <em>desde {activo.minMayorista} unidades</em>}
                </div>
              )}
            </div>

            <dl className="hn-spec">
              {specs.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          </div>

          <div className="hn-acc">
            <button type="button" className="hh-b big" disabled={agotado || precioDe(activo, base) <= 0} onClick={() => onAdd(activo, base)}>
              <IcoBolsa /> {agotado ? 'Agotado' : base === 'mayorista' && activo.minMayorista > 1 ? `Agregar ${activo.minMayorista} u.` : 'Agregar al pedido'}
            </button>
            <div className="hn-acc2">
              <button type="button" className="hh-b ghost" onClick={() => onVer(activo)}>Ver más</button>
              {hayMenudeo(activo) && hayMayor(activo) && (
                <button type="button" className="hh-b ghost" disabled={agotado || precioDe(activo, 'mayorista') <= 0} onClick={() => onAdd(activo, 'mayorista')}>
                  Mayor{activo.minMayorista > 1 ? ` (${activo.minMayorista} u.)` : ''}
                </button>
              )}
              <button type="button" className={`hh-b ghost hh-ico hh-like${liked(activo.codigo) ? ' on' : ''}`} aria-pressed={liked(activo.codigo)} aria-label="Me gusta" onClick={() => onLike(activo.codigo)}>
                <IcoCorazon on={liked(activo.codigo)} />
              </button>
            </div>
          </div>
        </article>
      ) : (
        <p className="hh-vacio hn-foco-vacio">No hay piezas en este tipo todavía.</p>
      )}
    </div>
  );
}

/* ---------- Carrito de Hans + pedido ---------- */
type Form = { cliente: string; telefono: string; email: string; zona: string; barrio: string; direccion: string; metodo_pago: string; notas: string; hp: string };
const FORM0: Form = { cliente: '', telefono: '', email: '', zona: '', barrio: '', direccion: '', metodo_pago: 'Efectivo', notas: '', hp: '' };

function CarritoHans({ lineas, setLineas, abierto, setAbierto, wa, zonas, domicilio }: {
  lineas: Linea[]; setLineas: React.Dispatch<React.SetStateAction<Linea[]>>; abierto: boolean; setAbierto: (v: boolean) => void; wa: string;
  zonas: string[]; domicilio: number;
}) {
  const [f, setF] = useState<Form>(FORM0);
  const [err, setErr] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ codigo: string; total: number } | null>(null);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const uds = lineas.reduce((s, l) => s + l.cant, 0);
  const subtotal = lineas.reduce((s, l) => s + l.cant * l.precio, 0);
  const total = subtotal + (lineas.length ? domicilio : 0);

  useEffect(() => {
    if (!abierto) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [abierto, setAbierto]);

  const cambiar = (key: string, d: number) =>
    setLineas((a) => a.map((l) => (l.key === key ? { ...l, cant: Math.max(l.min, Math.min(l.max, l.cant + d)) } : l)));
  const quitar = (key: string) => setLineas((a) => a.filter((l) => l.key !== key));

  async function enviar() {
    setErr('');
    if (!lineas.length) return setErr('Tu carrito está vacío.');
    if (!f.cliente.trim()) return setErr('Escribe tu nombre.');
    if (f.telefono.replace(/\D/g, '').length < 10) return setErr('Escribe un celular válido (10 dígitos).');
    if (!f.zona.trim()) return setErr(zonas.length ? 'Elige la zona de entrega.' : 'Escribe la zona de entrega.');
    if (!f.direccion.trim()) return setErr('Escribe la dirección de entrega.');
    setEnviando(true);
    try {
      const res = await fetch('/api/hans/pedido-web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, items: lineas.map((l) => ({ codigo: l.codigo, modo: l.modo, cant: l.cant })) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'No se pudo enviar el pedido');
      setListo({ codigo: String(d.codigo ?? ''), total: Number(d.total) || total });
      setLineas([]);
      setF(FORM0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo enviar el pedido');
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) return null;
  const cerrar = () => { setAbierto(false); setListo(null); setErr(''); };

  return (
    <div className="hc-fondo" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <aside className="hc-hoja" role="dialog" aria-modal="true" aria-label="Pedido Joyería Hans">
        <header className="hc-head">
          <div><small>Joyería Hans</small><h3>{listo ? '¡Pedido recibido!' : 'Tu pedido'}</h3></div>
          <button type="button" className="hh-x static" aria-label="Cerrar" onClick={cerrar}>×</button>
        </header>

        {listo ? (
          <div className="hc-body">
            <div className="hc-ok">
              <span>✓</span>
              <p>Tu pedido <b>{listo.codigo || 'quedó registrado'}</b> por <b>{cop(listo.total)}</b> llegó a Joyería Hans. Te contactaremos para confirmar la entrega y el pago.</p>
            </div>
            <div className="hh-btns" style={{ flexDirection: 'column' }}>
              {wa !== '#' && (
                <a className="hh-b ghost" href={enlace(wa, `Hola, hice el pedido ${listo.codigo} en Joyería Hans.`)} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
              )}
              <button type="button" className="hh-b" onClick={cerrar}>Listo</button>
            </div>
          </div>
        ) : lineas.length === 0 ? (
          <div className="hc-body"><p className="hh-vacio">Aún no has agregado piezas de Hans.</p></div>
        ) : (
          <>
            <div className="hc-body">
              <ul className="hc-lns">
                {lineas.map((l) => (
                  <li key={l.key}>
                    {l.foto
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={l.foto} alt="" />
                      : <span className="hc-nf" />}
                    <div className="hc-li">
                      <b>{l.nombre}</b>
                      <small>{l.codigo} · {l.modo === 'mayorista' ? `Mayor (mín. ${l.min})` : 'Individual'} · {cop(l.precio)}</small>
                      <div className="hc-row">
                        <div className="hc-step">
                          <button type="button" aria-label="Quitar una unidad" disabled={l.cant <= l.min} onClick={() => cambiar(l.key, -1)}>−</button>
                          <span aria-live="polite">{l.cant}</span>
                          <button type="button" aria-label="Agregar una unidad" disabled={l.cant >= l.max} onClick={() => cambiar(l.key, 1)}>+</button>
                        </div>
                        <strong>{cop(l.cant * l.precio)}</strong>
                        <button type="button" className="hc-del" aria-label={`Quitar ${l.nombre}`} onClick={() => quitar(l.key)}>Quitar</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <h4 className="hc-h">Tus datos y entrega</h4>
              <div className="hc-g">
                <div className="full"><label htmlFor="hc-n">Nombre *</label><input id="hc-n" className="hc-in" autoComplete="name" value={f.cliente} onChange={set('cliente')} /></div>
                <div><label htmlFor="hc-t">Celular / WhatsApp *</label><input id="hc-t" className="hc-in" inputMode="tel" autoComplete="tel" value={f.telefono} onChange={set('telefono')} placeholder="300 000 0000" /></div>
                <div><label htmlFor="hc-e">Correo (opcional)</label><input id="hc-e" className="hc-in" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></div>
                <div className="full"><label htmlFor="hc-d">Dirección de entrega *</label><input id="hc-d" className="hc-in" autoComplete="street-address" value={f.direccion} onChange={set('direccion')} placeholder="Calle, número, apto / indicaciones" /></div>
                <div>
                  <label htmlFor="hc-z">Zona de entrega *</label>
                  {zonas.length ? (
                    <select id="hc-z" className="hc-in" value={f.zona} onChange={set('zona')}>
                      <option value="">Elige tu zona</option>
                      {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
                    </select>
                  ) : (
                    <input id="hc-z" className="hc-in" value={f.zona} onChange={set('zona')} placeholder="Ciudad o municipio" />
                  )}
                </div>
                <div><label htmlFor="hc-c">Barrio</label><input id="hc-c" className="hc-in" value={f.barrio} onChange={set('barrio')} /></div>
              </div>
              <span className="hc-l">Método de pago</span>
              <div className="hc-chips" role="group" aria-label="Método de pago">
                {PAGOS.map((p) => (
                  <button key={p} type="button" aria-pressed={f.metodo_pago === p} onClick={() => setF((x) => ({ ...x, metodo_pago: p }))}>{p}</button>
                ))}
              </div>
              <label className="hc-l" htmlFor="hc-o">Notas (opcional)</label>
              <textarea id="hc-o" className="hc-in" rows={2} value={f.notas} onChange={set('notas')} placeholder="Color, indicaciones de entrega…" />
              {/* Campo trampa anti-spam: las personas no lo ven */}
              <input className="hc-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.hp} onChange={set('hp')} />
            </div>
            <footer className="hc-foot">
              {err && <p className="hc-err" role="alert">{err}</p>}
              <div className="hc-sub"><span>Piezas · {uds} u.</span><span>{cop(subtotal)}</span></div>
              <div className="hc-sub"><span>Domicilio{f.zona ? ` · ${f.zona}` : ''}</span><span>{domicilio > 0 ? cop(domicilio) : 'Por confirmar'}</span></div>
              <div className="hc-tot"><span>Total</span><b>{cop(total)}</b></div>
              <button type="button" className="hh-b big" onClick={enviar} disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
              <p className="hc-nota">Te contactamos para confirmar la entrega y el pago.</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

/* ---------- Sección ---------- */
export default function HansSeccion({ items, wa, zonas = [], domicilio = 0 }: { items: HansPub[]; wa: string; zonas?: string[]; domicilio?: number }) {
  const [cat, setCat] = useState('todas');
  const [ver, setVer] = useState<HansPub | null>(null);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [likes, setLikes] = useState<string[]>([]);
  const [carrito, setCarrito] = useState(false);
  const [aviso, setAviso] = useState('');
  const hidratado = useRef(false);
  const tAviso = useRef<number | undefined>(undefined);
  const cerrar = useCallback(() => setVer(null), []);
  const cats = useMemo(() => Array.from(new Set(items.map(catDe))), [items]);
  const lista = useMemo(() => (cat === 'todas' ? items : items.filter((x) => catDe(x) === cat)), [items, cat]);

  /* si la categoría elegida ya no existe, vuelve a "todas" */
  useEffect(() => { if (cat !== 'todas' && !cats.includes(cat)) setCat('todas'); }, [cats, cat]);

  /* Recuperar y guardar carrito y "me gusta" en este navegador */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const a = JSON.parse(raw);
        if (Array.isArray(a)) {
          setLineas(a.filter((l: Linea) => items.some((x) => x.codigo === l.codigo)).map((l: Linea) => ({ ...l, cant: Math.max(l.min, Math.min(l.max, l.cant)) })));
        }
      }
      const lk = localStorage.getItem(LS_LIKES);
      if (lk) { const b = JSON.parse(lk); if (Array.isArray(b)) setLikes(b.filter((c) => typeof c === 'string')); }
    } catch { /* sin almacenamiento */ }
    hidratado.current = true;
  }, [items]);
  useEffect(() => {
    if (!hidratado.current) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify(lineas)); } catch { /* sin almacenamiento */ }
  }, [lineas]);
  useEffect(() => {
    if (!hidratado.current) return;
    try { localStorage.setItem(LS_LIKES, JSON.stringify(likes)); } catch { /* sin almacenamiento */ }
  }, [likes]);

  const gusta = useCallback((c: string) => likes.includes(c), [likes]);
  const alternarLike = useCallback((c: string) => setLikes((a) => (a.includes(c) ? a.filter((v) => v !== c) : [...a, c])), []);

  const agregar = useCallback((x: HansPub, modo: Modo) => {
    const min = minDe(x, modo);
    const max = maxDe(x);
    const key = `${x.codigo}|${modo}`;
    setLineas((a) => {
      const i = a.findIndex((l) => l.key === key);
      if (i >= 0) return a.map((l, j) => (j === i ? { ...l, cant: Math.min(l.max, l.cant + 1) } : l));
      return [...a, { key, codigo: x.codigo, nombre: x.nombre, modo, cant: Math.min(max, min), precio: precioDe(x, modo), min, max, foto: x.fotos[0] ?? '' }];
    });
    setAviso(`${x.nombre} agregado${modo === 'mayorista' && min > 1 ? ` (${min} u.)` : ''}`);
    window.clearTimeout(tAviso.current);
    tAviso.current = window.setTimeout(() => setAviso(''), 2200);
  }, []);

  const uds = lineas.reduce((s, l) => s + l.cant, 0);

  return (
    <>
      <section id="hans" className="hn">
        <style>{`
          .hn { --o: #b08d3c; --o2: #e0b73f; --o3: #f3d77a; position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; padding: 72px 28px 84px;
            background:
              radial-gradient(ellipse 70% 55% at 22% 8%, rgba(255,236,170,.20), transparent 65%),
              radial-gradient(ellipse 60% 50% at 88% 92%, rgba(243,215,122,.16), transparent 62%),
              linear-gradient(180deg, rgba(8,40,26,.22), rgba(4,22,14,.34)),
              url('${FONDO}') center / cover no-repeat,
              #0b3a26; }
          /* Cadena dorada inferior */
          .hn::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 8px; background: repeating-linear-gradient(90deg, #b08d3c 0 10px, #f0d680 10px 16px, #b08d3c 16px 24px); }

          /* Escenario: rueda grande a la izquierda, marca + ficha a la derecha */
          .hn-in { position: relative; max-width: 1320px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); grid-template-rows: 1fr auto auto 1fr; column-gap: clamp(36px, 5vw, 84px); align-items: start; }
          .hn-vis, .hn-disc { display: contents; }
          .hw { grid-column: 1; grid-row: 1 / -1; align-self: center; }
          .hn-txt { grid-column: 2; grid-row: 2; }
          .hn-foco, .hn-foco-vacio { grid-column: 2; grid-row: 3; margin-top: 34px; }

          /* Marca */
          .hn-txt { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 22px; row-gap: 12px; align-items: center; }
          .hn-logo { grid-row: 1 / span 2; width: 92px; height: 92px; border-radius: 50%; object-fit: cover; border: 2px solid var(--o2); box-shadow: 0 0 0 5px rgba(224,183,63,.18), 0 10px 26px rgba(0,0,0,.45); background: #000; }
          .hn-tag { align-self: end; font-size: 12px; letter-spacing: .16em; color: var(--o3); text-shadow: 0 1px 8px rgba(0,0,0,.5); }
          .hn-h { align-self: start; margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: clamp(40px, 4.4vw, 62px); line-height: 1; color: #fff; text-shadow: 0 2px 18px rgba(0,0,0,.45); }
          .hn-p { grid-column: 1 / -1; margin: 6px 0 0; max-width: 52ch; font-size: 15px; line-height: 1.65; color: #e3ebe5; text-shadow: 0 1px 10px rgba(0,0,0,.5); }
          .hn-cta { grid-column: 1 / -1; display: flex; gap: 10px; flex-wrap: wrap; }
          .hn-cta .hh-b { flex: 0 0 auto; padding: 0 24px; }

          /* Ficha de la pieza */
          .hn-foco { position: relative; display: flex; flex-direction: column; gap: 20px; padding: 26px 28px 28px; border-radius: 22px; border: 1px solid rgba(243,215,122,.45);
            background: linear-gradient(165deg, rgba(14,70,46,.58), rgba(4,20,13,.78) 72%);
            box-shadow: 0 26px 60px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,236,170,.25); }
          .hn-foco::before { content: ""; position: absolute; left: 28px; right: 28px; top: 0; height: 1px; background: linear-gradient(90deg, transparent, var(--o3), transparent); }
          .hn-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
          .hn-ctl { display: flex; align-items: center; gap: 8px; }
          .hn-cont { margin-right: 6px; font-family: ui-monospace, Menlo, monospace; font-size: 12px; letter-spacing: .06em; color: #b4c2ba; }
          .hn-cont b { color: var(--o3); font-weight: 600; }
          .hn-nav { width: 42px; height: 42px; padding: 0 0 3px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; font-size: 24px; line-height: 1; color: var(--o3); background: rgba(3,16,10,.5); border: 1px solid rgba(243,215,122,.6); transition: background .2s, color .2s; }
          .hn-nav:hover:not(:disabled) { background: var(--o2); color: #1a1405; }
          .hn-nav:disabled { opacity: .3; cursor: not-allowed; }
          .hn-nav:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }

          .hn-cuerpo { display: flex; flex-direction: column; gap: 14px; min-width: 0; animation: hn-cambia .45s cubic-bezier(.2,.7,.2,1) both; }
          @keyframes hn-cambia { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
          .hn-pills { display: flex; flex-wrap: wrap; gap: 6px; min-height: 22px; }
          .hn-foco h4 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: clamp(30px, 3vw, 42px); line-height: 1.08; color: #fff; overflow-wrap: anywhere; }
          .hn-desc { margin: 0; max-width: 56ch; font-size: 14.5px; line-height: 1.65; color: #dbe4de; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

          .hn-pre { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
          .hn-pre > div { padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.07); }
          .hn-pre .hn-pre-main { border-color: rgba(243,215,122,.65); background: linear-gradient(160deg, rgba(243,215,122,.24), rgba(224,183,63,.06)); }
          .hn-pre span { display: block; font-size: 12px; color: #c3d0c7; margin-bottom: 4px; }
          .hn-pre b { display: block; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 700; font-size: 26px; line-height: 1.1; color: var(--o3); font-variant-numeric: lining-nums tabular-nums; }
          .hn-pre .hn-pre-may b { font-size: 21px; color: #f1f4e3; }
          .hn-pre em { display: block; margin-top: 4px; font-style: normal; font-size: 12px; color: #b4c5ba; }

          .hn-spec { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 26px; font-size: 13px; }
          .hn-spec div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,.14); }
          .hn-spec dt { color: #b4c2ba; white-space: nowrap; }
          .hn-spec dd { margin: 0; text-align: right; color: #f0f4f1; overflow-wrap: anywhere; }

          .hn-acc { display: grid; gap: 10px; }
          .hn-acc .hh-b.big { min-height: 54px; }
          .hn-acc2 { display: flex; gap: 10px; }
          .hn-acc2 .hh-b { flex: 1 1 0; }
          .hn-acc2 .hh-ico { flex: 0 0 48px; padding: 0; }
          .hn-foco-vacio { text-align: center; }

          /* ══ RUEDA DE HANS (disco a la derecha) ══ */
          .hw { position: relative; width: 100%; color: #f1ecd9; }
          .hw-escena { position: relative; width: 100%; overflow: hidden; container-type: inline-size; border-radius: 24px; border: 1px solid rgba(243,215,122,.4);
            background: radial-gradient(ellipse 50% 75% at 85% 50%, rgba(20,120,76,.32), transparent 75%), rgba(6,26,17,.34);
            box-shadow: 0 30px 70px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,236,170,.22); }
          .hw-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: pan-y; cursor: grab; -webkit-user-select: none; user-select: none; outline: none; }
          .hw-svg:active { cursor: grabbing; }
          .hw-svg:focus-visible { outline: 2px solid #e0b73f; outline-offset: -3px; border-radius: 24px; }
          .hw-disco-fondo { fill: rgba(4,20,13,.4); pointer-events: none; }
          .hw-aro { fill: none; stroke: rgba(243,215,122,.4); stroke-width: 1; pointer-events: none; }
          .hw-aro.puntos { stroke: rgba(243,215,122,.6); stroke-dasharray: 2 13; stroke-width: 2; stroke-linecap: round; }
          .hw-seg { cursor: pointer; -webkit-tap-highlight-color: transparent; }
          .hw-seg.vacio { cursor: default; }
          .hw-fondo { fill: #1a3a2b; stroke: none; }
          .hw-img { transform-box: fill-box; transform-origin: center; transition: transform .6s cubic-bezier(.2,.7,.2,1); -webkit-user-drag: none; }
          .hw-seg:hover .hw-img { transform: scale(1.07); }
          .hw-gema { fill: none; stroke: rgba(240,214,128,.3); stroke-width: 1; }
          .hw-sombra { fill: #04140d; stroke: none; pointer-events: none; }
          .hw-borde { fill: none; stroke: #f0cc55; pointer-events: none; }

          .hw-disco { position: absolute; right: 1.5%; top: 50%; transform: translateY(-50%); width: 34%; max-height: 92%; display: flex; flex-direction: column; align-items: center; text-align: center; pointer-events: none; }
          .hw-disco > * { pointer-events: auto; }
          .hw-logo { width: 17cqw; aspect-ratio: 1; border-radius: 50%; object-fit: cover; border: 1.5px solid #f0cc55; flex: 0 0 auto; background: #000; box-shadow: 0 0 0 4px rgba(243,215,122,.14), 0 8px 22px rgba(0,0,0,.45); }
          .hw-raya { width: 70%; height: 1px; flex: 0 0 auto; margin: 2.4cqw 0; background: linear-gradient(90deg, transparent, #f0cc55, transparent); }
          .hw-disco > small { font-family: var(--serif), Georgia, serif; font-variant: small-caps; font-size: clamp(14px, 4.6cqw, 24px); letter-spacing: .1em; color: #f3d77a; }
          .hw-cats { list-style: none; margin: 0; padding: 0 2px; width: 100%; max-height: 56cqw; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(224,183,63,.4) transparent; }
          .hw-cats button { position: relative; width: 100%; display: flex; align-items: baseline; justify-content: center; flex-wrap: wrap; gap: 3px; padding: 1.7cqw 0; border: 0; background: none; cursor: pointer;
            font-family: var(--serif), Georgia, serif; font-size: clamp(12.5px, 3.8cqw, 19px); line-height: 1.2; color: #cdd9d1; transition: color .2s; }
          .hw-cats button sup { font: 600 9.5px/1 system-ui, sans-serif; color: #8fa498; }
          .hw-cats button:hover { color: #fff; }
          .hw-cats button[aria-pressed="true"] { color: #f6dc86; }
          .hw-cats button[aria-pressed="true"]::after { content: ""; position: absolute; left: 25%; right: 25%; bottom: 1px; height: 1px; background: #f0cc55; }
          .hw-pista { margin: 12px 0 0; text-align: center; font-size: 12px; color: #c3d0c7; text-shadow: 0 1px 8px rgba(0,0,0,.6); }

          /* ===== Botones, galería, pastillas (compartidos) ===== */
          .hh-gal { position: relative; aspect-ratio: 1; background: #07241a; overflow: hidden; }
          .hh-gal img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: opacity .3s ease; user-select: none; }
          .hh-nofoto { position: absolute; inset: 0; display: grid; place-items: center; color: #b08d3c; font-size: 13px; }
          .hh-arr { position: absolute; top: 50%; transform: translateY(-50%); z-index: 2; width: 34px; height: 34px; padding: 0 0 3px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
            border: 1px solid rgba(255,255,255,.35); background: rgba(6,16,11,.6); color: #fff; font-size: 22px; line-height: 1; }
          .hh-arr:hover { background: var(--o2); color: #1a1405; border-color: var(--o2); }
          .hh-arr.prev { left: 8px; } .hh-arr.next { right: 8px; }
          .hh-dots { position: absolute; left: 50%; transform: translateX(-50%); bottom: 8px; z-index: 2; display: flex; gap: 5px; padding: 3px 7px; border-radius: 99px; background: rgba(6,16,11,.5); }
          .hh-dots button { width: 7px; height: 7px; padding: 0; border-radius: 50%; cursor: pointer; border: 1px solid rgba(255,255,255,.8); background: rgba(0,0,0,.35); }
          .hh-dots button[aria-pressed="true"] { background: var(--o2); border-color: var(--o2); }
          .hh-pill { font-size: 10.5px; padding: 3px 9px; border-radius: 99px; font-weight: 600; color: var(--o3); border: 1px solid rgba(243,215,122,.55); background: rgba(224,183,63,.16); white-space: nowrap; }
          .hh-pill.soft { color: #e0e7e3; border-color: rgba(255,255,255,.28); background: rgba(255,255,255,.08); font-weight: 500; }
          .hh-pill.off { background: #5a2b25; border-color: #8a3f36; color: #ffd9d4; }
          .hh-pre { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
          .hh-pre > div { border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); border-radius: 10px; padding: 8px 11px; }
          .hh-pre span { display: block; font-size: 11px; color: #93a09a; }
          .hh-pre b { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 700; font-size: 18px; color: var(--o3); font-variant-numeric: lining-nums tabular-nums; }
          .hh-pre em { display: block; font-style: normal; font-size: 11px; color: #93a09a; }
          .hh-btns { display: flex; gap: 8px; margin-top: auto; padding-top: 4px; flex-wrap: wrap; }
          .hh-b { flex: 1; min-height: 42px; padding: 0 12px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; text-align: center; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none;
            border: 1px solid transparent; background: linear-gradient(135deg, var(--o3), var(--o2) 55%, var(--o)); color: #1a1405 !important; transition: filter .2s, transform .2s; }
          .hh-b:hover:not(:disabled) { filter: brightness(1.08); }
          .hh-b:disabled { opacity: .4; cursor: not-allowed; }
          .hh-b.ghost { background: rgba(3,16,10,.35); color: var(--o3) !important; border-color: rgba(243,215,122,.7); }
          .hh-b.big { min-height: 50px; flex: none; width: 100%; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; }
          .hh-like.on { background: rgba(224,133,107,.16); border-color: #e0856b; color: #ffb8a6 !important; }
          .hh-b:focus-visible, .hh-arr:focus-visible, .hh-x:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }
          .hh-vacio { text-align: center; color: #c3d0c7; font-size: 14px; padding: 20px 0; }

          /* ===== Detalle (popup) ===== */
          .hh-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(3,12,8,.7); }
          .hh-hoja { position: relative; width: 100%; max-width: 920px; max-height: 92vh; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); border-radius: 18px; color: #f4efdc;
            border: 1px solid rgba(224,183,63,.4); background: linear-gradient(175deg, #0c3322, #07140e 60%, #030806); animation: hh-up .3s cubic-bezier(.2,.7,.2,1) both; }
          @keyframes hh-up { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }
          .hh-hoja .hh-gal { aspect-ratio: auto; min-height: 460px; height: 100%; }
          .hh-x { position: absolute; top: 10px; right: 10px; z-index: 5; width: 36px; height: 36px; padding: 0 0 3px; border-radius: 50%; border: 1px solid rgba(255,255,255,.35); background: rgba(6,16,11,.7); color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }
          .hh-x.static { position: static; flex: 0 0 auto; }
          .hh-det { padding: 22px 22px 20px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
          .hh-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding-right: 40px; }
          .hh-cod { font-family: ui-monospace, Menlo, monospace; font-size: 12px; letter-spacing: .08em; padding: 3px 10px; border-radius: 8px; color: #1a1405; font-weight: 700; background: linear-gradient(135deg, var(--o3), var(--o2)); }
          .hh-det h4 { margin: 0; padding-right: 40px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 28px; line-height: 1.15; color: #fff; }
          .hh-desc { margin: 0; font-size: 14px; line-height: 1.65; color: #c5d0c8; }
          .hh-dl { margin: 0; display: grid; gap: 6px; font-size: 13px; }
          .hh-dl div { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,.08); }
          .hh-dl dt { color: #93a09a; } .hh-dl dd { margin: 0; text-align: right; }
          .hh-ul { margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.7; color: #c5d0c8; }
          .hh-video { width: 100%; max-height: 220px; border-radius: 12px; background: #000; }
          .hh-det .hh-btns { flex-direction: column; } .hh-det .hh-b { min-height: 46px; flex: none; }
          .hh-sec { display: flex; gap: 8px; flex-wrap: wrap; } .hh-sec .hh-b { flex: 1 1 140px; }

          /* ===== Botón flotante del pedido + aviso ===== */
          .hc-fab { position: fixed; left: 16px; bottom: 18px; z-index: 60; display: inline-flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 20px 0 16px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 700;
            color: #1a1405; border: 0; background: linear-gradient(135deg, var(--o3), var(--o2) 55%, var(--o)); box-shadow: 0 14px 30px rgba(0,0,0,.45), 0 0 0 4px rgba(3,12,8,.35); animation: hc-pop .4s cubic-bezier(.2,.7,.2,1) both; }
          .hc-fab b { min-width: 22px; height: 22px; padding: 0 6px; display: grid; place-items: center; border-radius: 99px; font-size: 12px; color: var(--o3); background: #06241a; }
          @keyframes hc-pop { from { opacity: 0; transform: translateY(14px) scale(.9); } to { opacity: 1; transform: none; } }
          .hc-aviso { position: fixed; left: 50%; transform: translateX(-50%); bottom: 88px; z-index: 70; max-width: calc(100vw - 32px); padding: 11px 18px; border-radius: 99px; font-size: 13px; font-weight: 600; color: #f4efdc; background: rgba(6,36,26,.95);
            border: 1px solid rgba(224,183,63,.6); box-shadow: 0 14px 30px rgba(0,0,0,.45); animation: hc-pop .25s ease both; }
          .hc-aviso::before { content: "✓ "; color: var(--o3); }

          /* ===== Carrito de Hans ===== */
          .hc-fondo { position: fixed; inset: 0; z-index: 110; display: flex; justify-content: flex-end; background: rgba(3,12,8,.72); }
          .hc-hoja { width: min(100%, 460px); height: 100%; display: flex; flex-direction: column; color: #f4efdc; border-left: 1px solid rgba(224,183,63,.4); background: linear-gradient(175deg, #0c3322, #07140e 55%, #030806); animation: hc-in .3s cubic-bezier(.2,.7,.2,1) both; }
          @keyframes hc-in { from { transform: translateX(40px); opacity: 0; } to { transform: none; opacity: 1; } }
          .hc-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; border-bottom: 1px solid rgba(224,183,63,.25); }
          .hc-head small { display: block; font-size: 10.5px; letter-spacing: .24em; text-transform: uppercase; color: var(--o2); margin-bottom: 4px; }
          .hc-head h3 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 24px; color: #fff; }
          .hc-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 20px; overscroll-behavior: contain; }
          .hc-lns { list-style: none; margin: 0 0 20px; padding: 0; display: grid; gap: 12px; }
          .hc-lns li { display: flex; gap: 12px; padding: 10px; border-radius: 14px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); }
          .hc-lns img, .hc-nf { flex: 0 0 64px; width: 64px; height: 64px; border-radius: 10px; object-fit: cover; background: #07241a; }
          .hc-li { min-width: 0; flex: 1; }
          .hc-li b { display: block; font-size: 14px; color: #fff; line-height: 1.25; }
          .hc-li small { display: block; margin: 2px 0 8px; font-size: 11.5px; color: #9fb1a5; }
          .hc-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
          .hc-row strong { margin-left: auto; font-family: system-ui, sans-serif; font-size: 14px; color: var(--o3); }
          .hc-step { display: inline-flex; align-items: center; border: 1px solid rgba(224,183,63,.45); border-radius: 99px; overflow: hidden; }
          .hc-step button { width: 32px; height: 32px; cursor: pointer; border: 0; background: transparent; color: var(--o3); font-size: 18px; line-height: 1; }
          .hc-step button:disabled { opacity: .3; cursor: not-allowed; }
          .hc-step span { min-width: 28px; text-align: center; font-size: 13px; font-weight: 700; }
          .hc-del { border: 0; background: none; cursor: pointer; font: inherit; font-size: 12px; color: #f0a48f; text-decoration: underline; padding: 4px; }
          .hc-h { margin: 4px 0 12px; font: 600 11px/1 system-ui, sans-serif; letter-spacing: .22em; text-transform: uppercase; color: var(--o2); }
          .hc-g { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
          .hc-g .full { grid-column: 1 / -1; }
          .hc-g label, .hc-l { display: block; margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #b9c4be; }
          .hc-l { margin-top: 14px; }
          .hc-in { width: 100%; padding: 11px 13px; font: inherit; font-size: 14px; color: #e8ede9; background: #18211d; border: 1px solid #33423b; border-radius: 12px; }
          .hc-in:focus-visible { outline: none; border-color: var(--o2); box-shadow: 0 0 0 3px rgba(224,183,63,.2); }
          .hc-chips { display: flex; flex-wrap: wrap; gap: 8px; }
          .hc-chips button { cursor: pointer; padding: 8px 14px; font: inherit; font-size: 12.5px; color: #cfd6d2; background: #18211d; border: 1px solid #33423b; border-radius: 99px; }
          .hc-chips button[aria-pressed="true"] { color: #1a1405; font-weight: 600; background: linear-gradient(135deg, var(--o3), var(--o2)); border-color: transparent; }
          .hc-hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
          .hc-foot { padding: 14px 20px 18px; border-top: 1px solid rgba(224,183,63,.25); background: rgba(3,12,8,.6); display: grid; gap: 10px; }
          .hc-sub { display: flex; justify-content: space-between; font-size: 12.5px; color: #9fb1a5; }
          .hc-sub span:last-child { font-family: system-ui, sans-serif; color: #dfe5e1; }
          select.hc-in { appearance: none; -webkit-appearance: none; padding-right: 34px; background-image: linear-gradient(45deg, transparent 50%, #e0b73f 50%), linear-gradient(135deg, #e0b73f 50%, transparent 50%); background-position: calc(100% - 18px) 50%, calc(100% - 13px) 50%; background-size: 5px 5px; background-repeat: no-repeat; }
          .hc-tot { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; color: #b9c4be; }
          .hc-tot b { font-family: system-ui, sans-serif; font-size: 22px; color: var(--o3); }
          .hc-err { margin: 0; padding: 9px 12px; font-size: 12.5px; color: #f0a48f; border-radius: 10px; border: 1px solid rgba(224,133,107,.4); background: rgba(224,133,107,.1); }
          .hc-nota { margin: 0; text-align: center; font-size: 11.5px; color: #8fa397; }
          .hc-ok { display: flex; gap: 14px; align-items: center; margin-bottom: 18px; padding: 16px; border-radius: 16px; border: 1px solid rgba(224,183,63,.35); background: rgba(15,95,59,.3); }
          .hc-ok span { flex: 0 0 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; font-size: 24px; font-weight: 700; color: #1a1405; background: linear-gradient(135deg, var(--o3), var(--o2)); }
          .hc-ok p { margin: 0; font-size: 14px; line-height: 1.55; color: #dfe5e1; } .hc-ok b { color: var(--o3); }

          @media (max-width: 860px) {
            .hc-fab { bottom: calc(92px + env(safe-area-inset-bottom)); }
            .hc-aviso { bottom: calc(158px + env(safe-area-inset-bottom)); }
          }

          /* Tablet y móvil: marca arriba, rueda a todo el ancho, ficha debajo */
          @media (max-width: 1000px) {
            .hn { padding: 44px 16px 56px; }
            .hn-in { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; row-gap: 26px; }
            .hn-txt { grid-column: 1; grid-row: 1; grid-template-columns: minmax(0, 1fr); justify-items: center; text-align: center; row-gap: 10px; }
            .hn-logo { grid-row: auto; width: 80px; height: 80px; }
            .hn-tag, .hn-h { align-self: auto; }
            .hn-p { max-width: 38ch; }
            .hn-cta { justify-content: center; }
            .hw { grid-column: 1; grid-row: 2; max-width: 620px; justify-self: center; }
            .hn-foco, .hn-foco-vacio { grid-column: 1; grid-row: 3; margin-top: 0; max-width: 620px; justify-self: center; width: 100%; }
          }
          @media (max-width: 760px) {
            .hw-escena { width: calc(100% + 16px); margin: 0 -8px; border-radius: 18px; }
            .hn-foco { padding: 20px 18px 22px; gap: 16px; }
            .hn-foco::before { left: 18px; right: 18px; }
            .hn-foco h4 { font-size: 28px; }
            .hn-pre b { font-size: 24px; }
            .hn-spec { grid-template-columns: 1fr; }
            .hh-modal { padding: 0; align-items: end; }
            .hh-hoja { grid-template-columns: 1fr; max-height: 92vh; border-radius: 20px 20px 0 0; animation-name: hh-sheet; }
            @keyframes hh-sheet { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
            .hh-hoja .hh-gal { min-height: 0; height: auto; aspect-ratio: 1; }
            .hh-det { padding: 18px 16px calc(18px + env(safe-area-inset-bottom)); }
            .hh-det h4 { font-size: 24px; }
            .hc-fondo { align-items: flex-end; }
            .hc-hoja { width: 100%; height: auto; max-height: 94dvh; border-left: 0; border-radius: 20px 20px 0 0; border-top: 1px solid rgba(224,183,63,.4); animation-name: hh-sheet; }
            .hc-body { padding: 14px 16px; } .hc-head, .hc-foot { padding-left: 16px; padding-right: 16px; }
            .hc-foot { padding-bottom: calc(18px + env(safe-area-inset-bottom)); }
            .hc-g { grid-template-columns: 1fr; }
          }
          @media (prefers-reduced-motion: reduce) {
            .hh-hoja, .hc-hoja, .hc-fab, .hc-aviso, .hn-cuerpo { animation: none; }
            .hw-img { transition: none; }
          }

          .hn-mini, .hn-firma { display: none; }
          /* ══ CELULAR: solo rueda + resumen; los detalles van en la ventana ══ */
          @media (max-width: 760px) {
            .hn { padding: 16px 12px 26px; content-visibility: auto; contain-intrinsic-size: auto 700px; }
            .hn-in { row-gap: 10px; }
            .hn-txt, .hn-foco, .hw-pista { display: none; }
            .hn-firma { grid-column: 1; grid-row: 1; display: flex; align-items: center; gap: 12px; padding-bottom: 10px; border-bottom: 1px solid rgba(243,215,122,.35); }
            .hn-firma img { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }
            .hn-firma span { display: block; font-size: 10px; letter-spacing: .24em; text-transform: uppercase; color: var(--o2); }
            .hn-firma b { display: block; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 25px; line-height: 1.15; color: #fff4c7; }
            /* la rueda va sin cuadro y pegada al borde derecho: las piezas se ven más grandes */
            .hw { grid-column: 1; grid-row: 2; justify-self: end; max-width: none; width: calc(100% + 12px); margin-right: -12px; }
            .hw-escena { width: 100%; margin: 0; border: 0; border-radius: 22px 0 0 22px; background: none; box-shadow: none; }
            .hw-disco-fondo { fill: rgba(4,22,14,.9); }
            .hw-aro { stroke: rgba(243,215,122,.75); }
            .hw-sombra { fill-opacity: .6; }
            .hw-img { transition: none; }
            .hn-mini { display: grid; gap: 10px; grid-column: 1; grid-row: 3; width: 100%; padding: 12px; border-radius: 18px; text-align: center; border: 1px solid rgba(243,215,122,.45); background: rgba(4,22,14,.92); }
            .hn-mini-fila { display: grid; grid-template-columns: 42px minmax(0, 1fr) 42px; align-items: center; gap: 8px; }
            .hn-mini-txt { display: grid; gap: 3px; justify-items: center; min-width: 0; }
            .hn-mini small { font-size: 10.5px; letter-spacing: .16em; text-transform: uppercase; color: var(--o2); }
            .hn-mini h4 { margin: 0; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 20px; line-height: 1.25; color: #fff; }
            .hn-mini b { font: 700 19px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif; color: var(--o3); }
            .hn-mini em { font-style: normal; font-weight: 400; font-size: 12px; color: #b4c5ba; }
            .hn-mini .hh-b.big { min-height: 46px; }

            /* Ventana: la joya queda FIJA arriba y solo se desplaza el texto */
            .hh-hoja { display: flex; flex-direction: column; height: 92vh; height: 92dvh; overflow: hidden; }
            .hh-hoja .hh-gal { flex: 0 0 42%; aspect-ratio: auto; height: auto; }
            .hh-hoja .hh-gal img { object-fit: contain; }
            .hh-det { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 0; }
            .hh-det > * { flex-shrink: 0; }
            .hh-det .hh-btns { position: sticky; bottom: 0; z-index: 3; margin: auto -16px 0; padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); background: #07140e; border-top: 1px solid rgba(224,183,63,.3); gap: 6px; }
            .hh-det .hh-b { min-height: 40px; }
            .hh-sec { flex-wrap: nowrap; }
            .hh-det .hh-sec .hh-b { flex: 1 1 0; height: 40px; padding: 0 8px; }
          }

          /* ══ COMPUTADOR: toda la sección cabe en una pantalla ══ */
          @media (min-width: 1001px) {
            .hn { padding: 18px 28px 26px; }
            .hn-in { column-gap: clamp(28px, 3.5vw, 56px); }
            /* la rueda se mide según el alto de la pantalla */
            .hw { justify-self: center; width: min(100%, max(360px, calc((100svh - 92px) * .769))); }
            .hw-pista { margin-top: 8px; }

            .hn-txt { grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 14px; row-gap: 6px; }
            .hn-logo { width: 60px; height: 60px; box-shadow: 0 0 0 4px rgba(224,183,63,.18), 0 8px 18px rgba(0,0,0,.4); }
            .hn-tag { grid-column: 2; grid-row: 1; font-size: 11px; }
            .hn-h { grid-column: 2; grid-row: 2; font-size: clamp(28px, 2.7vw, 40px); }
            .hn-cta { grid-column: 3; grid-row: 1 / span 2; justify-content: flex-end; }
            .hn-cta .hh-b { min-height: 38px; padding: 0 16px; }
            .hn-p { grid-row: 3; max-width: none; margin-top: 2px; font-size: 13px; line-height: 1.5; }

            .hn-foco, .hn-foco-vacio { margin-top: 12px; }
            .hn-foco { gap: 11px; padding: 14px 20px 16px; border-radius: 18px; }
            .hn-nav { width: 34px; height: 34px; font-size: 20px; }
            .hn-cuerpo { gap: 8px; }
            .hn-foco h4 { font-size: clamp(24px, 2.1vw, 30px); }
            .hn-desc { font-size: 13px; line-height: 1.5; -webkit-line-clamp: 2; }
            .hn-pre { gap: 8px; }
            .hn-pre > div { padding: 8px 12px; border-radius: 12px; }
            .hn-pre span { margin-bottom: 1px; font-size: 11px; }
            .hn-pre b { font-size: 21px; }
            .hn-pre .hn-pre-may b { font-size: 18px; }
            .hn-pre em { margin-top: 1px; font-size: 11px; }
            .hn-spec { font-size: 12.5px; gap: 0 20px; }
            .hn-spec div { padding: 5px 0; }
            .hn-acc { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 8px; align-items: stretch; }
            .hn-acc > :only-child { grid-column: 1 / -1; }
            .hn-acc .hh-b.big { min-height: 42px; height: 100%; padding: 0 10px; font-size: 12px; letter-spacing: .08em; }
            .hn-acc2 { gap: 8px; }
            .hn-acc2 .hh-b { min-height: 42px; padding: 0 8px; }
            .hn-acc2 .hh-ico { flex-basis: 42px; padding: 0; }
          }
          /* pantallas de computador muy bajitas */
          @media (min-width: 1001px) and (max-height: 680px) {
            .hn { padding-top: 12px; padding-bottom: 20px; }
            .hn-p, .hn-desc, .hw-pista { display: none; }
            .hw { width: min(100%, max(340px, calc((100svh - 50px) * .769))); }
          }

          /* ══ Nombre junto al logo: letra VERDE sobre placa marfil, se lee sobre cualquier fondo ══ */
          .hn-txt, .hn-firma { padding: 14px 18px; border-radius: 16px; background: #fbf8ec; border: 1px solid rgba(176,141,60,.65); box-shadow: 0 14px 30px rgba(0,0,0,.28); }
          .hn .hn-txt .hn-tag, .hn .hn-txt .hn-h, .hn .hn-txt .hn-p, .hn .hn-firma span, .hn .hn-firma b { color: #0b4a30 !important; text-shadow: none; }
          .hn .hn-firma span { font-weight: 700; }
          @media (max-width: 760px) { .hn-firma { padding: 10px 14px; } }

                    /* ══ Rueda: disco claro y letras VERDES (legibles en web y celular) ══ */
          .hn .hw-disco-fondo { fill: #f1f6ee; fill-opacity: .97; }
          .hn .hw-aro { stroke: rgba(176,141,60,.85); }
          .hn .hw-aro.puntos { stroke: rgba(176,141,60,.95); }
          .hn .hw-raya { background: linear-gradient(90deg, transparent, #b08d3c, transparent); }
          .hn .hw-disco > small { color: #0b4a30; font-weight: 600; }
          .hn .hw-cats { scrollbar-color: rgba(11,74,48,.4) transparent; }
          .hn .hw-cats button { color: #0b4a30; font-weight: 500; }
          .hn .hw-cats button sup { color: #3f7a5c; }
          .hn .hw-cats button:hover { color: #052e1d; }
          .hn .hw-cats button[aria-pressed="true"] { color: #0b4a30; font-weight: 700; }
          .hn .hw-cats button[aria-pressed="true"]::after { height: 2px; background: #b08d3c; }
        `}</style>

        <div className="hn-in">
          {/* Celular: firma que une las dos marcas en una sola casa */}
          <div className="hn-firma">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-jks.webp" alt="" width={44} height={44} loading="lazy" decoding="async" />
            <div><span>Karen Sprockel&apos;s presenta</span><b>Manillas Hans</b></div>
          </div>
          <div className="hn-txt">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hn-logo" src={LOGO_HANS} alt="Joyería Hans" />
            <span className="hn-tag">Karen Sprockel&apos;s presenta</span>
            <h2 className="hn-h">Manillas Hans</h2>
            <p className="hn-p">La línea de manillas de nuestra casa, con detalles que brillan. Llévalas por unidad o al por mayor.</p>
            <div className="hn-cta">
              {wa !== '#' && (
                <a className="hh-b" href={enlace(wa, 'Hola, quiero información de Joyería Hans.')} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              )}
              {uds > 0 && (
                <button type="button" className="hh-b ghost" onClick={() => setCarrito(true)}><IcoBolsa /> Mi pedido ({uds})</button>
              )}
            </div>
          </div>

          <div className="hn-vis">
            {items.length === 0 ? (
              <p className="hh-vacio">Muy pronto: nuestro catálogo de Hans.</p>
            ) : (
              <Disco
                key={cat}
                lista={lista}
                cats={cats}
                cat={cat}
                setCat={setCat}
                conteo={(c) => (c === 'todas' ? items.length : items.filter((x) => catDe(x) === c).length)}
                quieto={!!ver || carrito}
                liked={gusta}
                onLike={alternarLike}
                onVer={setVer}
                onAdd={agregar}
              />
            )}
          </div>
        </div>
      </section>

      {ver && <Detalle x={ver} wa={wa} liked={gusta(ver.codigo)} onLike={() => alternarLike(ver.codigo)} onClose={cerrar} onAdd={(m) => agregar(ver, m)} />}

      {uds > 0 && !carrito && (
        <button type="button" className="hc-fab" onClick={() => setCarrito(true)} aria-label={`Ver pedido de Hans, ${uds} unidades`}>
          <IcoBolsa /> Pedido Hans <b>{uds}</b>
        </button>
      )}
      {aviso && <div className="hc-aviso" role="status">{aviso}</div>}

      <CarritoHans lineas={lineas} setLineas={setLineas} abierto={carrito} setAbierto={setCarrito} wa={wa} zonas={zonas} domicilio={domicilio} />
    </>
  );
}