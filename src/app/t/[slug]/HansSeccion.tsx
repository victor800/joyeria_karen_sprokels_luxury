// 📁 RUTA: src/app/t/[slug]/HansSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SeccionHero from './SeccionHero';
import type { HansPub } from '@/lib/hans-publico';

const LOGO_HANS = '/hans.webp';
/** Video del hero de Hans. Debe estar en /public con este nombre. */
const VIDEO_HANS = '/hans-luciendo-web.mp4';
/** Velocidad del video: 1 = normal, 0.6 = lento, 0.4 = muy lento */
const VELOCIDAD_VIDEO = 0.6;
/** Cada cuántos ms avanza solo el anillo (se pausa al tocarlo) */
const AUTO_MS = 4800;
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
        <Galeria fotos={x.fotos} alt={x.nombre} auto />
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

/* ---------- Anillo giratorio + dial ---------- */
function Rueda({ lista, cats, cat, setCat, pausar, liked, onLike, onVer, onAdd }: {
  lista: HansPub[]; cats: string[]; cat: string; setCat: (c: string) => void; pausar: boolean;
  liked: (c: string) => boolean; onLike: (c: string) => void; onVer: (x: HansPub) => void; onAdd: (x: HansPub, m: Modo) => void;
}) {
  const n = lista.length;
  const step = n ? 360 / n : 360;
  const [rot, setRot] = useState(0);
  const [agu, setAgu] = useState(0);
  const [pausa, setPausa] = useState(false);
  const drag = useRef<{ x: number; mov: boolean } | null>(null);

  const etiquetas = useMemo(() => ['todas', ...cats], [cats]);
  const k = etiquetas.length;
  const act = n ? ((Math.round(-rot / step) % n) + n) % n : 0;
  const activo = lista[act];

  /* al cambiar de tipo, el anillo vuelve al inicio */
  useEffect(() => { setRot(0); }, [cat]);

  /* la aguja apunta al tipo elegido (por el camino más corto) */
  useEffect(() => {
    const t = (Math.max(0, etiquetas.indexOf(cat)) * 360) / k;
    setAgu((cur) => cur + ((((t - cur) % 360) + 540) % 360) - 180);
  }, [cat, etiquetas, k]);

  const go = useCallback((d: number) => setRot((r) => r - d * step), [step]);

  const irA = (i: number) => {
    let d = (i - act + n) % n;
    if (d > n / 2) d -= n;
    setRot((r) => r - d * step);
  };

  useEffect(() => {
    if (n < 2 || pausa || pausar) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => go(1), AUTO_MS);
    return () => clearInterval(t);
  }, [n, pausa, pausar, go]);

  const abajo = (e: React.PointerEvent) => { drag.current = { x: e.clientX, mov: false }; setPausa(true); };
  const arriba = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) {
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 36) { go(dx < 0 ? 1 : -1); d.mov = true; }
    }
    window.setTimeout(() => { drag.current = null; }, 0);
  };
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };

  return (
    <div className="hw">
      <div
        className="hw-stage"
        style={{ ['--n' as string]: Math.max(n, 1) }}
        tabIndex={0}
        role="group"
        aria-label="Anillo de piezas. Usa las flechas para girar"
        onKeyDown={tecla}
        onPointerDown={abajo}
        onPointerUp={arriba}
        onPointerCancel={() => { drag.current = null; }}
        onMouseEnter={() => setPausa(true)}
        onMouseLeave={() => setPausa(false)}
      >
        <i className="hw-halo" />
        <i className="hw-ticks" />
        <i className="hw-orbit" />

        <div className="hw-ring" style={{ transform: `rotate(${rot}deg)` }}>
          {lista.map((x, i) => {
            const a = i * step;
            const on = i === act;
            return (
              <div key={x.id} className="hw-slot" style={{ transform: `rotate(${a}deg) translateY(calc(var(--S) * -0.38))`, zIndex: on ? 3 : 1 }}>
                <button
                  type="button"
                  className={`hw-tile${on ? ' on' : ''}`}
                  style={{ transform: `rotate(${-(a + rot)}deg) scale(${on ? 1.2 : 1})` }}
                  aria-label={`${x.nombre}, ${cop(precioDe(x, hayMenudeo(x) ? 'menudeo' : 'mayorista'))}`}
                  onClick={() => { if (drag.current?.mov) return; irA(i); onVer(x); }}
                >
                  {x.fotos[0]
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={x.fotos[0]} alt="" draggable={false} />
                    : <span>Sin foto</span>}
                </button>
              </div>
            );
          })}
        </div>

        {/* Dial central: aquí se elige el tipo de pulsera */}
        <div className="hw-dial" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <span className="hw-dial-t">Tipo de pieza</span>
          {etiquetas.map((c, j) => {
            const ang = ((-90 + (j * 360) / k) * Math.PI) / 180;
            const rr = k > 5 ? (j % 2 ? 0.1 : 0.165) : 0.15;
            return (
              <button
                key={c}
                type="button"
                className="hw-lab"
                aria-pressed={cat === c}
                style={{ transform: `translate(-50%, -50%) translate(calc(var(--S) * ${(Math.cos(ang) * rr).toFixed(4)}), calc(var(--S) * ${(Math.sin(ang) * rr).toFixed(4)}))` }}
                onClick={() => setCat(c)}
              >
                {c === 'todas' ? 'Todas' : c}
              </button>
            );
          })}
          <span className="hw-aguja" style={{ transform: `translateX(-50%) rotate(${agu}deg)` }} />
          <span className="hw-hub" />
        </div>
      </div>

      {/* Pieza al frente */}
      {activo ? (
        <div className="hw-foco">
          <button type="button" className="hw-nav" aria-label="Pieza anterior" disabled={n < 2} onClick={() => go(-1)}>‹</button>
          <div className="hw-info">
            <small>{activo.codigo} · {act + 1} de {n}</small>
            <h4>{activo.nombre}</h4>
            <p className="hw-precio">
              <b>{cop(precioDe(activo, hayMenudeo(activo) ? 'menudeo' : 'mayorista'))}</b>
              {hayMenudeo(activo) && hayMayor(activo) && activo.mayorista > 0 && (
                <em>Mayor {cop(activo.mayorista)}{activo.minMayorista > 0 ? ` · desde ${activo.minMayorista} u.` : ''}</em>
              )}
              {!hayMenudeo(activo) && activo.minMayorista > 0 && <em>Mínimo {activo.minMayorista} unidades</em>}
            </p>
            <div className="hh-btns">
              <button type="button" className="hh-b ghost" onClick={() => onVer(activo)}>Ver detalles</button>
              <button
                type="button"
                className="hh-b"
                disabled={activo.stock <= 0 || precioDe(activo, hayMenudeo(activo) ? 'menudeo' : 'mayorista') <= 0}
                onClick={() => onAdd(activo, hayMenudeo(activo) ? 'menudeo' : 'mayorista')}
              >
                <IcoBolsa /> {activo.stock <= 0 ? 'Agotado' : 'Agregar'}
              </button>
              <button type="button" className={`hh-b ghost hh-ico hh-like${liked(activo.codigo) ? ' on' : ''}`} aria-pressed={liked(activo.codigo)} aria-label="Me gusta" onClick={() => onLike(activo.codigo)}>
                <IcoCorazon on={liked(activo.codigo)} />
              </button>
            </div>
          </div>
          <button type="button" className="hw-nav" aria-label="Pieza siguiente" disabled={n < 2} onClick={() => go(1)}>›</button>
        </div>
      ) : (
        <p className="hh-vacio">No hay piezas en este tipo todavía.</p>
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

  /* Video del hero en cámara lenta */
  useEffect(() => {
    const seccion = document.getElementById('hans');
    if (!seccion) return;

    const frenar = (v: HTMLVideoElement) => {
      v.defaultPlaybackRate = VELOCIDAD_VIDEO;
      v.playbackRate = VELOCIDAD_VIDEO;
    };
    const alReproducir = (e: Event) => {
      if (e.target instanceof HTMLVideoElement) frenar(e.target);
    };

    seccion.querySelectorAll('video').forEach(frenar);
    seccion.addEventListener('playing', alReproducir, true);
    return () => seccion.removeEventListener('playing', alReproducir, true);
  }, []);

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
      <SeccionHero
        id="hans"
        logo={LOGO_HANS}
        alt="Joyería Hans"
        tag="Mayor y menudeo"
        titulo={<>Joyería<br />Hans</>}
        texto="Pulseras y joyas para llevar una pieza o surtir tu negocio. Compra al detal o al por mayor."
        video={VIDEO_HANS}
        wa={wa}
        msgWa="Hola, quiero información de Joyería Hans."
      >
        <style>{`
          /* ===== Anillo giratorio ===== */
          .hw { --S: min(88vw, 560px); display: flex; flex-direction: column; align-items: center; gap: 22px; }
          .hw-lead { margin: -6px auto 18px; max-width: 46ch; text-align: center; font-size: 14px; line-height: 1.6; color: #b9c4be; }
          .hw-stage { position: relative; width: var(--S); height: var(--S); touch-action: pan-y; user-select: none; -webkit-user-select: none; outline: none;
            --T: max(38px, min(calc(var(--S) * .2), calc(var(--S) * 2.05 / var(--n)))); }
          .hw-stage:focus-visible { outline: 2px solid var(--o3); outline-offset: 6px; border-radius: 50%; }
          .hw-halo { position: absolute; inset: 4%; border-radius: 50%; pointer-events: none;
            background: radial-gradient(circle, rgba(224,183,63,.0) 52%, rgba(224,183,63,.16) 66%, rgba(15,95,59,.28) 78%, transparent 80%); }
          .hw-ticks { position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
            background: repeating-conic-gradient(from 0deg, rgba(224,183,63,.55) 0 .45deg, transparent .45deg 3deg);
            -webkit-mask: radial-gradient(circle closest-side, transparent 93%, #000 93.5%, #000 98%, transparent 98.5%);
            mask: radial-gradient(circle closest-side, transparent 93%, #000 93.5%, #000 98%, transparent 98.5%); }
          .hw-orbit { position: absolute; left: 50%; top: 50%; width: calc(var(--S) * .76); height: calc(var(--S) * .76); margin: calc(var(--S) * -.38) 0 0 calc(var(--S) * -.38); border-radius: 50%; pointer-events: none;
            border: 1px solid rgba(224,183,63,.4); box-shadow: 0 0 0 1px rgba(3,12,8,.6), inset 0 0 40px rgba(0,0,0,.45); }
          .hw-ring { position: absolute; inset: 0; pointer-events: none; transition: transform 1.1s cubic-bezier(.3,.7,.2,1); }
          .hw-slot { position: absolute; left: 50%; top: 50%; width: var(--T); height: var(--T); margin: calc(var(--T) / -2) 0 0 calc(var(--T) / -2); }
          .hw-tile { pointer-events: auto; display: block; width: 100%; height: 100%; padding: 0; overflow: hidden; border-radius: 50%; cursor: pointer; color: #b08d3c; font: inherit; font-size: 10px;
            border: 2px solid rgba(224,183,63,.55); background: #07241a; box-shadow: 0 8px 18px rgba(0,0,0,.5);
            transition: transform 1.1s cubic-bezier(.3,.7,.2,1), border-color .3s, box-shadow .3s; }
          .hw-tile img { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
          .hw-tile.on { border-color: var(--o3); box-shadow: 0 0 0 3px rgba(224,183,63,.25), 0 0 28px rgba(224,183,63,.55), 0 12px 24px rgba(0,0,0,.55); }
          .hw-tile:focus-visible { outline: 2px solid var(--o3); outline-offset: 3px; }

          .hw-dial { position: absolute; left: 50%; top: 50%; width: calc(var(--S) * .5); height: calc(var(--S) * .5); margin: calc(var(--S) * -.25) 0 0 calc(var(--S) * -.25); border-radius: 50%; z-index: 5;
            border: 2px solid rgba(224,183,63,.85);
            background: radial-gradient(circle at 34% 28%, #17613f, #0a2b1d 58%, #030a07);
            box-shadow: 0 0 0 6px rgba(3,12,8,.55), 0 0 0 7px rgba(224,183,63,.35), 0 18px 40px rgba(0,0,0,.6), inset 0 0 30px rgba(0,0,0,.55); }
          .hw-dial-t { position: absolute; left: 50%; bottom: 13%; transform: translateX(-50%); font-size: clamp(8px, calc(var(--S) * .02), 11px); letter-spacing: .2em; text-transform: uppercase; color: rgba(224,183,63,.7); white-space: nowrap; }
          .hw-lab { position: absolute; left: 50%; top: 50%; z-index: 2; max-width: calc(var(--S) * .21); padding: 4px 9px; border-radius: 99px; cursor: pointer; font: inherit; font-size: clamp(9px, calc(var(--S) * .027), 13px); line-height: 1.2;
            color: #e8e1c8; background: rgba(3,12,8,.55); border: 1px solid rgba(224,183,63,.4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: background .3s, color .3s, border-color .3s; }
          .hw-lab:hover { border-color: var(--o3); }
          .hw-lab[aria-pressed="true"] { color: #1a1405; font-weight: 700; background: linear-gradient(135deg, var(--o3), var(--o2)); border-color: transparent; }
          .hw-lab:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }
          .hw-aguja { position: absolute; left: 50%; bottom: 50%; width: calc(var(--S) * .018); min-width: 4px; height: calc(var(--S) * .115); transform-origin: 50% 100%; z-index: 1; pointer-events: none;
            clip-path: polygon(50% 0, 100% 100%, 0 100%); background: linear-gradient(180deg, var(--o3), var(--o2) 60%, var(--o)); transition: transform .9s cubic-bezier(.3,.9,.3,1.15); filter: drop-shadow(0 2px 3px rgba(0,0,0,.6)); }
          .hw-hub { position: absolute; left: 50%; top: 50%; z-index: 3; width: calc(var(--S) * .04); height: calc(var(--S) * .04); min-width: 12px; min-height: 12px; transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none;
            background: radial-gradient(circle at 35% 30%, var(--o3), var(--o2) 60%, var(--o)); box-shadow: 0 0 0 3px rgba(3,12,8,.7); }

          /* Pieza al frente */
          .hw-foco { width: min(100%, 560px); display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 10px; align-items: center; }
          .hw-nav { width: 44px; height: 44px; padding: 0 0 3px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; font-size: 26px; line-height: 1; color: var(--o2); background: rgba(3,12,8,.6); border: 1px solid rgba(224,183,63,.5); }
          .hw-nav:hover:not(:disabled) { background: var(--o2); color: #1a1405; }
          .hw-nav:disabled { opacity: .3; cursor: not-allowed; }
          .hw-nav:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }
          .hw-info { text-align: center; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
          .hw-info small { font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: .06em; color: #93a09a; }
          .hw-info h4 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 26px; line-height: 1.15; color: #fff; overflow-wrap: anywhere; }
          .hw-precio { margin: 0; }
          .hw-precio b { display: block; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 700; font-size: 22px; color: var(--o3); font-variant-numeric: lining-nums tabular-nums; }
          .hw-precio em { display: block; font-style: normal; font-size: 12px; color: #9fb1a5; margin-top: 2px; }
          .hw-info .hh-btns { justify-content: center; margin-top: 4px; }
          .hw-info .hh-b { flex: 1 1 110px; }
          .hw-info .hh-ico { flex: 0 0 44px; padding: 0; }

          /* ===== Botones, galería, pastillas (compartidos) ===== */
          .hh-gal { position: relative; aspect-ratio: 1; background: #07241a; overflow: hidden; }
          .hh-gal img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: opacity 1.4s ease; user-select: none; }
          .hh-nofoto { position: absolute; inset: 0; display: grid; place-items: center; color: #b08d3c; font-size: 13px; }
          .hh-arr { position: absolute; top: 50%; transform: translateY(-50%); z-index: 2; width: 34px; height: 34px; padding: 0 0 3px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
            border: 1px solid rgba(255,255,255,.35); background: rgba(6,16,11,.6); color: #fff; font-size: 22px; line-height: 1; }
          .hh-arr:hover { background: var(--o2); color: #1a1405; border-color: var(--o2); }
          .hh-arr.prev { left: 8px; } .hh-arr.next { right: 8px; }
          .hh-dots { position: absolute; left: 50%; transform: translateX(-50%); bottom: 8px; z-index: 2; display: flex; gap: 5px; padding: 3px 7px; border-radius: 99px; background: rgba(6,16,11,.5); }
          .hh-dots button { width: 7px; height: 7px; padding: 0; border-radius: 50%; cursor: pointer; border: 1px solid rgba(255,255,255,.8); background: rgba(0,0,0,.35); }
          .hh-dots button[aria-pressed="true"] { background: var(--o2); border-color: var(--o2); }
          .hh-pill { font-size: 10.5px; padding: 3px 9px; border-radius: 99px; font-weight: 600; color: var(--o2); border: 1px solid rgba(224,183,63,.45); background: rgba(224,183,63,.12); white-space: nowrap; }
          .hh-pill.soft { color: #cfd6d2; border-color: rgba(255,255,255,.2); background: rgba(255,255,255,.05); font-weight: 500; }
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
          .hh-b.ghost { background: transparent; color: var(--o2) !important; border-color: rgba(224,183,63,.6); }
          .hh-b.big { min-height: 50px; flex: none; width: 100%; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; }
          .hh-like.on { background: rgba(224,133,107,.16); border-color: #e0856b; color: #ffb8a6 !important; }
          .hh-b:focus-visible, .hh-arr:focus-visible, .hh-x:focus-visible { outline: 2px solid var(--o3); outline-offset: 2px; }
          .hh-vacio { text-align: center; color: #8fa397; font-size: 14px; padding: 20px 0; }

          /* ===== Detalle (popup) ===== */
          .hh-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(3,12,8,.75); backdrop-filter: blur(4px); }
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
          .hc-fondo { position: fixed; inset: 0; z-index: 110; display: flex; justify-content: flex-end; background: rgba(3,12,8,.72); backdrop-filter: blur(4px); }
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

          /* Móvil: anillo a todo el ancho + popups tipo hoja inferior */
          @media (max-width: 760px) {
            .hw { --S: min(94vw, 460px); gap: 16px; }
            .hw-foco { grid-template-columns: 40px minmax(0, 1fr) 40px; gap: 6px; }
            .hw-nav { width: 40px; height: 40px; }
            .hw-info h4 { font-size: 22px; }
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
            .hh-hoja, .hc-hoja, .hc-fab, .hc-aviso { animation: none; }
            .hw-ring, .hw-tile, .hw-aguja { transition: none; }
          }
        `}</style>

        <div className="mw-tit"><small>Catálogo Hans</small><h3>Gira el anillo, elige tu pieza</h3><i /></div>

        {items.length === 0 ? (
          <p className="hh-vacio">Muy pronto: nuestro catálogo de Hans.</p>
        ) : (
          <>
            <p className="hw-lead">Escoge el tipo de pulsera en el dial y toca la pieza que te guste. Compra una sola o surte tu negocio al por mayor.</p>
            <Rueda
              lista={lista}
              cats={cats}
              cat={cat}
              setCat={setCat}
              pausar={!!ver || carrito}
              liked={gusta}
              onLike={alternarLike}
              onVer={setVer}
              onAdd={agregar}
            />
          </>
        )}
      </SeccionHero>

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