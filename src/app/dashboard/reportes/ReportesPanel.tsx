'use client';

import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import './reportes.css';
import CatalogoEnVivo from './CatalogoEnVivo';
import { AreaLinea, Barras, COLOR_CAL, Columnas, Dona, Embudo, Gauge, MapaCalor, Medidor, Reparto, Sparkline } from './Graficos';
import {
  ORDEN_VITALES, RANGOS, VITALES, calificar, fmtCop, fmtCorto, fmtN, fmtSeg, fmtVital,
  type Analitica, type Calificacion, type Evento, type Rango, type VentasDatos,
} from '@/lib/analitica-tipos';

type Tab = 'resumen' | 'audiencia' | 'catalogo' | 'conversion' | 'rendimiento' | 'ventas' | 'vivo';
const TABS: { id: Tab; t: string }[] = [
  { id: 'resumen', t: 'Resumen' },
  { id: 'audiencia', t: 'Audiencia' },
  { id: 'catalogo', t: 'Joyas y catálogo' },
  { id: 'conversion', t: 'Conversión' },
  { id: 'rendimiento', t: 'Velocidad' },
  { id: 'ventas', t: 'Ventas' },
  { id: 'vivo', t: 'En vivo' },
];

type Props = {
  a: Analitica;
  nombres: Record<string, string>;
  ventas: VentasDatos | null;
  almacen: { tipo: 'redis' | 'archivo'; persistente: boolean };
  demo: boolean;
};

const SECC: Record<string, string> = {
  promociones: 'Promociones', categorias: 'Colecciones', catalogo: 'Catálogo', hans: 'Joyería Hans',
  'tallas-bloque': 'Guía de tallas', atelier: 'Fabricación a medida', taller: 'Reparación', contacto: 'Pie de página',
};
const DONDE: Record<string, string> = {
  flotante: 'Botón flotante', catalogo: 'Catálogo', contacto: 'Pie de página', atelier: 'Fabricación', taller: 'Reparación',
  inicio: 'Inicio', hans: 'Joyería Hans', promociones: 'Promociones', 'tallas-bloque': 'Guía de tallas', otro: 'Otro',
};
const DISP: Record<string, string> = { movil: 'Celular', tablet: 'Tablet', escritorio: 'Computador' };
const NET: Record<string, string> = { '4g': 'Buena (4G / Wi-Fi)', '3g': 'Media (3G)', '2g': 'Lenta (2G)', 'slow-2g': 'Muy lenta' };
const CAL: Record<Calificacion, string> = { bueno: 'Buena', mejorable: 'Mejorable', malo: 'Lenta' };
const TIPO_COT: Record<string, string> = { personalizado: 'Joya a medida', reparacion: 'Reparación', general: 'General' };
const ESTADO: Record<string, string> = { nuevo: 'Nuevo', recibido: 'Recibido', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' };

/* Íconos (trazos simples) */
const D_CHEV = 'M6 9l6 6 6-6';
const D_VENTAS = 'M12 2v20M17 6.5C17 4.6 14.8 3.5 12 3.5S7 4.6 7 6.5 9.2 9.5 12 10s5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3';
const D_PEDIDOS = 'M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0';
const D_TICKET = 'M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1zM13 5v14';
const D_HOY = 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z';
const D_MOVIL = 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2';
const D_TABLET = 'M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2';
const D_PC = 'M3 4h18v12H3zM8 20h8M12 16v4';
const ICO_DISP: Record<string, string> = { movil: D_MOVIL, tablet: D_TABLET, escritorio: D_PC };

const Icono = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

const nombrePais = (c: string) => {
  try { return new Intl.DisplayNames(['es'], { type: 'region' }).of(c) ?? c; } catch { return c; }
};
const etiquetar = (xs: { k: string; n: number }[], mapa: Record<string, string>) => xs.map((x) => ({ k: mapa[x.k] ?? x.k, n: x.n }));

/* ───────── Piezas reutilizables ───────── */

function Delta({ a, b, invertir }: { a: number; b: number; invertir?: boolean }) {
  if (!b) return a ? <span className="an-dl igual">nuevo</span> : null;
  const p = ((a - b) / b) * 100;
  if (Math.abs(p) < 0.5) return <span className="an-dl igual">igual</span>;
  const sube = p > 0;
  const bueno = invertir ? !sube : sube;
  return <span className={`an-dl ${bueno ? 'sube' : 'baja'}`}>{sube ? '▲' : '▼'} {Math.abs(p).toFixed(0)}%</span>;
}

function Kpi({ t, v, sub, delta, spark }: { t: string; v: string; sub?: string; delta?: ReactNode; spark?: number[] }) {
  return (
    <div className="an-kpi">
      <small>{t}</small>
      <b>{v}</b>
      <div className="an-kpi-f">{delta}{sub && <em>{sub}</em>}</div>
      {spark && <Sparkline datos={spark} />}
    </div>
  );
}

function Panel({ t, sub, ancho, children }: { t: string; sub?: string; ancho?: boolean; children: ReactNode }) {
  return (
    <section className={`an-panel ${ancho ? 'ancho' : ''}`}>
      <header><h3>{t}</h3>{sub && <p>{sub}</p>}</header>
      {children}
    </section>
  );
}

/** Panel que se abre y se cierra tocando el encabezado */
function Colapsable({
  t, sub, resumen, abierto = true, ancho, children,
}: { t: string; sub?: string; resumen?: string; abierto?: boolean; ancho?: boolean; children: ReactNode }) {
  const [on, setOn] = useState(abierto);
  return (
    <section className={`an-panel an-cp ${ancho ? 'ancho' : ''} ${on ? 'abierto' : ''}`}>
      <button type="button" className="an-cp-cab" onClick={() => setOn((o) => !o)} aria-expanded={on}>
        <span className="an-cp-txt">
          <span className="an-cp-t">{t}</span>
          {sub && <span className="an-cp-s">{sub}</span>}
        </span>
        {resumen && <span className="an-cp-res">{resumen}</span>}
        <span className={`an-cp-chev ${on ? 'on' : ''}`}><Icono d={D_CHEV} /></span>
      </button>
      {on && <div className="an-cp-cuerpo">{children}</div>}
    </section>
  );
}

const Vacio = ({ children }: { children: ReactNode }) => <p className="an-vacio">{children}</p>;

/* ───────── Paginación ───────── */

type Pagina<T> = {
  actual: number; total: number; inicio: number; cantidad: number; por: number;
  visibles: T[]; ir: (n: number) => void;
};

function usePagina<T>(items: T[], por: number): Pagina<T> {
  const [pag, setPag] = useState(1);
  const total = Math.max(1, Math.ceil(items.length / por));
  const actual = Math.min(pag, total);
  const inicio = (actual - 1) * por;
  return { actual, total, inicio, cantidad: items.length, por, visibles: items.slice(inicio, inicio + por), ir: setPag };
}

function Paginador<T>({ pg }: { pg: Pagina<T> }) {
  const { actual, total, inicio, cantidad, por, ir } = pg;
  if (cantidad <= por) return null;
  const fin = Math.min(cantidad, inicio + por);
  // ventana de números: 1 … 4 [5] 6 … 20
  const nums: (number | '…')[] = [];
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - actual) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className="an-pag" aria-label="Paginación">
      <span className="an-pag-txt">{inicio + 1}–{fin} de {fmtN(cantidad)}</span>
      <div className="an-pag-btns">
        <button type="button" disabled={actual <= 1} onClick={() => ir(actual - 1)} aria-label="Página anterior">‹</button>
        {nums.map((n, i) =>
          n === '…'
            ? <span key={`e${i}`} className="an-pag-pts">…</span>
            : <button key={n} type="button" className={n === actual ? 'on' : ''} aria-current={n === actual ? 'page' : undefined} onClick={() => ir(n)}>{n}</button>,
        )}
        <button type="button" disabled={actual >= total} onClick={() => ir(actual + 1)} aria-label="Página siguiente">›</button>
      </div>
    </nav>
  );
}

