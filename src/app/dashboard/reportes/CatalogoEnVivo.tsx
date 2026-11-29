// 📁 RUTA: src/app/dashboard/reportes/CatalogoEnVivo.tsx   (ARCHIVO NUEVO)
// Catálogo completo en tiempo real (Karen + Hans) cruzado con la analítica:
// lee /api/prendas y /api/hans/categorias cada 30 s y muestra vistas, me gusta y carrito por joya.
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import './catalogo-vivo.css';
import { fmtCop, fmtN, type Analitica } from '@/lib/analitica-tipos';

const CADA_MS = 30_000;
const STOCK_BAJO = 2;

type Pieza = {
  id: string;
  nombre: string;
  cat: string;
  tienda: 'Karen' | 'Hans';
  precio: number;
  foto: string;
  stock: number | null;
  activo: boolean;
  vistas: number;
  likes: number;
  carrito: number;
  historico: number;
};

type Orden = 'vistas' | 'likes' | 'carrito' | 'historico' | 'precio' | 'stock' | 'nombre';
type Filtro = 'todas' | 'karen' | 'hans' | 'sin_vistas' | 'sin_stock' | 'stock_bajo';

/* ───────── Normalización (acepta los nombres de campo más comunes de la hoja) ───────── */

type Crudo = Record<string, unknown>;
const txt = (...v: unknown[]) => String(v.find((x) => x !== undefined && x !== null && String(x).trim() !== '') ?? '').trim();
const num = (v: unknown): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const s = String(v ?? '').replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  // "1.250.000" o "1,250,000" → 1250000 ; "12,5" → 12.5
  const limpio = /[.,]\d{3}(\D|$)/.test(s) ? s.replace(/[.,](?=\d{3}(\D|$))/g, '') : s.replace(',', '.');
  const n = Number(limpio);
  return Number.isFinite(n) ? n : 0;
};
const listaDe = (raw: unknown, ...claves: string[]): Crudo[] => {
  if (Array.isArray(raw)) return raw as Crudo[];
  if (raw && typeof raw === 'object') {
    for (const k of [...claves, 'items', 'data', 'lista']) {
      const v = (raw as Crudo)[k];
      if (Array.isArray(v)) return v as Crudo[];
    }
  }
  return [];
};
const primeraFoto = (p: Crudo): string => {
  const f = p.fotos ?? p.imagenes;
  if (Array.isArray(f) && f.length) return txt(typeof f[0] === 'string' ? f[0] : (f[0] as Crudo)?.url);
  if (typeof f === 'string' && f.trim()) return f.split(/[,\s]+/)[0];
  return txt(p.foto, p.imagen, p.img, p.foto_url, p.imagen_url, p.url_foto, p.image);
};
const esHans = (p: Crudo) => /hans/i.test(txt(p.tienda, p.marca, p.joyeria, p.origen, p.seccion));
const activoDe = (p: Crudo) => {
  const v = p.activo ?? p.visible ?? p.publicado ?? p.estado;
  if (v === undefined || v === null || v === '') return true;
  if (typeof v === 'boolean') return v;
  return !/^(no|false|0|inactiv|oculto|agotad|borrad)/i.test(String(v).trim());
};

/* ───────── Componente ───────── */

