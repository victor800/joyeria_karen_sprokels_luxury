// 📁 RUTA: src/app/dashboard/reportes/Graficos.tsx   (ARCHIVO NUEVO)
'use client';

import { useId, useRef, useState } from 'react';
import { fmtN, type Calificacion } from '@/lib/analitica-tipos';

export const PALETA = ['#0f5f3b', '#e0b43a', '#2d7a5a', '#b08d3c', '#6d7a72', '#8a6414', '#5aa383', '#c9a24a'];
export const COLOR_CAL: Record<Calificacion, string> = { bueno: '#1d8f55', mejorable: '#d9a21b', malo: '#c2403a' };

/* ───────── Línea / área con detalle al pasar el cursor ───────── */

export type SerieLinea = { nombre: string; color: string; datos: number[] };

function maxBonito(m: number): number {
  const crudo = Math.max(4, m) / 4;
  const p = Math.pow(10, Math.floor(Math.log10(crudo)));
  const f = crudo / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p * 4;
}

export function AreaLinea({ etiquetas, series, alto = 260, fmt = fmtN }: {
  etiquetas: string[]; series: SerieLinea[]; alto?: number; fmt?: (n: number) => string;
}) {
  const [i, setI] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, '');
  const W = 800, H = alto, pl = 46, pr = 12, pt = 12, pb = 26;
  const n = etiquetas.length;
  const max = maxBonito(Math.max(0, ...series.flatMap((s) => s.datos)));
  const x = (k: number) => pl + (n <= 1 ? (W - pl - pr) / 2 : (k * (W - pl - pr)) / (n - 1));
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / max);
  const paso = Math.max(1, Math.ceil(n / 8));

  const mover = (e: React.MouseEvent | React.TouchEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || n < 1) return;
    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const px = ((cx - r.left) / r.width) * W;
    const k = n <= 1 ? 0 : Math.round(((px - pl) / (W - pl - pr)) * (n - 1));
    setI(Math.max(0, Math.min(n - 1, k)));
  };

  return (
    <div className="an-lin" ref={ref} onMouseMove={mover} onTouchMove={mover} onMouseLeave={() => setI(null)} onTouchEnd={() => setI(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfico de líneas">
        <defs>
          {series.map((s, k) => (
            <linearGradient key={k} id={`${uid}g${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity=".28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0, 1, 2, 3, 4].map((t) => {
          const v = (max / 4) * t;
          return (
            <g key={t}>
              <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="#eadfb9" strokeDasharray={t ? '3 4' : undefined} />
              <text x={pl - 8} y={y(v) + 4} textAnchor="end" className="an-ejet">{fmt(v)}</text>
            </g>
          );
        })}
        {etiquetas.map((l, k) => k % paso === 0 ? (
          <text key={k} x={x(k)} y={H - 6} textAnchor="middle" className="an-ejet">{l}</text>
        ) : null)}
        {series.map((s, k) => {
          const pts = s.datos.map((v, j) => `${x(j)},${y(v)}`);
          const linea = `M${pts.join(' L')}`;
          const area = `${linea} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`;
          return (
            <g key={s.nombre}>
              {k === 0 && <path d={area} fill={`url(#${uid}g${k})`} />}
              <path d={linea} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {i !== null && (
          <g>
            <line x1={x(i)} x2={x(i)} y1={pt} y2={H - pb} stroke="#0f3326" strokeOpacity=".3" />
            {series.map((s) => <circle key={s.nombre} cx={x(i)} cy={y(s.datos[i] ?? 0)} r="4.5" fill="#fff" stroke={s.color} strokeWidth="2.4" />)}
          </g>
        )}
      </svg>
      {i !== null && (
        <div className="an-tip" style={{ left: `clamp(84px, ${(x(i) / W) * 100}%, calc(100% - 84px))` }}>
          <b>{etiquetas[i]}</b>
          {series.map((s) => (
            <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}<em>{fmt(s.datos[i] ?? 0)}</em></span>
          ))}
        </div>
      )}
      {series.length > 1 && (
        <div className="an-leyenda">
          {series.map((s) => <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}</span>)}
        </div>
      )}
    </div>
  );
}

/* ───────── Barras horizontales ───────── */

export function Barras({ items, fmt = fmtN, color = 'var(--an-verde)', extra, vacio = 'Sin datos todavía.' }: {
  items: { k: string; n: number }[]; fmt?: (n: number) => string; color?: string;
  extra?: (it: { k: string; n: number }) => string | null; vacio?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.n));
  if (!items.length) return <p className="an-vacio">{vacio}</p>;
  return (
    <div className="an-hb">
      {items.map((it) => (
        <div key={it.k}>
          <div className="an-hb-t"><span>{it.k}</span><b>{fmt(it.n)}{extra && extra(it) ? <em>{extra(it)}</em> : null}</b></div>
          <div className="an-hb-r"><div style={{ width: `${(it.n / max) * 100}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  );
}

/* ───────── Columnas verticales ───────── */

export function Columnas({ items, fmt = fmtN, alto = 210 }: { items: { k: string; n: number }[]; fmt?: (n: number) => string; alto?: number }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <div className="an-cols" style={{ height: alto }}>
      {items.map((it) => (
        <div key={it.k} className="an-col" title={`${it.k}: ${fmt(it.n)}`}>
          <span className="an-col-v">{it.n > 0 ? fmt(it.n) : ''}</span>
          <div className="an-col-b" style={{ height: `${Math.max(2, (it.n / max) * 100)}%` }} />
          <span className="an-col-l">{it.k}</span>
        </div>
      ))}
    </div>
  );
}

/* ───────── Dona ───────── */

export function Dona({ items, centro, fmt = fmtN }: { items: { k: string; n: number }[]; centro?: string; fmt?: (n: number) => string }) {
  const total = items.reduce((s, i) => s + i.n, 0);
  if (!total) return <p className="an-vacio">Sin datos todavía.</p>;
  let acum = 0;
  return (
    <div className="an-dona">
      <svg viewBox="0 0 42 42" role="img" aria-label="Gráfico circular">
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#f1ead2" strokeWidth="5.5" />
        {items.map((it, k) => {
          const p = (it.n / total) * 100;
          const c = (
            <circle key={it.k} cx="21" cy="21" r="15.9155" fill="none" stroke={PALETA[k % PALETA.length]} strokeWidth="5.5"
              strokeDasharray={`${Math.max(0, p - 0.6)} ${100 - Math.max(0, p - 0.6)}`} strokeDashoffset={-acum} transform="rotate(-90 21 21)" />
          );
          acum += p;
          return c;
        })}
        <text x="21" y="22.5" textAnchor="middle" className="an-dona-n">{centro ?? fmtN(total)}</text>
      </svg>
      <ul>
        {items.map((it, k) => (
          <li key={it.k}><i style={{ background: PALETA[k % PALETA.length] }} /><span>{it.k}</span><b>{Math.round((it.n / total) * 100)}%</b><em>{fmt(it.n)}</em></li>
        ))}
      </ul>
    </div>
  );
}

/* ───────── Mapa de calor: día de la semana × hora ───────── */

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export function MapaCalor({ horas }: { horas: number[][] }) {
  const max = Math.max(1, ...horas.flat());
  const orden = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="an-mc">
      <div className="an-mc-h"><span />{Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 3 === 0 ? h : ''}</span>)}</div>
      {orden.map((d) => (
        <div className="an-mc-f" key={d}>
          <span className="an-mc-d">{DIAS[d]}</span>
          {horas[d].map((v, h) => (
            <i key={h} title={`${DIAS[d]} ${h}:00 · ${v} ${v === 1 ? 'visita' : 'visitas'}`}
              style={{ background: v ? `rgba(15,95,59,${0.12 + (v / max) * 0.88})` : '#f3efdf' }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ───────── Embudo de conversión ───────── */

export function Embudo({ pasos }: { pasos: { k: string; n: number }[] }) {
  const base = Math.max(1, pasos[0]?.n ?? 1);
  return (
    <div className="an-emb">
      {pasos.map((p, k) => {
        const prev = k ? pasos[k - 1].n : 0;
        const caida = k && prev > 0 ? Math.max(0, Math.round((1 - p.n / prev) * 100)) : 0;
        return (
          <div key={p.k} className="an-emb-p">
            <div className="an-emb-t"><span>{p.k}</span><b>{fmtN(p.n)}</b></div>
            <div className="an-emb-r"><div style={{ width: `${Math.max(1.5, Math.min(100, (p.n / base) * 100))}%`, opacity: 1 - k * 0.12 }} /></div>
            <small>
              {k === 0 ? 'Punto de partida' : `${((p.n / base) * 100).toFixed(1)}% de las visitas`}
              {k > 0 && caida > 0 ? ` · ${caida}% se fue en este paso` : ''}
            </small>
          </div>
        );
      })}
    </div>
  );
}

/* ───────── Medidor semicircular (puntaje) ───────── */

export function Gauge({ valor, etiqueta }: { valor: number | null; etiqueta: string }) {
  const L = Math.PI * 80;
  const v = valor ?? 0;
  const color = v >= 80 ? COLOR_CAL.bueno : v >= 50 ? COLOR_CAL.mejorable : COLOR_CAL.malo;
  return (
    <div className="an-gauge">
      <svg viewBox="0 0 180 104" role="img" aria-label={`Puntaje ${valor ?? 'sin datos'}`}>
        <path d="M10 94 A80 80 0 0 1 170 94" fill="none" stroke="#efe6c8" strokeWidth="14" strokeLinecap="round" />
        {valor !== null && (
          <path d="M10 94 A80 80 0 0 1 170 94" fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${(v / 100) * L} ${L}`} />
        )}
        <text x="90" y="82" textAnchor="middle" className="an-gauge-n" fill={valor === null ? '#8b948e' : color}>{valor ?? '—'}</text>
      </svg>
      <span>{etiqueta}</span>
    </div>
  );
}

/* ───────── Medidor de una métrica de velocidad ───────── */

export function Medidor({ valor, bueno, malo, color }: { valor: number; bueno: number; malo: number; color: string }) {
  const tope = malo * 1.6;
  const pos = Math.min(100, (valor / tope) * 100);
  return (
    <div className="an-med" aria-hidden>
      <div style={{ width: `${(bueno / tope) * 100}%`, background: COLOR_CAL.bueno }} />
      <div style={{ width: `${((malo - bueno) / tope) * 100}%`, background: COLOR_CAL.mejorable }} />
      <div style={{ flex: 1, background: COLOR_CAL.malo }} />
      <i style={{ left: `${pos}%`, borderColor: color }} />
    </div>
  );
}

/* ───────── Barra de reparto bueno / mejorable / malo ───────── */

export function Reparto({ bueno, mejorable, malo }: { bueno: number; mejorable: number; malo: number }) {
  return (
    <div className="an-rep" title={`Buena ${bueno.toFixed(0)}% · Mejorable ${mejorable.toFixed(0)}% · Mala ${malo.toFixed(0)}%`}>
      <div style={{ width: `${bueno}%`, background: COLOR_CAL.bueno }} />
      <div style={{ width: `${mejorable}%`, background: COLOR_CAL.mejorable }} />
      <div style={{ width: `${malo}%`, background: COLOR_CAL.malo }} />
    </div>
  );
}

/* ───────── Mini gráfica de tendencia ───────── */

export function Sparkline({ datos, color = '#0f5f3b' }: { datos: number[]; color?: string }) {
  if (datos.length < 2) return null;
  const max = Math.max(1, ...datos);
  const W = 100, H = 28;
  const pts = datos.map((v, k) => `${(k / (datos.length - 1)) * W},${H - 2 - (v / max) * (H - 5)}`).join(' ');
  return (
    <svg className="an-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}