/* ───────── Pestaña: Resumen ───────── */

function Resumen({ a, ventas }: { a: Analitica; ventas: VentasDatos | null }) {
  const t = a.t, p = a.prev;
  const conv = new Map(a.fuentes.map((f) => [f.k, f.conv]));
  const dias = a.rango === 'hoy' ? 'por hora' : 'por día';
  return (
    <>
      <div className="an-kpis">
        <Kpi t="Visitantes" v={fmtN(t.visitantes)} sub="personas distintas" delta={<Delta a={t.visitantes} b={p.visitantes} />} spark={a.serie.visitantes} />
        <Kpi t="Visitas" v={fmtN(t.sesiones)} sub="veces que entraron" delta={<Delta a={t.sesiones} b={p.sesiones} />} spark={a.serie.sesiones} />
        <Kpi t="Páginas vistas" v={fmtN(t.vistas)} delta={<Delta a={t.vistas} b={p.vistas} />} spark={a.serie.vistas} />
        <Kpi t="Clics a WhatsApp" v={fmtN(t.wa)} delta={<Delta a={t.wa} b={p.wa} />} spark={a.serie.wa} />
        <Kpi t="Conversión" v={`${t.conversion.toFixed(1)}%`} sub="pidieron o escribieron" delta={<Delta a={t.conversion} b={p.conversion} />} />
        <Kpi t="Tiempo en la tienda" v={fmtSeg(t.duracion)} sub={`${t.rebote.toFixed(0)}% se fue enseguida`} delta={<Delta a={t.duracion} b={p.duracion} />} />
      </div>
      <div className="an-grid">
        <Panel t="Visitas a la tienda" sub={`Visitantes y visitas ${dias}`} ancho>
          <AreaLinea etiquetas={a.etq} series={[
            { nombre: 'Visitas', color: '#e0b43a', datos: a.serie.sesiones },
            { nombre: 'Visitantes', color: '#0f5f3b', datos: a.serie.visitantes },
          ]} />
        </Panel>
        <Panel t="De dónde llegan" sub="Y qué porcentaje termina escribiéndote">
          <Barras items={a.fuentes} extra={(it) => `${(conv.get(it.k) ?? 0).toFixed(0)}% contacto`} />
        </Panel>
        <Panel t="Con qué entran">
          <Dona items={etiquetar(a.dispositivos, DISP)} />
        </Panel>
        <Panel t="Joyas más vistas">
          {a.prendas.length
            ? <Barras items={a.prendas.slice(0, 6).map((x) => ({ k: x.nombre, n: x.vistas }))} color="var(--an-oro-osc)" />
            : <Vacio>Aún no se registran vistas de joyas. En la pestaña “Joyas y catálogo” está cómo activarlo.</Vacio>}
        </Panel>
        <Panel t="Velocidad de la tienda" sub="Medida en los celulares y computadores de tus clientes">
          <div className="an-vel-mini">
            <Gauge valor={a.vitales.score} etiqueta={a.vitales.score === null ? 'Sin mediciones' : a.vitales.score >= 80 ? 'Rápida' : a.vitales.score >= 50 ? 'Se puede mejorar' : 'Lenta'} />
            <ul>
              {(['lcp', 'inp', 'cls'] as const).map((m) => {
                const r = a.vitales.metricas[m];
                const c = r.n ? calificar(m, r.p75) : null;
                return <li key={m}><span>{VITALES[m].titulo}</span><b style={{ color: c ? COLOR_CAL[c] : undefined }}>{r.n ? fmtVital(m, r.p75) : '—'}</b></li>;
              })}
            </ul>
          </div>
        </Panel>
        {ventas && (
          <Panel t="Ventas de los últimos días" sub={`Total mes: ${fmtCop(ventas.kpis.ventasMes)}`}>
            <Columnas items={ventas.semana.map((s) => ({ k: s.f, n: s.total }))} fmt={fmtCorto} />
          </Panel>
        )}
      </div>
    </>
  );
}