export default function CatalogoEnVivo({ a, historico }: { a: Analitica; historico: Record<string, number> | null }) {
  const [crudas, setCrudas] = useState<Crudo[] | null>(null);
  const [catsHans, setCatsHans] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [cuando, setCuando] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());
  const [cargando, setCargando] = useState(false);

  const [busca, setBusca] = useState('');
  const [cat, setCat] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [orden, setOrden] = useState<Orden>('vistas');
  const [vista, setVista] = useState<'grid' | 'tabla'>('grid');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [rp, rc] = await Promise.all([
        fetch('/api/prendas', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/hans/categorias', { cache: 'no-store', credentials: 'same-origin' }).catch(() => null),
      ]);
      if (rp.status === 401) throw new Error('Tu sesión venció. Vuelve a iniciar sesión para ver el catálogo en vivo.');
      if (!rp.ok) throw new Error('No se pudo leer el catálogo en este momento.');
      setCrudas(listaDe(await rp.json(), 'prendas', 'joyas', 'productos'));
      if (rc?.ok) {
        const d = await rc.json();
        setCatsHans(listaDe(d, 'categorias').map((c) => (typeof c === 'string' ? c : txt(c.nombre, c.name, c.titulo))).filter(Boolean));
      }
      setError('');
      setCuando(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al leer el catálogo');
    } finally {
      setCargando(false);
    }
  }, []);

  // Primera carga + cada 30 s (pausado si la pestaña no está visible) + al volver a la pestaña
  useEffect(() => {
    cargar();
    const id = setInterval(() => { if (document.visibilityState === 'visible') cargar(); }, CADA_MS);
    const alVolver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
  }, [cargar]);

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  /* Cruce catálogo × analítica */
  const piezas: Pieza[] = useMemo(() => {
    if (!crudas) return [];
    const stats = new Map(a.prendas.map((x) => [String(x.id), x]));
    const porNombre = new Map(a.prendas.map((x) => [x.nombre.toLowerCase(), x]));
    return crudas.map((p, i) => {
      const id = txt(p.id, p.codigo, p.ref, p.sku) || `sin-id-${i}`;
      const nombre = txt(p.nombre, p.titulo, p.name, p.descripcion) || `Pieza ${id}`;
      const st = stats.get(id) ?? porNombre.get(nombre.toLowerCase());
      const stockCrudo = p.stock ?? p.cantidad ?? p.existencias ?? p.unidades;
      return {
        id,
        nombre,
        cat: txt(p.categoria, p.cat, p.coleccion, p.tipo),
        tienda: esHans(p) ? 'Hans' : 'Karen',
        precio: num(p.precio ?? p.precio_venta ?? p.valor ?? p.precio_final ?? p.total),
        foto: primeraFoto(p),
        stock: stockCrudo === undefined || stockCrudo === null || String(stockCrudo).trim() === '' ? null : num(stockCrudo),
        activo: activoDe(p),
        vistas: st?.vistas ?? 0,
        likes: st?.likes ?? 0,
        carrito: st?.carrito ?? 0,
        historico: historico?.[id] ?? 0,
      };
    });
  }, [crudas, a.prendas, historico]);

  const categorias = useMemo(() => {
    const m = new Map<string, number>();
    piezas.forEach((p) => { if (p.cat) m.set(p.cat, (m.get(p.cat) ?? 0) + 1); });
    catsHans.forEach((c) => { if (!m.has(c)) m.set(c, 0); });
    return [...m.entries()].sort((x, y) => y[1] - x[1]);
  }, [piezas, catsHans]);

  const k = useMemo(() => {
    const conStock = piezas.filter((p) => p.stock !== null);
    return {
      total: piezas.length,
      activas: piezas.filter((p) => p.activo).length,
      hans: piezas.filter((p) => p.tienda === 'Hans').length,
      sinVistas: piezas.filter((p) => p.activo && !p.vistas).length,
      sinStock: conStock.filter((p) => (p.stock ?? 0) <= 0).length,
      stockBajo: conStock.filter((p) => (p.stock ?? 0) > 0 && (p.stock ?? 0) <= STOCK_BAJO).length,
      valor: piezas.reduce((s, p) => s + p.precio * Math.max(0, p.stock ?? 1), 0),
    };
  }, [piezas]);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const r = piezas.filter((p) => {
      if (q && !`${p.nombre} ${p.cat} ${p.id}`.toLowerCase().includes(q)) return false;
      if (cat && p.cat !== cat) return false;
      switch (filtro) {
        case 'karen': return p.tienda === 'Karen';
        case 'hans': return p.tienda === 'Hans';
        case 'sin_vistas': return p.activo && !p.vistas;
        case 'sin_stock': return p.stock !== null && p.stock <= 0;
        case 'stock_bajo': return p.stock !== null && p.stock > 0 && p.stock <= STOCK_BAJO;
        default: return true;
      }
    });
    return r.sort((x, y) => {
      if (orden === 'nombre') return x.nombre.localeCompare(y.nombre, 'es');
      if (orden === 'stock') return (x.stock ?? Infinity) - (y.stock ?? Infinity);
      return (y[orden] as number) - (x[orden] as number) || x.nombre.localeCompare(y.nombre, 'es');
    });
  }, [piezas, busca, cat, filtro, orden]);

  const maxV = Math.max(1, ...lista.map((p) => p.vistas));
  const segs = cuando ? Math.max(0, Math.round((ahora - cuando) / 1000)) : null;

  const badgeStock = (p: Pieza) => {
    if (p.stock === null) return null;
    if (p.stock <= 0) return <span className="cv-badge agotado">Agotada</span>;
    if (p.stock <= STOCK_BAJO) return <span className="cv-badge bajo">Quedan {fmtN(p.stock)}</span>;
    return <span className="cv-badge ok">{fmtN(p.stock)} en stock</span>;
  };

  return (
    <section className="an-panel ancho cv">
      <header className="cv-cab">
        <div>
          <h3>Todo el catálogo en vivo</h3>
          <p>Cada joya publicada con lo que hacen tus clientes con ella en este período</p>
        </div>
        <button className="cv-vivo" onClick={cargar} disabled={cargando} title="Actualizar ahora">
          <i className={`an-punto ${error ? 'cv-off' : ''}`} />
          {cargando ? 'Actualizando…' : segs === null ? 'Conectando…' : segs < 10 ? 'Actualizado ahora' : `Hace ${segs < 60 ? `${segs} s` : `${Math.round(segs / 60)} min`}`}
        </button>
      </header>

      {error && <p className="an-aviso">{error}</p>}

      {crudas === null && !error ? (
        <div className="cv-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="cv-card cv-skel" />)}</div>
      ) : (
        <>
          <div className="cv-kpis">
            <div><small>Piezas</small><b>{fmtN(k.total)}</b><em>{fmtN(k.activas)} publicadas · {fmtN(k.hans)} de Hans</em></div>
            <div className={k.sinVistas ? 'alerta' : ''}><small>Sin vistas</small><b>{fmtN(k.sinVistas)}</b><em>nadie las abrió en el período</em></div>
            <div className={k.sinStock ? 'mal' : ''}><small>Agotadas</small><b>{fmtN(k.sinStock)}</b><em>stock en cero</em></div>
            <div className={k.stockBajo ? 'alerta' : ''}><small>Stock bajo</small><b>{fmtN(k.stockBajo)}</b><em>{STOCK_BAJO} o menos</em></div>
            <div><small>Valor del inventario</small><b>{fmtCop(k.valor)}</b><em>precio × unidades</em></div>
          </div>

          {categorias.length > 0 && (
            <div className="cv-chips">
              <button className={!cat ? 'on' : ''} onClick={() => setCat('')}>Todas <span>{fmtN(piezas.length)}</span></button>
              {categorias.map(([c, n]) => (
                <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(cat === c ? '' : c)}>
                  {c} <span>{fmtN(n)}</span>
                </button>
              ))}
            </div>
          )}

          <div className="cv-barra">
            <input type="search" placeholder="Buscar joya, categoría o código…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)} aria-label="Filtrar">
              <option value="todas">Todas las piezas</option>
              <option value="karen">Solo Karen Sprockel&apos;s</option>
              <option value="hans">Solo Joyería Hans</option>
              <option value="sin_vistas">Sin vistas en el período</option>
              <option value="sin_stock">Agotadas</option>
              <option value="stock_bajo">Stock bajo</option>
            </select>
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar">
              <option value="vistas">Más vistas</option>
              <option value="likes">Más me gusta (período)</option>
              <option value="historico">Más me gusta (siempre)</option>
              <option value="carrito">Más al carrito</option>
              <option value="precio">Mayor precio</option>
              <option value="stock">Menos stock</option>
              <option value="nombre">Nombre A–Z</option>
            </select>
            <div className="cv-toggle">
              <button className={vista === 'grid' ? 'on' : ''} onClick={() => setVista('grid')}>Fotos</button>
              <button className={vista === 'tabla' ? 'on' : ''} onClick={() => setVista('tabla')}>Tabla</button>
            </div>
          </div>

          {!lista.length ? (
            <p className="an-vacio">{piezas.length ? 'Ninguna joya coincide con el filtro.' : 'El catálogo está vacío.'}</p>
          ) : vista === 'grid' ? (
            <div className="cv-grid">
              {lista.map((p) => (
                <article key={p.id} className={`cv-card ${p.activo ? '' : 'inactiva'}`}>
                  <div className="cv-foto">
                    {p.foto
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={p.foto} alt={p.nombre} loading="lazy" />
                      : <span>Sin foto</span>}
                    <em className={`cv-tienda ${p.tienda === 'Hans' ? 'hans' : ''}`}>{p.tienda}</em>
                    {!p.activo && <em className="cv-oculta">Oculta</em>}
                  </div>
                  <div className="cv-info">
                    <b title={p.nombre}>{p.nombre}</b>
                    <small>{p.cat || 'Sin categoría'}</small>
                    <div className="cv-precio">
                      <strong>{p.precio ? fmtCop(p.precio) : '—'}</strong>
                      {badgeStock(p)}
                    </div>
                    <div className="cv-bar"><div style={{ width: `${(p.vistas / maxV) * 100}%` }} /></div>
                    <ul className="cv-stats">
                      <li title="Vistas en el período"><span>👁</span>{fmtN(p.vistas)}</li>
                      <li title="Me gusta en el período"><span>♥</span>{fmtN(p.likes)}</li>
                      <li title="Agregadas al carrito"><span>🛒</span>{fmtN(p.carrito)}</li>
                      <li title="Interés: vistas que llegan al carrito"><span>%</span>{p.vistas ? ((p.carrito / p.vistas) * 100).toFixed(0) : '0'}</li>
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="an-scroll">
              <table className="an-tabla">
                <thead>
                  <tr>
                    <th>Joya</th><th>Categoría</th><th>Tienda</th><th className="n">Precio</th><th className="n">Stock</th>
                    <th className="n">Vistas</th><th className="n">Me gusta</th><th className="n">Siempre ♥</th><th className="n">Carrito</th><th className="n">Interés</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.id} className={p.activo ? '' : 'cv-tr-off'}>
                      <td><b>{p.nombre}</b>{!p.activo && <small className="cv-mini"> · oculta</small>}</td>
                      <td>{p.cat || '—'}</td>
                      <td>{p.tienda}</td>
                      <td className="n">{p.precio ? fmtCop(p.precio) : '—'}</td>
                      <td className="n">{p.stock === null ? '—' : <span className={p.stock <= 0 ? 'cv-txt-mal' : p.stock <= STOCK_BAJO ? 'cv-txt-alerta' : ''}>{fmtN(p.stock)}</span>}</td>
                      <td className="n">{fmtN(p.vistas)}</td>
                      <td className="n">{fmtN(p.likes)}</td>
                      <td className="n">{fmtN(p.historico)}</td>
                      <td className="n">{fmtN(p.carrito)}</td>
                      <td className="n">{p.vistas ? `${((p.carrito / p.vistas) * 100).toFixed(0)}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="cv-pie">Mostrando {fmtN(lista.length)} de {fmtN(piezas.length)} piezas · se actualiza solo cada 30 segundos</p>
        </>
      )}
    </section>
  );
}