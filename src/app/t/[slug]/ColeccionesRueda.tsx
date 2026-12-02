'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { X, ArrowRight, Gem } from 'lucide-react';

export type CatRueda = {
  n: string; c: number; foto: string; slug: string;
  piezas: { foto: string; nombre: string }[];
};

/* punto polar sobre un viewBox 100x100 (0° = arriba, sentido horario) */
const pt = (r: number, a: number) => {
  const t = ((a - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(t)).toFixed(2)} ${(50 + r * Math.sin(t)).toFixed(2)}`;
};
const petalo = (r1: number, r2: number, a0: number, a1: number) => {
  const L = a1 - a0 > 180 ? 1 : 0;
  return `M${pt(r1, a0)}L${pt(r2, a0)}A${r2} ${r2} 0 ${L} 1 ${pt(r2, a1)}L${pt(r1, a1)}A${r1} ${r1} 0 ${L} 0 ${pt(r1, a0)}Z`;
};

export default function ColeccionesRueda({ cats, logo }: { cats: CatRueda[]; logo: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const n = cats.length;
  const step = 360 / n;
  const gap = Math.min(3.2, step * 0.1);
  const g = Math.max(0.09, Math.min(0.18, 1.7 / n)); // tamaño de la joya según cuántas colecciones haya

  useEffect(() => {
    if (sel === null) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setSel(null);
    addEventListener('keydown', k);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [sel]);

  const c = sel !== null ? cats[sel] : null;

  return (
    <>
      <div className="cr" style={{ '--g': g } as CSSProperties}>
        <div className="cr-rot">
          <svg className="cr-svg" viewBox="0 0 100 100" aria-hidden>
            <defs>
              <linearGradient id="cr-oro" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#b08d3c" /><stop offset=".5" stopColor="#f0d680" /><stop offset="1" stopColor="#b08d3c" />
              </linearGradient>
              <linearGradient id="cr-vid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity=".17" /><stop offset="1" stopColor="#fff" stopOpacity=".04" />
              </linearGradient>
            </defs>
            {cats.map((k, i) => {
              const a0 = i * step - step / 2 + gap / 2, a1 = i * step + step / 2 - gap / 2;
              return (
                <g key={k.n}>
                  <path className="cr-pet" d={petalo(15, 37, a0, a1)} onClick={() => setSel(i)} />
                  <path className="cr-pet2" d={petalo(17.2, 34.8, a0 + 1.6, a1 - 1.6)} />
                </g>
              );
            })}
          </svg>

          {cats.map((k, i) => (
            <div key={`l-${k.n}`} className="cr-pos" style={{ '--a': `${i * step}deg`, '--r': 'calc(var(--s) * .26)' } as CSSProperties}>
              <div className="cr-up">
                <button type="button" className="cr-lab cr-cnt" onClick={() => setSel(i)} aria-label={`${k.n}, ${k.c} piezas`}>
                  <span>{k.n}</span><small>{k.c} {k.c === 1 ? 'pieza' : 'piezas'}</small>
                </button>
              </div>
            </div>
          ))}

          {cats.map((k, i) => (
            <div key={`g-${k.n}`} className="cr-pos" style={{ '--a': `${i * step}deg`, '--r': 'calc(var(--s) * .41)' } as CSSProperties}>
              <div className="cr-up">
                <button type="button" className="cr-gem cr-cnt" onClick={() => setSel(i)} aria-label={`Abrir ${k.n}`}>
                  {k.foto
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={k.foto} alt="" loading="lazy" decoding="async" />
                    : <Gem size={26} />}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="cr-core" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="" />
        </div>
      </div>

      {c && (
        <div className="cp" role="dialog" aria-modal="true" aria-label={c.n} onClick={() => setSel(null)}>
          <div className="cp-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="cp-x" onClick={() => setSel(null)} aria-label="Cerrar"><X size={18} /></button>
            <div className="cp-portada">
              {c.foto
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={c.foto} alt={c.n} decoding="async" />
                : <Gem size={56} />}
            </div>
            <div className="cp-info">
              <small>{c.c} {c.c === 1 ? 'pieza' : 'piezas'} · oro certificado</small>
              <h4>{c.n}</h4>
              {c.piezas.length > 0 && (
                <div className="cp-grid">
                  {c.piezas.map((p, j) => (
                    <figure key={j}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.foto} alt={p.nombre} loading="lazy" decoding="async" />
                      {p.nombre && <figcaption>{p.nombre}</figcaption>}
                    </figure>
                  ))}
                </div>
              )}
              <a className="cp-ver" href={`#cat-${c.slug}`} onClick={() => setSel(null)}>
                Ver colección <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}