/* ───────── Pestaña: Audiencia ───────── */

function Audiencia({ a }: { a: Analitica }) {
  const t = a.t;
  return (
    <>
      <div className="an-kpis">
        <Kpi t="Visitantes nuevos" v={fmtN(t.nuevos)} sub="primera vez en la tienda" />
        <Kpi t="Visitantes que vuelven" v={fmtN(t.recurrentes)} sub="ya la conocían" />
        <Kpi t="Se fueron enseguida" v={`${t.rebote.toFixed(0)}%`} sub="menos de 15 s sin tocar nada" delta={<Delta a={t.rebote} b={a.prev.rebote} invertir />} />
        <Kpi t="Páginas por visita" v={t.ppses.toFixed(1)} />
      </div>
      <div className="an-grid">
        <Panel t="Cuándo te visitan" sub="Hora de Colombia · más oscuro = más visitas" ancho><MapaCalor horas={a.horas} /></Panel>
        <Panel t="Nuevos y recurrentes"><Dona items={[{ k: 'Nuevos', n: t.nuevos }, { k: 'Recurrentes', n: t.recurrentes }]} /></Panel>
        <Panel t="Ciudades"><Barras items={a.ciudades} vacio="Las ciudades aparecen cuando la tienda está publicada en Vercel." /></Panel>
        <Panel t="Países"><Barras items={a.paises.map((x) => ({ k: nombrePais(x.k), n: x.n }))} vacio="Sin datos de ubicación todavía." /></Panel>
        <Panel t="Navegador"><Dona items={a.navegadores} /></Panel>
        <Panel t="Sistema"><Dona items={a.sistemas} /></Panel>
        <Panel t="Qué tanto bajan" sub="Visitas que llegaron a cada punto de la página">
          <Barras items={a.scroll.map((s) => ({ k: `${s.m}% de la página`, n: s.n }))} color="var(--an-oro-osc)" />
        </Panel>
        <Panel t="Secciones que se ven" sub="Visitas que llegaron hasta cada sección">
          <Barras items={a.secciones.map((s) => ({ k: SECC[s.k] ?? s.k, n: s.n })).sort((x, y) => y.n - x.n)} />
        </Panel>
      </div>
    </>
  );
}

/* ───────── Pestaña: Joyas y catálogo ───────── */

