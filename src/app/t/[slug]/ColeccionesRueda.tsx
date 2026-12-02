'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { X, ArrowRight, Gem } from 'lucide-react';

export type CatRueda = {
  n: string; c: number; foto: string; slug: string;
  piezas: { foto: string; nombre: string }[];
};

/* ───────── Geometría (viewBox 0–100, centro en 50,50) ───────── */
const SPEED = 3;          // grados por segundo (120 s por vuelta). Más bajo = más lento
const D_IN = 17.5;        // distancia del centro al borde interior de cada baldosa
const D_OUT = 40;         // distancia del centro al borde exterior (ahí se centra la joya)
const rad = Math.PI / 180;
const pol = (r: number, a: number): [number, number] => [50 + r * Math.sin(a * rad), 50 - r * Math.cos(a * rad)];

/** Polígono con esquinas suavizadas */
function suave(p: [number, number][], r: number) {
  const n = p.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k = Math.min(r, la / 2, lc / 2);
    const p1 = [b[0] + ((a[0] - b[0]) / la) * k, b[1] + ((a[1] - b[1]) / la) * k];
    const p2 = [b[0] + ((c[0] - b[0]) / lc) * k, b[1] + ((c[1] - b[1]) / lc) * k];
    d += `${i ? 'L' : 'M'}${p1[0].toFixed(2)} ${p1[1].toFixed(2)}Q${b[0].toFixed(2)} ${b[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

/** Baldosa apuntando hacia arriba (se rota luego): borde interior y exterior rectos, lados siguiendo el radio */
function baldosa(h: number) {
  const ri = D_IN / Math.cos(h * rad), ro = D_OUT / Math.cos(h * rad);
  const pts: [number, number][] = [pol(ri, -h), pol(ro, -h), pol(ro, h), pol(ri, h)];
  const cx = pts.reduce((s, q) => s + q[0], 0) / 4, cy = pts.reduce((s, q) => s + q[1], 0) / 4;
  const dentro = pts.map(([x, y]) => [cx + (x - cx) * 0.9, cy + (y - cy) * 0.9] as [number, number]);
  return { ext: suave(pts, 2.2), int: suave(dentro, 1.8) };
}

/* El texto sigue la dirección del radio, y se voltea para que NUNCA quede de cabeza */
const volteado = (th: number) => ((th % 360) + 360) % 360 >= 180;
const tLab = (f: boolean) => `translate(-50%,-50%) rotate(${f ? 90 : -90}deg)`;
const tGem = (th: number) => `translate(-50%,-50%) rotate(${(-th).toFixed(2)}deg)`;

export default function ColeccionesRueda({ cats, logo }: { cats: CatRueda[]; logo: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const gems = useRef<(HTMLDivElement | null)[]>([]);
  const labs = useRef<(HTMLDivElement | null)[]>([]);
  const hover = useRef(false);
  const abierto = useRef(false);

  const n = cats.length;
  const step = 360 / n;
  const h = Math.min(step / 2 - 1.8, 34);                    // medio ancho angular de cada baldosa
  const g = Math.max(0.11, Math.min(0.15, 0.9 / n + 0.05));  // tamaño de la joya (fracción de la rueda)
  const forma = baldosa(h);

  /* Giro continuo suave. Las joyas se mantienen derechas y el texto siempre legible. */
  useEffect(() => {
    const r = root.current, rg = ring.current;
    if (!r || !rg) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let A = 0, last = performance.now(), raf = 0, vis = true;
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; });
    io.observe(r);
    const prev = Array.from({ length: n }, (_, i) => volteado(i * step));
    const tick = (t: number) => {
      const dt = Math.min(0.064, (t - last) / 1000);
      last = t;
      if (vis && !hover.current && !abierto.current) {
        A = (A + dt * SPEED) % 360;
        rg.style.transform = `rotate(${A.toFixed(2)}deg)`;
        for (let i = 0; i < n; i++) {
          const th = (i * step + A) % 360;
          const ge = gems.current[i];
          if (ge) ge.style.transform = tGem(th);
          const f = volteado(th);
          if (f !== prev[i]) { prev[i] = f; const la = labs.current[i]; if (la) la.style.transform = tLab(f); }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [n, step]);

  useEffect(() => {
    abierto.current = sel !== null;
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
      <style>{CSS}</style>
      <div
        ref={root}
        className="rw"
        style={{ '--g': g } as CSSProperties}
        onPointerEnter={() => { hover.current = true; }}
        onPointerLeave={() => { hover.current = false; }}
      >
        <div ref={ring} className="rw-ring">
          <svg className="rw-svg" viewBox="0 0 100 100" aria-hidden>
            {cats.map((k, i) => (
              <g key={k.n} transform={`rotate(${i * step} 50 50)`}>
                <path className="rw-pet" d={forma.ext} onClick={() => setSel(i)} />
                <path className="rw-in" d={forma.int} />
              </g>
            ))}
          </svg>

          {cats.map((k, i) => (
            <div key={`l-${k.n}`} className="rw-pos" style={{ '--a': `${i * step}deg`, '--r': 'calc(var(--s) * .252)' } as CSSProperties}>
              <div className="rw-up" ref={(el) => { labs.current[i] = el; }} style={{ transform: tLab(volteado(i * step)) }}>
                <span className="rw-lab">{k.n}</span>
              </div>
            </div>
          ))}

          {cats.map((k, i) => (
            <div key={`g-${k.n}`} className="rw-pos" style={{ '--a': `${i * step}deg`, '--r': 'calc(var(--s) * .40)' } as CSSProperties}>
              <div className="rw-up" ref={(el) => { gems.current[i] = el; }} style={{ transform: tGem(i * step) }}>
                <button type="button" className="rw-gem" onClick={() => setSel(i)} aria-label={`Abrir ${k.n}`}>
                  {k.foto
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={k.foto} alt="" loading="lazy" decoding="async" />
                    : <Gem size={24} />}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rw-core" aria-hidden>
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

/* Estilos de la rueda (autocontenidos: no dependen del CSS de page.tsx) */
const CSS = `
.rw{--s:min(92vw,640px);position:relative;width:var(--s);aspect-ratio:1;margin:0 auto}
.rw-ring{position:absolute;inset:0;will-change:transform}
.rw-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 8px 18px rgba(0,0,0,.35))}
.rw-pet{fill:rgba(255,255,255,.14);stroke:#e8c76b;stroke-width:.75;cursor:pointer;transition:fill .3s}
.rw-pet:hover{fill:rgba(240,214,128,.26)}
.rw-in{fill:none;stroke:rgba(240,214,128,.6);stroke-width:.22;pointer-events:none}
.rw-pos{position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(var(--a)) translateY(calc(var(--r) * -1))}
.rw-up{position:absolute;left:0;top:0;will-change:transform}
.rw-lab{display:block;width:calc(var(--s) * .15);text-align:center;color:#fbf6e6;
  font:500 clamp(8px,calc(var(--s) * .025),14px)/1.35 var(--sans),system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;
  text-shadow:0 1px 8px rgba(0,0,0,.75);pointer-events:none}
.rw-gem{display:block;width:calc(var(--s) * var(--g));aspect-ratio:1;padding:0;overflow:hidden;border-radius:50%;cursor:pointer;background:#0d3a2b;color:#f0d680;
  border:1.5px solid #f0d680;box-shadow:0 0 0 3px rgba(240,214,128,.18),0 8px 20px rgba(0,0,0,.45),0 0 22px rgba(240,214,128,.3);transition:box-shadow .3s,filter .3s}
.rw-gem img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .6s}
.rw-gem:hover{box-shadow:0 0 0 4px rgba(240,214,128,.45),0 10px 24px rgba(0,0,0,.5),0 0 34px rgba(240,214,128,.6);filter:brightness(1.08)}
.rw-gem:hover img{transform:scale(1.12)}
.rw-gem svg{margin:auto}
.rw-gem:focus-visible{outline:2px solid #e0b73f;outline-offset:3px}
.rw-core{position:absolute;z-index:2;left:50%;top:50%;width:calc(var(--s) * .25);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;pointer-events:none;
  background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.3),rgba(255,255,255,.06) 65%);border:1.5px solid #f0d680;
  box-shadow:0 0 0 5px rgba(240,214,128,.12),0 12px 30px rgba(0,0,0,.4),0 0 50px rgba(240,214,128,.35)}
.rw-core img{width:80%;height:80%;object-fit:cover;border-radius:50%}
`;