function Catalogo({ a, nombres }: { a: Analitica; nombres: Record<string, string> }) {
  const [orden, setOrden] = useState<'vistas' | 'likes' | 'carrito'>('vistas');
  // Me gusta acumulados desde siempre (los mismos que muestra la tienda)
  const [historico, setHistorico] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    fetch('/api/likes', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { likes?: Record<string, number> } | null) => { if (d?.likes) setHistorico(d.likes); })
      .catch(() => {});
  }, []);
  const nombreDe = (id: string) => nombres[id] || a.prendas.find((x) => x.id === id)?.nombre || `Pieza ${id}`;
  const topHistorico = useMemo(
    () => Object.entries(historico ?? {}).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]).slice(0, 10),
    [historico],
  );
  const totalHistorico = topHistorico.length ? Object.values(historico ?? {}).reduce((s, n) => s + n, 0) : 0;
  const t = a.t;

  // Ranking completo, paginado de 10 en 10
  const ordenadas = useMemo(() => [...a.prendas].sort((x, y) => y[orden] - x[orden]), [a.prendas, orden]);
  const pg = usePagina(ordenadas, 10);
  const lista = pg.visibles;
  const maxV = Math.max(1, ordenadas[0]?.[orden] ?? 0);

  return (
    <>
      <div className="an-kpis">
        <Kpi t="Vistas de joyas" v={fmtN(t.verPrenda)} sub="veces que abrieron una pieza" delta={<Delta a={t.verPrenda} b={a.prev.verPrenda} />} />
        <Kpi t="Me gusta" v={fmtN(t.likes)} delta={<Delta a={t.likes} b={a.prev.likes} />} />
        <Kpi t="Agregadas al carrito" v={fmtN(t.carrito)} delta={<Delta a={t.carrito} b={a.prev.carrito} />} />
        <Kpi t="Interés en comprar" v={`${t.verPrenda ? ((t.carrito / t.verPrenda) * 100).toFixed(1) : '0.0'}%`} sub="de las vistas llegan al carrito" />
      </div>
      <div className="an-grid">
        <Panel t="Ranking de joyas" sub="Las piezas que más mueven a tus clientes" ancho>
          {lista.length ? (
            <>
              <div className="an-sub">
                {([['vistas', 'Más vistas'], ['likes', 'Más me gusta'], ['carrito', 'Más al carrito']] as const).map(([id, tx]) => (
                  <button key={id} className={orden === id ? 'on' : ''} onClick={() => { setOrden(id); pg.ir(1); }}>{tx}</button>
                ))}
              </div>
              <div className="an-scroll">
                <table className="an-tabla">
                  <thead><tr><th>Joya</th><th>Categoría</th><th className="n">Vistas</th><th className="n">Me gusta</th><th className="n">Al carrito</th><th className="n">Interés</th></tr></thead>
                  <tbody>
                    {lista.map((x, i) => (
                      <tr key={x.id}>
                        <td>
                          <span className="an-pos">{pg.inicio + i + 1}</span><b>{x.nombre}</b>
                          <div className="an-bar-mini"><div style={{ width: `${(x[orden] / maxV) * 100}%` }} /></div>
                        </td>
                        <td>{x.cat || '—'}</td>
                        <td className="n">{fmtN(x.vistas)}</td>
                        <td className="n">{fmtN(x.likes)}</td>
                        <td className="n">{fmtN(x.carrito)}</td>
                        <td className="n">{x.vistas ? `${((x.carrito / x.vistas) * 100).toFixed(0)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginador pg={pg} />
            </>
          ) : (
            <Vacio>Todavía nadie abrió una joya en este período. Apenas un cliente toque una pieza, la agregue al carrito o le dé me gusta, aparecerá aquí.</Vacio>
          )}
        </Panel>
        <Panel t="Me gusta de siempre" sub={totalHistorico ? `${fmtN(totalHistorico)} en total desde que abriste la tienda` : 'Acumulado de todos los tiempos'}>
          {topHistorico.length
            ? <Barras items={topHistorico.map(([id, n]) => ({ k: nombreDe(id), n }))} color="#d9526b" />
            : <Vacio>Aún no hay me gusta guardados.</Vacio>}
        </Panel>
        <Panel t="Colecciones" sub="Vistas de joyas y toques en cada colección"><Barras items={a.categorias.map((c) => ({ k: c.k, n: c.vistas + c.clics }))} /></Panel>
        <Panel t="Promociones" sub="Veces que abrieron cada promoción"><Barras items={a.promos} vacio="Sin interacción con promociones en este período." /></Panel>
      </div>
      <div className="an-grid">
        <CatalogoEnVivo a={a} historico={historico} />
      </div>
    </>
  );
}

/* ───────── Pestaña: Conversión ───────── */

function Conversion({ a }: { a: Analitica }) {
  const t = a.t;
  return (
    <>
      <div className="an-kpis">
        <Kpi t="Conversión" v={`${t.conversion.toFixed(1)}%`} sub="visitas que pidieron o escribieron" delta={<Delta a={t.conversion} b={a.prev.conversion} />} />
        <Kpi t="Clics a WhatsApp" v={fmtN(t.wa)} delta={<Delta a={t.wa} b={a.prev.wa} />} />
        <Kpi t="Cotizaciones" v={fmtN(t.cotizar)} sub="a medida o reparación" delta={<Delta a={t.cotizar} b={a.prev.cotizar} />} />
        <Kpi t="Pedidos desde la web" v={fmtN(t.pedidos)} delta={<Delta a={t.pedidos} b={a.prev.pedidos} />} />
        <Kpi t="Piezas separadas" v={fmtN(t.separar)} sub="apartados de 20 a 30 días" delta={<Delta a={t.separar} b={a.prev.separar} />} />
        <Kpi t="Clics a Instagram" v={fmtN(t.ig)} delta={<Delta a={t.ig} b={a.prev.ig} />} />
      </div>
      <div className="an-grid">
        <Panel t="Del primer clic al pedido" sub="Cuántas visitas avanzan en cada paso"><Embudo pasos={a.embudo} /></Panel>
        <Panel t="Qué origen convierte mejor" sub="Visitas y porcentaje que termina contactándote">
          {a.fuentes.length ? (
            <table className="an-tabla">
              <thead><tr><th>Origen</th><th className="n">Visitas</th><th className="n">Contacto</th></tr></thead>
              <tbody>{a.fuentes.map((f) => <tr key={f.k}><td><b>{f.k}</b></td><td className="n">{fmtN(f.n)}</td><td className="n">{f.conv.toFixed(1)}%</td></tr>)}</tbody>
            </table>
          ) : <Vacio>Sin datos todavía.</Vacio>}
        </Panel>
        <Panel t="Desde dónde te escriben" sub="Ubicación del botón de WhatsApp"><Barras items={etiquetar(a.waDonde, DONDE)} color="#25a05a" /></Panel>
        <Panel t="Qué cotizan"><Barras items={etiquetar(a.cotizaciones, TIPO_COT)} color="var(--an-oro-osc)" /></Panel>
      </div>
    </>
  );
}

/* ───────── Pestaña: Velocidad ───────── */

function diagnostico(a: Analitica): string[] {
  const v = a.vitales, m = v.metricas;
  const out: string[] = [];
  const c = (k: 'lcp' | 'inp' | 'cls' | 'fcp' | 'ttfb') => (m[k].n ? calificar(k, m[k].p75) : null);
  if (c('lcp') === 'malo') out.push('La foto o el video principal tarda demasiado en aparecer. Comprime el video del inicio (sprokel.mp4) y las fotos del catálogo, y sírvelas en WebP o AVIF.');
  else if (c('lcp') === 'mejorable') out.push('El contenido principal carga algo lento. Revisa el peso del video del inicio y de las primeras fotos.');
  if (c('ttfb') !== 'bueno' && c('ttfb')) out.push('El servidor tarda en responder. Revisa las lecturas a Google Sheets en cada visita y apóyate en caché (revalidate) para las partes que cambian poco.');
  if (c('cls') !== 'bueno' && c('cls')) out.push('La página “salta” mientras carga. Define ancho y alto fijos a imágenes y video, y reserva espacio para el precio del oro y los banners.');
  if (c('inp') !== 'bueno' && c('inp')) out.push('Algunos toques tardan en responder. Reduce animaciones pesadas y JavaScript que corre al abrir el catálogo.');
  if (c('fcp') === 'malo') out.push('La pantalla tarda en mostrar lo primero. Carga las tipografías con display swap y evita bloquear con scripts externos.');
  const mov = v.porDispositivo.find((d) => d.k === 'movil'), esc = v.porDispositivo.find((d) => d.k === 'escritorio');
  if (mov && esc && mov.lcp && esc.lcp && mov.lcp > esc.lcp * 1.6) out.push('En celular la tienda carga bastante más lento que en computador, y de ahí viene la mayoría de tus visitas. Prioriza optimizar para móvil.');
  const totalNet = v.conexiones.reduce((s, x) => s + x.n, 0);
  const lentas = v.conexiones.filter((x) => x.k !== '4g').reduce((s, x) => s + x.n, 0);
  if (totalNet > 10 && lentas / totalNet > 0.25) out.push('Más de una cuarta parte de tus visitantes tiene conexión lenta. Reduce el peso total de la página de inicio.');
  if (!out.length && v.score !== null) out.push('Todo en verde: tu tienda carga rápido para la mayoría de visitantes. Vuelve a revisar después de subir videos o fotos nuevas.');
  return out;
}

function Rendimiento({ a }: { a: Analitica }) {
  const v = a.vitales;
  if (!v.muestras) {
    return (
      <Panel t="Aún no hay mediciones de velocidad">
        <Vacio>La velocidad se mide en los celulares y computadores reales de tus visitantes, apenas cierran o salen de la página. Cuando entren las primeras visitas verás aquí los resultados.</Vacio>
      </Panel>
    );
  }
  const tips = diagnostico(a);
  const hayLcp = v.lcpSerie.some((x) => x > 0);
  const totalMed = v.porDispositivo.reduce((s, x) => s + x.n, 0) || 1;
  return (
    <>
      <div className="an-vel-top">
        <Panel t="Puntaje de velocidad" sub={`${fmtN(v.muestras)} mediciones`}>
          <Gauge valor={v.score} etiqueta={v.score === null ? 'Sin datos' : v.score >= 80 ? 'Tu tienda es rápida' : v.score >= 50 ? 'Se puede mejorar' : 'Carga lenta'} />
        </Panel>
        <Panel t="Qué mejorar primero" sub="Según lo que viven tus visitantes">
          {tips.length ? <ul className="an-tips">{tips.map((x) => <li key={x}>{x}</li>)}</ul> : <Vacio>Faltan mediciones para un diagnóstico.</Vacio>}
        </Panel>
      </div>
      <div className="an-vitales">
        {ORDEN_VITALES.map((m) => {
          const r = v.metricas[m], u = VITALES[m];
          const cal = r.n ? calificar(m, r.p75) : null;
          return (
            <div key={m} className="an-vital">
              <header><b>{u.nombre}</b><span>{u.titulo}</span>{cal && <em className={`an-cal ${cal}`}>{CAL[cal]}</em>}</header>
              <strong style={{ color: cal ? COLOR_CAL[cal] : undefined }}>{r.n ? fmtVital(m, r.p75) : '—'}</strong>
              <p>{u.desc}</p>
              {r.n ? (
                <>
                  <Medidor valor={r.p75} bueno={u.bueno} malo={u.malo} color={cal ? COLOR_CAL[cal] : '#999'} />
                  <Reparto bueno={r.bueno} mejorable={r.mejorable} malo={r.malo} />
                  <small>{r.bueno.toFixed(0)}% de las visitas con buena experiencia · {fmtN(r.n)} mediciones</small>
                </>
              ) : <small>Sin mediciones todavía</small>}
            </div>
          );
        })}
      </div>
      <div className="an-grid">
        {hayLcp && (
          <Panel t="Tiempo de carga a lo largo del período" sub="Contenido principal (LCP), valor que cubre al 75% de las visitas" ancho>
            <AreaLinea etiquetas={a.etq} series={[{ nombre: 'LCP', color: '#0f5f3b', datos: v.lcpSerie }]} fmt={(n) => `${(n / 1000).toFixed(1)} s`} />
          </Panel>
        )}

        <Panel t="Por dispositivo" sub="Cómo carga la tienda en cada tipo de aparato" ancho>
          <div className="an-dev-grid">
            {v.porDispositivo.map((d) => {
              const pct = Math.round((d.n / totalMed) * 100);
              const filas = [
                { m: 'lcp' as const, t: 'Carga', s: 'Aparece el contenido', val: d.lcp },
                { m: 'inp' as const, t: 'Respuesta', s: 'Al tocar o hacer clic', val: d.inp },
                { m: 'ttfb' as const, t: 'Servidor', s: 'Tiempo en responder', val: d.ttfb },
              ];
              return (
                <article key={d.k} className="an-dev">
                  <header className="an-dev-cab">
                    <span className="an-dev-ico"><Icono d={ICO_DISP[d.k] ?? D_PC} /></span>
                    <span className="an-dev-tit">
                      <b>{DISP[d.k] ?? d.k}</b>
                      <small>{fmtN(d.n)} mediciones · {pct}%</small>
                    </span>
                  </header>
                  <div className="an-dev-share"><div style={{ width: `${Math.max(3, pct)}%` }} /></div>
                  <ul className="an-dev-m">
                    {filas.map((f) => {
                      const cal = f.val > 0 ? calificar(f.m, f.val) : null;
                      return (
                        <li key={f.m}>
                          <span className="an-dev-l"><b>{f.t}</b><small>{f.s}</small></span>
                          <span className="an-dev-v">
                            <strong style={{ color: cal ? COLOR_CAL[cal] : undefined }}>{f.val > 0 ? fmtVital(f.m, f.val) : '—'}</strong>
                            {cal && <em className={`an-cal ${cal}`}>{CAL[cal]}</em>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        </Panel>

        <Panel t="Calidad de la conexión de tus visitantes"><Dona items={etiquetar(v.conexiones, NET)} /></Panel>
      </div>
    </>
  );
}

/* ───────── Pestaña: Ventas ───────── */

function VKpi({ t, v, sub, icono, tono }: { t: string; v: string; sub?: string; icono: string; tono: 'oscuro' | 'oro' | 'claro' }) {
  return (
    <div className={`an-vk ${tono}`}>
      <span className="an-vk-ico"><Icono d={icono} /></span>
      <div className="an-vk-txt">
        <small>{t}</small>
        <b>{v}</b>
        {sub && <em>{sub}</em>}
      </div>
    </div>
  );
}

function Ventas({ v }: { v: VentasDatos | null }) {
  // El hook va antes del return temprano (regla de los hooks)
  const pg = usePagina(v?.recientes ?? [], 8);
  if (!v) return <Panel t="Ventas"><Vacio>No se pudo leer el resumen de ventas en este momento. Intenta actualizar en unos segundos.</Vacio></Panel>;
  const k = v.kpis;

  const totalSemana = v.semana.reduce((s, x) => s + x.total, 0);
  const promedio = v.semana.length ? Math.round(totalSemana / v.semana.length) : 0;
  const mejor = v.semana.reduce((m, x) => (x.total > m.total ? x : m), { f: '—', total: 0 });

  const operacion: { t: string; n: number; alerta?: boolean }[] = [
    { t: 'Pedidos activos', n: k.activos },
    { t: 'Por despachar', n: k.porDespachar },
    { t: 'Domicilios en ruta', n: k.enRuta },
    { t: 'Sin asignar', n: k.sinAsignar, alerta: k.sinAsignar > 0 },
    { t: 'Stock bajo', n: k.stockBajo, alerta: k.stockBajo > 0 },
  ];

  return (
    <>
      <div className="an-vks">
        <VKpi tono="oscuro" icono={D_VENTAS} t="Ventas del mes" v={fmtCop(k.ventasMes)} sub={`${fmtN(k.pedidosMes)} ${k.pedidosMes === 1 ? 'pedido' : 'pedidos'}`} />
        <VKpi tono="claro" icono={D_PEDIDOS} t="Pedidos del mes" v={fmtN(k.pedidosMes)} />
        <VKpi tono="claro" icono={D_TICKET} t="Ticket promedio" v={fmtCop(k.ticket)} sub="por pedido" />
        <VKpi tono="oro" icono={D_HOY} t="Ventas de hoy" v={fmtCop(k.ventasHoy)} sub={`${k.pedidosHoy} ${k.pedidosHoy === 1 ? 'pedido' : 'pedidos'}`} />
      </div>

      <div className="an-grid">
        <Panel t={`Ventas de los últimos ${v.semana.length} días`} ancho>
          <div className="an-chips">
            <div><small>Total</small><b>{fmtCop(totalSemana)}</b></div>
            <div><small>Promedio por día</small><b>{fmtCop(promedio)}</b></div>
            <div><small>Mejor día</small><b>{mejor.total > 0 ? `${mejor.f} · ${fmtCop(mejor.total)}` : '—'}</b></div>
          </div>
          <Columnas items={v.semana.map((s) => ({ k: s.f, n: s.total }))} fmt={fmtCorto} alto={230} />
        </Panel>

        <Panel t="Operación ahora" sub="Estado actual de pedidos e inventario">
          <div className="an-ops">
            {operacion.map((o) => (
              <div key={o.t} className={`an-op ${o.alerta ? 'alerta' : ''}`}>
                <b>{fmtN(o.n)}</b>
                <small>{o.t}</small>
              </div>
            ))}
          </div>
        </Panel>

        {v.oro && (
          <Panel t="Precio del gramo de oro hoy" sub="Referencia para cotizar">
            <div className="an-oro">
              <div className="an-oro-c">
                <small>Oro 24K</small>
                <b>{v.oro.k24 ? fmtCop(v.oro.k24) : '—'}</b>
                <em>por gramo</em>
              </div>
              <div className="an-oro-c">
                <small>Oro 18K</small>
                <b>{v.oro.k18 ? fmtCop(v.oro.k18) : '—'}</b>
                <em>por gramo</em>
              </div>
            </div>
          </Panel>
        )}

        <Colapsable t="Catálogo por categoría" sub="Participación de cada una" resumen={`${v.categorias.length} categorías`}>
          <Barras items={v.categorias.map((c) => ({ k: c.nombre, n: c.n }))} extra={(it) => `${v.categorias.find((c) => c.nombre === it.k)?.pct ?? 0}%`} />
        </Colapsable>

        <Colapsable t="Pedidos recientes" sub="Los últimos pedidos de la tienda" resumen={`${v.recientes.length} pedidos`} ancho>
          {v.recientes.length ? (
            <>
              <div className="an-ped-grid">
                {pg.visibles.map((p) => (
                  <article key={p.id} className="an-ped">
                    <div className="an-ped-top">
                      <b>{p.codigo}</b>
                      <span className={`an-est ${p.estado}`}>{ESTADO[p.estado] ?? p.estado}</span>
                    </div>
                    <div className="an-ped-cli">{p.cliente || 'Cliente'}</div>
                    <div className="an-ped-pie">
                      <small>{p.cuando}</small>
                      <strong>{fmtCop(p.total)}</strong>
                    </div>
                  </article>
                ))}
              </div>
              <Paginador pg={pg} />
            </>
          ) : <Vacio>No hay pedidos registrados.</Vacio>}
        </Colapsable>
      </div>
      {v.fallos.length > 0 && <p className="an-aviso">No se pudo leer {v.fallos.join(', ')}; las cifras pueden estar incompletas.</p>}
    </>
  );
}

/* ───────── Pestaña: En vivo ───────── */

function textoEvento(x: Evento): string {
  const n = String(x.d?.nombre ?? '');
  switch (x.e) {
    case 'pv': return `Entró a la tienda${x.d?.fuente && x.d.fuente !== 'Directo' ? ` desde ${x.d.fuente}` : ''}`;
    case 'ver_prenda': return `Vio ${n || 'una joya'}`;
    case 'like': return `Le dio me gusta a ${n || 'una joya'}`;
    case 'unlike': return `Quitó el me gusta de ${n || 'una joya'}`;
    case 'carrito': return `Agregó ${n || 'una joya'} al carrito`;
    case 'separar': return `Separó ${n || 'una joya'}`;
    case 'wa': return 'Abrió WhatsApp';
    case 'ig': return 'Abrió tu Instagram';
    case 'cotizar': return `Pidió cotización (${TIPO_COT[String(x.d?.tipo ?? 'general')] ?? 'general'})`;
    case 'pedido': return `Hizo un pedido${x.d?.total ? ` por ${fmtCop(Number(x.d.total))}` : ''}`;
    case 'categoria': return `Abrió la colección ${n}`;
    case 'promo': return 'Vio una promoción';
    default: return x.e;
  }
}
const hace = (desde: number, t: number) => {
  const s = Math.max(0, Math.round((desde - t) / 1000));
  return s < 60 ? `hace ${s} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : `hace ${Math.round(s / 3600)} h`;
};

function Vivo({ a }: { a: Analitica }) {
  const vv = a.vivo;
  const pg = usePagina(vv.ultimos, 10);
  return (
    <>
      <div className="an-kpis an-kpis-3">
        <div className="an-kpi an-vivo-n"><small>Activos ahora (últimos 5 min)</small><b><i className="an-punto" />{fmtN(vv.activos5)}</b><div className="an-kpi-f"><em>personas en la tienda</em></div></div>
        <Kpi t="Últimos 30 minutos" v={fmtN(vv.activos30)} sub="visitantes distintos" />
        <Kpi t="Entradas por minuto" v={fmtN(vv.porMinuto.reduce((s, x) => s + x, 0))} sub="en los últimos 30 min" spark={vv.porMinuto} />
      </div>
      <Panel t="Lo que está pasando" sub="Se actualiza solo cada 20 segundos">
        {vv.ultimos.length ? (
          <>
            <ul className="an-feed">
              {pg.visibles.map((x, i) => (
                <li key={`${x.t}-${pg.inicio + i}`}>
                  <i className={`an-ev an-ev-${x.e}`} />
                  <span><b>{textoEvento(x)}</b><small>{[DISP[x.dev ?? ''], x.ciudad, x.nav].filter(Boolean).join(' · ')}</small></span>
                  <em>{hace(a.hasta, x.t)}</em>
                </li>
              ))}
            </ul>
            <Paginador pg={pg} />
          </>
        ) : <Vacio>Todavía no hay actividad. Abre tu tienda en otra pestaña (sin ?notrack=1) y la verás aparecer aquí.</Vacio>}
      </Panel>
    </>
  );
}

/* ───────── Exportar ───────── */

function exportarCSV(a: Analitica) {
  const filas = [
    ['Fecha', 'Visitantes', 'Visitas', 'Páginas vistas', 'Clics WhatsApp'],
    ...a.etq.map((e, i) => [e, a.serie.visitantes[i], a.serie.sesiones[i], a.serie.vistas[i], a.serie.wa[i]]),
  ];
  const csv = '\ufeff' + filas.map((f) => f.join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const l = document.createElement('a');
  l.href = url;
  l.download = `analitica_${a.rango}.csv`;
  l.click();
  URL.revokeObjectURL(url);
}

/* ───────── Panel principal ───────── */

export default function ReportesPanel({ a, nombres, ventas, almacen, demo }: Props) {
  const [tab, setTab] = useState<Tab>('resumen');
  const [cargando, ir] = useTransition();
  const router = useRouter();
  const pathname = usePathname();

  const cambiarRango = (r: Rango) =>
    ir(() => router.replace(`${pathname}?r=${r}${demo ? '&demo=1' : ''}`, { scroll: false }));

  useEffect(() => {
    if (tab !== 'vivo') return;
    const id = setInterval(() => router.refresh(), 20000);
    return () => clearInterval(id);
  }, [tab, router]);

  const sinDatos = !a.hayDatos && tab !== 'ventas' && tab !== 'vivo' && tab !== 'catalogo';

  return (
    <div className={`an ${cargando ? 'cargando' : ''}`}>
      <div className="an-cab">
        <div>
          <h1>Reportes y analítica</h1>
          <p>Visitas, joyas más vistas, velocidad de carga y ventas de tu tienda, en un solo lugar.</p>
        </div>
        <div className="an-cab-acc">
          <button className="an-vivo-btn" onClick={() => setTab('vivo')}><i className="an-punto" />{fmtN(a.vivo.activos5)} en la tienda ahora</button>
          <Link className="an-btn" href="/dashboard/reporte">Informe mensual (PDF)</Link>
          <button className="an-btn" onClick={() => exportarCSV(a)} disabled={!a.hayDatos}>Exportar CSV</button>
          <button className="an-btn" onClick={() => ir(() => router.refresh())} aria-label="Actualizar datos">Actualizar</button>
        </div>
      </div>

      <div className="an-barra">
        <nav className="an-tabs" aria-label="Secciones del reporte">
          {TABS.map((x) => (
            <button key={x.id} className={`an-tab ${tab === x.id ? 'on' : ''}`} onClick={() => setTab(x.id)} aria-current={tab === x.id ? 'page' : undefined}>{x.t}</button>
          ))}
        </nav>
        {tab !== 'vivo' && tab !== 'ventas' && (
          <div className="an-rangos" role="group" aria-label="Período">
            {RANGOS.map((r) => (
              <button key={r.id} className={a.rango === r.id ? 'on' : ''} onClick={() => cambiarRango(r.id)}>{r.t}</button>
            ))}
          </div>
        )}
      </div>

      {demo && (
        <div className="an-aviso demo">
          Estás viendo <b>datos de ejemplo</b> para que conozcas el reporte. <a href={`?r=${a.rango}`}>Ver mis datos reales</a>
        </div>
      )}
      {!almacen.persistente && !demo && (
        <div className="an-aviso">
          Las métricas se están guardando en un archivo temporal y se borrarán cuando el servidor se reinicie. Para que sean permanentes conecta una base Upstash Redis (Vercel → Storage), que agrega solas las variables <code>KV_REST_API_URL</code> y <code>KV_REST_API_TOKEN</code>.
        </div>
      )}

      {sinDatos ? (
        <div className="an-vacio-grande">
          <h2>Aún no hay visitas registradas en este período</h2>
          <p>Cuando alguien entre a tu tienda pública, aquí aparecerán sus visitas, de dónde llegaron y cómo carga la página. Si recién instalaste la analítica, abre tu tienda desde un celular o en una ventana privada para generar la primera visita.</p>
          <div className="an-cab-acc">
            <a className="an-btn pri" href={`?r=${a.rango}&demo=1`}>Ver el reporte con datos de ejemplo</a>
          </div>
          <small>Tus propias visitas no cuentan si abriste la tienda con <code>?notrack=1</code> en ese navegador.</small>
        </div>
      ) : (
        <div className="an-cuerpo">
          {tab === 'resumen' && <Resumen a={a} ventas={ventas} />}
          {tab === 'audiencia' && <Audiencia a={a} />}
          {tab === 'catalogo' && <Catalogo a={a} nombres={nombres} />}
          {tab === 'conversion' && <Conversion a={a} />}
          {tab === 'rendimiento' && <Rendimiento a={a} />}
          {tab === 'ventas' && <Ventas v={ventas} />}
          {tab === 'vivo' && <Vivo a={a} />}
        </div>
      )}
      <p className="an-pie">Datos de tu tienda en tiempo casi real · Zona horaria de Colombia · Sin cookies ni datos personales</p>
    </div>
  );
}