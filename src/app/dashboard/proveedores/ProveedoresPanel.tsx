'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import './proveedores.css';
import { CATEGORIAS, METODOS, type Compra, type DatosProveedores, type Proveedor, type TiendaTicket } from '@/types/proveedor';
import {
  PRESETS, cop, csvAbonos, csvCompras, csvItems, csvProveedores, descargarCSV, diasVencida, estadoCuentaHTML,
  estadoVisible, ETIQUETA, fmtFecha, horaAhora, hoy, imprimir, informeHTML, rangoPreset, saldoDe, statsProveedor,
  textoRango, ticketCompra, vencida, waLink, type Preset, type StatsProv,
} from '@/lib/proveedores-util';
import { Detalle, FormCompra, FormPago, FormProveedor } from './ProveedoresForms';
import ProveedoresResumen from './ProveedoresResumen';

/* ───────────── Iconos ───────────── */

const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
);
const D_EDIT = 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z';
const D_DEL = 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6';
const D_REF = 'M21 12a9 9 0 1 1-3-6.7M21 4v5h-5';
const D_WA = 'M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z';
const D_CHEV = 'M6 9l6 6 6-6';
const D_PRINT = 'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z';
const D_DOWN = 'M12 3v12M7 10l5 5 5-5M4 21h16';
const D_FILTRO = 'M3 5h18l-7 8v6l-4 2v-8z';

type Modal =
  | { t: 'prov'; p?: Proveedor }
  | { t: 'compra'; c?: Compra; proveedorId?: string }
  | { t: 'pago'; c: Compra }
  | { t: 'detalle'; c: Compra }
  | null;

type Tab = 'compras' | 'proveedores' | 'resumen';
const PAGINA = 40;

export default function ProveedoresPanel() {
  const [datos, setDatos] = useState<DatosProveedores | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [menu, setMenu] = useState(false);

  // Filtros
  const [tab, setTab] = useState<Tab>('compras');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('todos');
  const [preset, setPreset] = useState<Preset | 'custom'>('todo');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [provF, setProvF] = useState('');
  const [cat, setCat] = useState('');
  const [metodo, setMetodo] = useState('');
  const [ordenC, setOrdenC] = useState('fecha_desc');
  const [ordenP, setOrdenP] = useState('nombre');
  const [limite, setLimite] = useState(PAGINA);
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set()); // escritorio (historial proveedor)
  const [abiertosM, setAbiertosM] = useState<Set<string>>(new Set()); // móvil (tarjetas)
  const [verFiltros, setVerFiltros] = useState(false); // móvil

  /* ───── Carga ───── */

  const cargar = useCallback(async (silencioso = false, conTienda = true) => {
    if (!silencioso) setCargando(true);
    try {
      const r = await fetch(`/api/proveedores${conTienda ? '' : '?tienda=0'}`, { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error([j.error, j.detalle].filter(Boolean).join(' — ') || 'Error al cargar.');
      setDatos((d) => ({ proveedores: j.proveedores, compras: j.compras, tienda: j.tienda ?? d?.tienda ?? null }));
      setActualizado(new Date());
      setError('');
    } catch (e) {
      if (!silencioso) setError(e instanceof Error ? e.message : 'Error al cargar.');
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cargar(true, false);
    }, 30000);
    return () => clearInterval(t);
  }, [cargar]);

  async function enviar(body: Record<string, unknown>): Promise<boolean> {
    setGuardando(true);
    setError('');
    try {
      const r = await fetch('/api/proveedores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error([j.error, j.detalle].filter(Boolean).join(' — ') || 'No se pudo guardar.');
      if (j.proveedores && j.compras) {
        setDatos((d) => ({ proveedores: j.proveedores, compras: j.compras, tienda: d?.tienda ?? null }));
        setActualizado(new Date());
      } else {
        await cargar(true, false);
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      return false;
    } finally {
      setGuardando(false);
    }
  }

  /* ───── Datos derivados ───── */

  const proveedores = useMemo(() => datos?.proveedores ?? [], [datos]);
  const compras = useMemo(() => datos?.compras ?? [], [datos]);
  const tienda: TiendaTicket | null = datos?.tienda ?? null;
  const provPorId = useMemo(() => new Map(proveedores.map((p) => [p.id, p])), [proveedores]);

  const stats = useMemo(() => {
    const m = new Map<string, StatsProv>();
    proveedores.forEach((p) => m.set(p.id, statsProveedor(p.id, compras)));
    return m;
  }, [proveedores, compras]);

  /** Compras con TODOS los filtros menos el estado (de aquí salen las tarjetas y el resumen) */
  const baseCompras = useMemo(() => {
    const t = q.trim().toLowerCase();
    return compras.filter((c) => {
      if (desde && c.fecha < desde) return false;
      if (hasta && c.fecha > hasta) return false;
      if (provF && c.proveedorId !== provF) return false;
      if (cat && provPorId.get(c.proveedorId)?.categoria !== cat) return false;
      if (metodo && !(c.metodo === metodo || c.pagos.some((p) => p.m === metodo))) return false;
      if (t) {
        const hay = `${c.id} ${c.proveedor} ${c.factura} ${c.concepto} ${c.nota} ${c.items.map((i) => i.d).join(' ')}`.toLowerCase();
        if (!hay.includes(t)) return false;
      }
      return true;
    });
  }, [compras, q, desde, hasta, provF, cat, metodo, provPorId]);

  const listaCompras = useMemo(() => {
    const l = baseCompras.filter((c) => {
      if (estado === 'todos') return true;
      if (estado === 'porpagar') return saldoDe(c) > 0;
      return estadoVisible(c) === estado;
    });
    const ord: Record<string, (a: Compra, b: Compra) => number> = {
      fecha_desc: (a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado),
      fecha_asc: (a, b) => (a.fecha + a.creado).localeCompare(b.fecha + b.creado),
      total_desc: (a, b) => b.total - a.total,
      saldo_desc: (a, b) => saldoDe(b) - saldoDe(a),
      vence_asc: (a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'),
    };
    return [...l].sort(ord[ordenC] ?? ord.fecha_desc);
  }, [baseCompras, estado, ordenC]);

  const listaProv = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = proveedores.filter((p) => {
      if (provF && p.id !== provF) return false;
      if (cat && p.categoria !== cat) return false;
      if (t && !`${p.nombre} ${p.nit} ${p.contacto} ${p.telefono} ${p.correo} ${p.producto} ${p.ciudad} ${p.categoria}`.toLowerCase().includes(t)) return false;
      const s = stats.get(p.id);
      if (estado === 'activo' || estado === 'inactivo') return p.estado === estado;
      if (estado === 'condeuda') return (s?.saldo ?? 0) > 0;
      if (estado === 'vencidas') return (s?.vencidas ?? 0) > 0;
      return true;
    });
    const ord: Record<string, (a: Proveedor, b: Proveedor) => number> = {
      nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
      deuda_desc: (a, b) => (stats.get(b.id)?.saldo ?? 0) - (stats.get(a.id)?.saldo ?? 0),
      total_desc: (a, b) => (stats.get(b.id)?.total ?? 0) - (stats.get(a.id)?.total ?? 0),
      ultima_desc: (a, b) => (stats.get(b.id)?.ultima ?? '').localeCompare(stats.get(a.id)?.ultima ?? ''),
    };
    return [...l].sort(ord[ordenP] ?? ord.nombre);
  }, [proveedores, q, provF, cat, estado, ordenP, stats]);

  // Tarjetas: en la pestaña Proveedores usan todo el historial; en las demás, los filtros activos
  const kpiCompras = tab === 'proveedores' ? compras : baseCompras;
  const kpi = useMemo(() => {
    const act = kpiCompras.filter((c) => c.estado !== 'anulada');
    return {
      activos: proveedores.filter((p) => p.estado === 'activo').length,
      comprado: act.reduce((s, c) => s + c.total, 0),
      porPagar: act.reduce((s, c) => s + (c.total - c.pagado), 0),
      nPorPagar: act.filter((c) => c.total - c.pagado > 0).length,
      vencidas: kpiCompras.filter(vencida).length,
    };
  }, [kpiCompras, proveedores]);

  useEffect(() => {
    setLimite(PAGINA);
  }, [tab, q, estado, desde, hasta, provF, cat, metodo, ordenC, ordenP]);

  const lista = tab === 'compras' ? listaCompras : listaProv;
  const hayFiltros = !!(q || desde || hasta || provF || cat || metodo || estado !== 'todos');
  const nFiltros = [desde || hasta, provF, cat, metodo, estado !== 'todos'].filter(Boolean).length;
  const filtrosTexto = [
    provF && `Proveedor: ${provPorId.get(provF)?.nombre ?? provF}`,
    cat && `Categoría: ${cat}`,
    metodo && `Método: ${metodo}`,
    estado !== 'todos' && tab === 'compras' && `Estado: ${estado}`,
    q && `Búsqueda: “${q}”`,
  ].filter(Boolean) as string[];

  /* ───── Acciones ───── */

  const aplicarPreset = (p: Preset) => {
    const r = rangoPreset(p);
    setPreset(p);
    setDesde(r.desde);
    setHasta(r.hasta);
  };
  const limpiar = () => {
    setQ(''); setEstado('todos'); setProvF(''); setCat(''); setMetodo(''); aplicarPreset('todo');
  };
  const irA = (t: Tab, e = 'todos') => {
    setTab(t);
    setEstado(e);
  };
  const alternar = (id: string) =>
    setAbiertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  const alternarM = (id: string) =>
    setAbiertosM((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });

  const comprasDe = (id: string) =>
    compras.filter((c) => c.proveedorId === id).sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado));

  const exportar = (que: 'compras' | 'items' | 'abonos' | 'proveedores') => {
    setMenu(false);
    const f = hoy();
    if (que === 'compras') descargarCSV(`compras_proveedores_${f}.csv`, csvCompras(listaCompras));
    if (que === 'items') descargarCSV(`compras_items_${f}.csv`, csvItems(listaCompras));
    if (que === 'abonos') descargarCSV(`compras_abonos_${f}.csv`, csvAbonos(listaCompras));
    if (que === 'proveedores') descargarCSV(`proveedores_${f}.csv`, csvProveedores(listaProv, compras));
  };
  const informe = () => {
    setMenu(false);
    imprimir(
      informeHTML({ rango: textoRango(desde, hasta), filtros: filtrosTexto, compras: listaCompras, proveedores, tienda }),
      980, 760,
    );
  };

  const eliminarCompra = async (c: Compra) => {
    if (confirm(`¿Eliminar la compra ${c.id}?`)) await enviar({ accion: 'eliminar_compra', id: c.id });
  };
  const eliminarProveedor = async (p: Proveedor) => {
    if (confirm(`¿Eliminar a ${p.nombre}?`)) await enviar({ accion: 'eliminar_proveedor', id: p.id });
  };
  const historialCSV = (p: Proveedor) =>
    descargarCSV(`historial_${p.nombre.replace(/\W+/g, '_')}_${hoy()}.csv`, csvCompras(compras.filter((c) => c.proveedorId === p.id)));

  const cantidad = lista.length;
  const nombreLista = tab === 'proveedores' ? (cantidad === 1 ? 'proveedor' : 'proveedores') : cantidad === 1 ? 'compra' : 'compras';

  const sumas = useMemo(() => {
    const a = listaCompras.filter((c) => c.estado !== 'anulada');
    return { total: a.reduce((s, c) => s + c.total, 0), pagado: a.reduce((s, c) => s + c.pagado, 0) };
  }, [listaCompras]);

  /* ───── Render ───── */

  return (
    <div className="pv">
      <div className="pv-cab">
        <div>
          <h1>Proveedores y compras</h1>
          <p>Proveedores, compras de mercancía, abonos y cuentas por pagar.</p>
        </div>
        <div className="pv-cab-acc">
          <button className="pv-btn" onClick={() => setModal({ t: 'prov' })}>+ Proveedor</button>
          <button className="pv-btn pri" onClick={() => setModal({ t: 'compra' })} disabled={!proveedores.length}>+ Compra</button>
        </div>
      </div>

      <div className="pv-kpis">
        <button className={`pv-kpi ${tab === 'proveedores' && estado === 'activo' ? 'on' : ''}`} onClick={() => irA('proveedores', 'activo')}>
          <small>Proveedores activos</small><b>{kpi.activos}</b><em>Ver solo estos</em>
        </button>
        <button className={`pv-kpi ${tab === 'compras' && estado === 'todos' ? 'on' : ''}`} onClick={() => irA('compras')}>
          <small>Total comprado{tab !== 'proveedores' && desde ? ' (período)' : ''}</small><b>{cop(kpi.comprado)}</b><em>Ver todas las compras</em>
        </button>
        <button className={`pv-kpi ${tab === 'compras' && estado === 'porpagar' ? 'on' : ''}`} onClick={() => irA('compras', 'porpagar')}>
          <small>Por pagar ({kpi.nPorPagar})</small><b>{cop(kpi.porPagar)}</b><em>Ver solo estas</em>
        </button>
        <button className={`pv-kpi ${tab === 'compras' && estado === 'vencida' ? 'on' : ''}`} onClick={() => irA('compras', 'vencida')}>
          <small>Compras vencidas</small><b>{kpi.vencidas}</b><em>Ver solo estas</em>
        </button>
      </div>

      {error && (
        <div className="pv-error">
          {error.split(' — ')[0]}
          {error.includes(' — ') && <small>{error.split(' — ').slice(1).join(' — ')}</small>}
        </div>
      )}

      <div className="pv-caja">
        <div className="pv-barra">
          <div>
            <b>{tab === 'resumen' ? `Resumen · ${baseCompras.length} compras` : `${cantidad} ${nombreLista}`}</b>
            {actualizado && <span className="pv-act">Actualizado {horaAhora(actualizado)}</span>}
          </div>
          <div className="pv-barra-acc">
            {tab !== 'proveedores' && (
              <button className="pv-btn" onClick={informe}><span className="pv-btn-i"><Ico d={D_PRINT} /></span>Informe PDF</button>
            )}
            <div className="pv-menu-caja">
              <button className="pv-btn" onClick={() => setMenu((m) => !m)}><span className="pv-btn-i"><Ico d={D_DOWN} /></span>Exportar</button>
              {menu && (
                <>
                  <div className="pv-menu-fondo" onClick={() => setMenu(false)} />
                  <div className="pv-menu">
                    <small>Excel (CSV) · según filtros actuales</small>
                    <button onClick={() => exportar('compras')}>Compras (resumen)</button>
                    <button onClick={() => exportar('items')}>Compras con detalle de ítems</button>
                    <button onClick={() => exportar('abonos')}>Abonos / pagos</button>
                    <button onClick={() => exportar('proveedores')}>Proveedores (con saldos)</button>
                    <small>PDF</small>
                    <button onClick={informe}>Informe de compras</button>
                  </div>
                </>
              )}
            </div>
            <button className="pv-ico" onClick={() => cargar()} title="Recargar" aria-label="Recargar" disabled={cargando}><Ico d={D_REF} /></button>
          </div>
        </div>

        <div className="pv-tabs">
          <button className={`pv-tab ${tab === 'compras' ? 'on' : ''}`} onClick={() => irA('compras')}>
            Compras<span className="pv-n">{compras.length}</span>
          </button>
          <button className={`pv-tab ${tab === 'proveedores' ? 'on' : ''}`} onClick={() => irA('proveedores')}>
            Proveedores<span className="pv-n">{proveedores.length}</span>
          </button>
          <button className={`pv-tab ${tab === 'resumen' ? 'on' : ''}`} onClick={() => irA('resumen')}>Resumen e informes</button>
        </div>

        {/* ───── Filtros ───── */}
        <div className={`pv-filtros ${verFiltros ? 'abierto' : ''}`}>
          <div className="pv-f-fila pv-f-busca">
            <input
              className="pv-inp pv-buscar"
              placeholder={tab === 'proveedores' ? 'Buscar por nombre, NIT, contacto, producto, ciudad…' : 'Buscar por proveedor, factura, concepto, ítem o CMP-…'}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className={`pv-btn pv-filtros-btn ${nFiltros ? 'pri' : ''}`} onClick={() => setVerFiltros((v) => !v)} aria-expanded={verFiltros}>
              <span className="pv-btn-i"><Ico d={D_FILTRO} /></span>Filtros{nFiltros > 0 && ` (${nFiltros})`}
            </button>
            {hayFiltros && <button className="pv-btn" onClick={limpiar}>Limpiar filtros</button>}
          </div>

          {tab !== 'proveedores' && (
            <div className="pv-f-fila">
              <div className="pv-chips">
                {PRESETS.map((p) => (
                  <button key={p.id} className={`pv-chipbtn ${preset === p.id ? 'on' : ''}`} onClick={() => aplicarPreset(p.id)}>{p.t}</button>
                ))}
              </div>
              <label className="pv-fecha">Desde
                <input type="date" className="pv-inp" value={desde} onChange={(e) => { setDesde(e.target.value); setPreset('custom'); }} />
              </label>
              <label className="pv-fecha">Hasta
                <input type="date" className="pv-inp" value={hasta} onChange={(e) => { setHasta(e.target.value); setPreset('custom'); }} />
              </label>
            </div>
          )}

          <div className="pv-f-fila">
            <select className="pv-inp pv-sel" value={provF} onChange={(e) => setProvF(e.target.value)}>
              <option value="">Todos los proveedores</option>
              {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            <select className="pv-inp pv-sel" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Todas las categorías</option>
              {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
            {tab !== 'proveedores' && (
              <select className="pv-inp pv-sel" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                <option value="">Cualquier método de pago</option>
                {METODOS.map((m) => <option key={m}>{m}</option>)}
              </select>
            )}
            {tab === 'compras' && (
              <>
                <select className="pv-inp pv-sel" value={estado} onChange={(e) => setEstado(e.target.value)}>
                  <option value="todos">Todos los estados</option>
                  <option value="porpagar">Por pagar</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="parcial">Con abono</option>
                  <option value="pagado">Pagada</option>
                  <option value="vencida">Vencida</option>
                  <option value="anulada">Anulada</option>
                </select>
                <select className="pv-inp pv-sel" value={ordenC} onChange={(e) => setOrdenC(e.target.value)}>
                  <option value="fecha_desc">Más recientes</option>
                  <option value="fecha_asc">Más antiguas</option>
                  <option value="total_desc">Mayor valor</option>
                  <option value="saldo_desc">Mayor saldo</option>
                  <option value="vence_asc">Vencen primero</option>
                </select>
              </>
            )}
            {tab === 'proveedores' && (
              <>
                <select className="pv-inp pv-sel" value={estado} onChange={(e) => setEstado(e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="activo">Activos</option>
                  <option value="inactivo">Inactivos</option>
                  <option value="condeuda">Con saldo por pagar</option>
                  <option value="vencidas">Con compras vencidas</option>
                </select>
                <select className="pv-inp pv-sel" value={ordenP} onChange={(e) => setOrdenP(e.target.value)}>
                  <option value="nombre">Nombre (A-Z)</option>
                  <option value="deuda_desc">Mayor deuda</option>
                  <option value="total_desc">Más comprado</option>
                  <option value="ultima_desc">Última compra</option>
                </select>
              </>
            )}
          </div>
        </div>

        {/* ───── Contenido ───── */}
        {cargando && !datos ? (
          <div className="pv-tabla"><div className="pv-vacio">Cargando…</div></div>
        ) : tab === 'resumen' ? (
          <ProveedoresResumen compras={baseCompras} proveedores={proveedores} />
        ) : tab === 'compras' ? (
          <>
            {/* ═══ ESCRITORIO: tabla ═══ */}
            <div className="pv-tabla pv-desk">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th><th>Proveedor</th><th>Detalle</th><th className="n">Total</th><th className="n">Pagado</th>
                    <th className="n">Saldo</th><th>Vence</th><th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {listaCompras.slice(0, limite).map((c) => {
                    const ev = estadoVisible(c);
                    return (
                      <tr key={c.id}>
                        <td>{fmtFecha(c.fecha)}</td>
                        <td><b>{c.proveedor}</b><span className="pv-chip">{c.id}</span></td>
                        <td>
                          {c.concepto || c.items[0]?.d || '—'}
                          <span className="pv-sub">{c.factura ? `Factura ${c.factura} · ` : ''}{c.items.length} ítem{c.items.length === 1 ? '' : 's'}</span>
                        </td>
                        <td className="n"><b>{cop(c.total)}</b></td>
                        <td className="n">{c.pagado > 0 ? cop(c.pagado) : '—'}</td>
                        <td className="n">{saldoDe(c) > 0 ? <b>{cop(saldoDe(c))}</b> : '—'}</td>
                        <td>
                          {c.vence ? fmtFecha(c.vence) : '—'}
                          {vencida(c) && <span className="pv-sub rojo">hace {diasVencida(c)} d</span>}
                        </td>
                        <td><span className={`pv-pill ${ev}`}>{ETIQUETA[ev]}</span></td>
                        <td>
                          <div className="pv-acc">
                            {saldoDe(c) > 0 && <button className="pv-btn" onClick={() => setModal({ t: 'pago', c })}>Abonar</button>}
                            <button className="pv-btn" onClick={() => setModal({ t: 'detalle', c })}>Ver detalles</button>
                            <button className="pv-ico" title="Ticket con QR" aria-label="Ticket" onClick={() => imprimir(ticketCompra(c, tienda, provPorId.get(c.proveedorId)))}><Ico d={D_PRINT} /></button>
                            {c.estado !== 'anulada' && (
                              <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'compra', c })}><Ico d={D_EDIT} /></button>
                            )}
                            <button className="pv-ico rojo" title="Eliminar" aria-label="Eliminar" onClick={() => eliminarCompra(c)}><Ico d={D_DEL} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!listaCompras.length && (
                    <tr><td colSpan={9} className="pv-vacio">{compras.length ? 'Ninguna compra coincide con los filtros.' : 'Aún no hay compras. Crea la primera con “+ Compra”.'}</td></tr>
                  )}
                </tbody>
                {listaCompras.length > 0 && (
                  <tfoot>
                    <tr>
                      <td colSpan={3}>Totales ({listaCompras.length}, sin anuladas)</td>
                      <td className="n">{cop(sumas.total)}</td>
                      <td className="n">{cop(sumas.pagado)}</td>
                      <td className="n">{cop(sumas.total - sumas.pagado)}</td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                )}
              </table>
              {listaCompras.length > limite && (
                <div className="pv-mas"><button className="pv-btn" onClick={() => setLimite((l) => l + PAGINA)}>Mostrar más ({listaCompras.length - limite} restantes)</button></div>
              )}
            </div>

            {/* ═══ MÓVIL: tarjetas colapsables ═══ */}
            <div className="pv-movil">
              {listaCompras.length > 0 && (
                <div className="pv-tot-m">
                  <div><small>Total</small><b>{cop(sumas.total)}</b></div>
                  <div><small>Pagado</small><b>{cop(sumas.pagado)}</b></div>
                  <div><small>Saldo</small><b>{cop(sumas.total - sumas.pagado)}</b></div>
                </div>
              )}
              <div className="pv-lista">
                {listaCompras.slice(0, limite).map((c) => {
                  const ev = estadoVisible(c);
                  const key = `c:${c.id}`;
                  const abierto = abiertosM.has(key);
                  return (
                    <article key={c.id} className={`pv-card ${abierto ? 'abierta' : ''}`}>
                      <button className="pv-card-cab" onClick={() => alternarM(key)} aria-expanded={abierto}>
                        <span className="pv-card-l">
                          <b>{c.proveedor}</b>
                          <span className="pv-sub">{fmtFecha(c.fecha)} · {c.id}</span>
                        </span>
                        <span className="pv-card-r">
                          <b>{cop(c.total)}</b>
                          <span className={`pv-pill ${ev}`}>{ETIQUETA[ev]}</span>
                        </span>
                        <span className={`pv-chev ${abierto ? 'on' : ''}`}><Ico d={D_CHEV} /></span>
                      </button>
                      {abierto && (
                        <div className="pv-card-cuerpo">
                          <p className="pv-card-txt">
                            {c.concepto || c.items[0]?.d || 'Sin concepto'}
                            <span className="pv-sub">{c.factura ? `Factura ${c.factura} · ` : ''}{c.items.length} ítem{c.items.length === 1 ? '' : 's'}</span>
                          </p>
                          <div className="pv-datos">
                            <div><small>Pagado</small><b>{c.pagado > 0 ? cop(c.pagado) : '—'}</b></div>
                            <div><small>Saldo</small><b>{saldoDe(c) > 0 ? cop(saldoDe(c)) : '—'}</b></div>
                            <div className="full">
                              <small>Vence</small>
                              <b>{c.vence ? fmtFecha(c.vence) : '—'}</b>
                              {vencida(c) && <span className="pv-sub rojo">Vencida hace {diasVencida(c)} d</span>}
                            </div>
                          </div>
                          <div className="pv-card-acc">
                            {saldoDe(c) > 0 && <button className="pv-btn pri" onClick={() => setModal({ t: 'pago', c })}>Abonar</button>}
                            <button className="pv-btn" onClick={() => setModal({ t: 'detalle', c })}>Ver detalles</button>
                            <button className="pv-ico" title="Ticket con QR" aria-label="Ticket" onClick={() => imprimir(ticketCompra(c, tienda, provPorId.get(c.proveedorId)))}><Ico d={D_PRINT} /></button>
                            {c.estado !== 'anulada' && (
                              <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'compra', c })}><Ico d={D_EDIT} /></button>
                            )}
                            <button className="pv-ico rojo" title="Eliminar" aria-label="Eliminar" onClick={() => eliminarCompra(c)}><Ico d={D_DEL} /></button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
                {!listaCompras.length && (
                  <div className="pv-vacio">{compras.length ? 'Ninguna compra coincide con los filtros.' : 'Aún no hay compras. Crea la primera con “+ Compra”.'}</div>
                )}
              </div>
              {listaCompras.length > limite && (
                <div className="pv-mas"><button className="pv-btn" onClick={() => setLimite((l) => l + PAGINA)}>Mostrar más ({listaCompras.length - limite} restantes)</button></div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* ═══ ESCRITORIO: tabla ═══ */}
            <div className="pv-tabla pv-desk">
              <table>
                <thead>
                  <tr>
                    <th>Proveedor</th><th>Contacto</th><th>Qué le compras</th><th>Condiciones</th><th className="n">Compras</th>
                    <th className="n">Total comprado</th><th className="n">Por pagar</th><th>Última compra</th><th>Estado</th>
                    <th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {listaProv.slice(0, limite).map((p) => {
                    const s = stats.get(p.id) ?? statsProveedor(p.id, compras);
                    const abierto = abiertos.has(p.id);
                    const wa = waLink(p);
                    return (
                      <Fragment key={p.id}>
                        <tr className={abierto ? 'pv-abierta' : ''}>
                          <td>
                            <button className="pv-desplegar" onClick={() => alternar(p.id)} aria-expanded={abierto} title="Ver historial de compras">
                              <span className={`pv-chev ${abierto ? 'on' : ''}`}><Ico d={D_CHEV} /></span>
                              <span>
                                <b>{p.nombre}</b>
                                <span className="pv-chip">{p.categoria}</span>
                                <span className="pv-sub">{p.nit ? `NIT ${p.nit}` : p.id}{p.ciudad && ` · ${p.ciudad}`}</span>
                              </span>
                            </button>
                          </td>
                          <td>{p.contacto || '—'}<span className="pv-sub">{[p.telefono, p.correo].filter(Boolean).join(' · ')}</span></td>
                          <td>{p.producto || '—'}</td>
                          <td>{p.condiciones === 'credito' ? `Crédito ${p.diasCredito} d` : 'Contado'}</td>
                          <td className="n">{s.n}</td>
                          <td className="n">{s.total > 0 ? cop(s.total) : '—'}</td>
                          <td className="n">{s.saldo > 0 ? <b>{cop(s.saldo)}</b> : '—'}{s.vencidas > 0 && <span className="pv-sub rojo">{s.vencidas} vencida{s.vencidas === 1 ? '' : 's'}</span>}</td>
                          <td>{s.ultima ? fmtFecha(s.ultima) : '—'}</td>
                          <td><span className={`pv-pill ${p.estado}`}>{ETIQUETA[p.estado]}</span></td>
                          <td>
                            <div className="pv-acc">
                              <button className="pv-btn" onClick={() => alternar(p.id)}>{abierto ? 'Ocultar historial' : 'Historial'}</button>
                              {wa && <a className="pv-ico wa" href={wa} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><Ico d={D_WA} /></a>}
                              <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'prov', p })}><Ico d={D_EDIT} /></button>
                              <button className="pv-ico rojo" title="Eliminar" aria-label="Eliminar" onClick={() => eliminarProveedor(p)}><Ico d={D_DEL} /></button>
                            </div>
                          </td>
                        </tr>
                        {abierto && (
                          <tr className="pv-hist-fila">
                            <td colSpan={10}>
                              <Historial
                                p={p}
                                s={s}
                                compras={comprasDe(p.id)}
                                onVer={(c) => setModal({ t: 'detalle', c })}
                                onAbonar={(c) => setModal({ t: 'pago', c })}
                                onTicket={(c) => imprimir(ticketCompra(c, tienda, p))}
                                onNueva={() => setModal({ t: 'compra', proveedorId: p.id })}
                                onEstadoCuenta={() => imprimir(estadoCuentaHTML(p, compras, tienda), 980, 760)}
                                onExportar={() => historialCSV(p)}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {!listaProv.length && (
                    <tr><td colSpan={10} className="pv-vacio">{proveedores.length ? 'Ningún proveedor coincide con los filtros.' : 'Aún no hay proveedores. Crea el primero con “+ Proveedor”.'}</td></tr>
                  )}
                </tbody>
              </table>
              {listaProv.length > limite && (
                <div className="pv-mas"><button className="pv-btn" onClick={() => setLimite((l) => l + PAGINA)}>Mostrar más ({listaProv.length - limite} restantes)</button></div>
              )}
            </div>

            {/* ═══ MÓVIL: tarjetas colapsables ═══ */}
            <div className="pv-movil">
              <div className="pv-lista">
                {listaProv.slice(0, limite).map((p) => {
                  const s = stats.get(p.id) ?? statsProveedor(p.id, compras);
                  const key = `p:${p.id}`;
                  const abierto = abiertosM.has(key);
                  const histKey = `h:${p.id}`;
                  const histAbierto = abiertosM.has(histKey);
                  const wa = waLink(p);
                  return (
                    <article key={p.id} className={`pv-card ${abierto ? 'abierta' : ''}`}>
                      <button className="pv-card-cab" onClick={() => alternarM(key)} aria-expanded={abierto}>
                        <span className="pv-card-l">
                          <b>{p.nombre}</b>
                          <span className="pv-sub">{p.categoria}{p.ciudad && ` · ${p.ciudad}`}</span>
                        </span>
                        <span className="pv-card-r">
                          {s.saldo > 0 ? <b>{cop(s.saldo)}</b> : <b className="pv-ok">Al día</b>}
                          <span className={`pv-pill ${p.estado}`}>{ETIQUETA[p.estado]}</span>
                        </span>
                        <span className={`pv-chev ${abierto ? 'on' : ''}`}><Ico d={D_CHEV} /></span>
                      </button>
                      {abierto && (
                        <div className="pv-card-cuerpo">
                          <div className="pv-datos">
                            <div className="full"><small>Contacto</small><b>{p.contacto || '—'}</b>{(p.telefono || p.correo) && <span className="pv-sub">{[p.telefono, p.correo].filter(Boolean).join(' · ')}</span>}</div>
                            <div className="full"><small>Qué le compras</small><b>{p.producto || '—'}</b></div>
                            <div><small>Condiciones</small><b>{p.condiciones === 'credito' ? `Crédito ${p.diasCredito} d` : 'Contado'}</b></div>
                            <div><small>NIT</small><b>{p.nit || '—'}</b></div>
                            <div><small>Compras</small><b>{s.n}</b></div>
                            <div><small>Última compra</small><b>{s.ultima ? fmtFecha(s.ultima) : '—'}</b></div>
                            <div><small>Total comprado</small><b>{s.total > 0 ? cop(s.total) : '—'}</b></div>
                            <div>
                              <small>Por pagar</small><b>{s.saldo > 0 ? cop(s.saldo) : '—'}</b>
                              {s.vencidas > 0 && <span className="pv-sub rojo">{s.vencidas} vencida{s.vencidas === 1 ? '' : 's'}</span>}
                            </div>
                          </div>
                          <div className="pv-card-acc">
                            <button className="pv-btn pri" onClick={() => alternarM(histKey)}>{histAbierto ? 'Ocultar historial' : 'Historial'}</button>
                            {wa && <a className="pv-ico wa" href={wa} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><Ico d={D_WA} /></a>}
                            <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'prov', p })}><Ico d={D_EDIT} /></button>
                            <button className="pv-ico rojo" title="Eliminar" aria-label="Eliminar" onClick={() => eliminarProveedor(p)}><Ico d={D_DEL} /></button>
                          </div>
                          {histAbierto && (
                            <HistorialMovil
                              p={p}
                              s={s}
                              compras={comprasDe(p.id)}
                              onVer={(c) => setModal({ t: 'detalle', c })}
                              onAbonar={(c) => setModal({ t: 'pago', c })}
                              onTicket={(c) => imprimir(ticketCompra(c, tienda, p))}
                              onNueva={() => setModal({ t: 'compra', proveedorId: p.id })}
                              onEstadoCuenta={() => imprimir(estadoCuentaHTML(p, compras, tienda), 980, 760)}
                              onExportar={() => historialCSV(p)}
                            />
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
                {!listaProv.length && (
                  <div className="pv-vacio">{proveedores.length ? 'Ningún proveedor coincide con los filtros.' : 'Aún no hay proveedores. Crea el primero con “+ Proveedor”.'}</div>
                )}
              </div>
              {listaProv.length > limite && (
                <div className="pv-mas"><button className="pv-btn" onClick={() => setLimite((l) => l + PAGINA)}>Mostrar más ({listaProv.length - limite} restantes)</button></div>
              )}
            </div>
          </>
        )}
      </div>

      {modal?.t === 'prov' && (
        <FormProveedor
          p={modal.p}
          guardando={guardando}
          onClose={() => setModal(null)}
          onSave={async (f) => {
            const ok = await enviar({ accion: modal.p ? 'editar_proveedor' : 'crear_proveedor', id: modal.p?.id, ...f });
            if (ok) setModal(null);
          }}
        />
      )}
      {modal?.t === 'compra' && (
        <FormCompra
          c={modal.c}
          proveedorId={modal.proveedorId}
          proveedores={proveedores.filter((p) => p.estado === 'activo' || p.id === modal.c?.proveedorId || p.id === modal.proveedorId)}
          guardando={guardando}
          onClose={() => setModal(null)}
          onSave={async (f) => {
            const ok = await enviar({ accion: modal.c ? 'editar_compra' : 'crear_compra', id: modal.c?.id, ...f });
            if (ok) setModal(null);
          }}
        />
      )}
      {modal?.t === 'pago' && (
        <FormPago
          c={modal.c}
          guardando={guardando}
          onClose={() => setModal(null)}
          onSave={async (f) => {
            const ok = await enviar({ accion: 'registrar_pago', id: modal.c.id, ...f });
            if (ok) setModal(null);
          }}
        />
      )}
      {modal?.t === 'detalle' && (
        <Detalle
          c={compras.find((x) => x.id === modal.c.id) ?? modal.c}
          proveedor={provPorId.get(modal.c.proveedorId) ?? null}
          tienda={tienda}
          onClose={() => setModal(null)}
          onEditar={(c) => setModal({ t: 'compra', c })}
          onAbonar={(c) => setModal({ t: 'pago', c })}
          onQuitarPago={(c, pagoId) => enviar({ accion: 'quitar_pago', id: c.id, pagoId })}
          onAnular={async (c) => { if (confirm('¿Anular esta compra?')) await enviar({ accion: 'anular_compra', id: c.id }); }}
        />
      )}
    </div>
  );
}

/* ───────────── Historial de compras de un proveedor (escritorio, tabla) ───────────── */

type HistProps = {
  p: Proveedor; s: StatsProv; compras: Compra[];
  onVer: (c: Compra) => void; onAbonar: (c: Compra) => void; onTicket: (c: Compra) => void;
  onNueva: () => void; onEstadoCuenta: () => void; onExportar: () => void;
};

function Historial({ p, s, compras, onVer, onAbonar, onTicket, onNueva, onEstadoCuenta, onExportar }: HistProps) {
  return (
    <div className="pv-hist">
      <div className="pv-hist-top">
        <div className="pv-mini">
          <div><small>Compras</small><b>{s.n}</b></div>
          <div><small>Total comprado</small><b>{cop(s.total)}</b></div>
          <div><small>Pagado</small><b>{cop(s.pagado)}</b></div>
          <div><small>Por pagar</small><b>{cop(s.saldo)}</b></div>
          <div><small>Compra promedio</small><b>{cop(s.promedio)}</b></div>
          <div><small>Última compra</small><b>{s.ultima ? fmtFecha(s.ultima) : '—'}</b></div>
        </div>
        <div className="pv-hist-acc">
          <button className="pv-btn pri" onClick={onNueva}>+ Compra a {p.nombre.split(' ')[0]}</button>
          <button className="pv-btn" onClick={onEstadoCuenta}>Estado de cuenta (PDF)</button>
          <button className="pv-btn" onClick={onExportar}>Exportar historial</button>
        </div>
      </div>
      {compras.length ? (
        <table className="pv-hist-tabla">
          <thead>
            <tr><th>Fecha</th><th>Compra</th><th>Factura</th><th>Concepto</th><th className="n">Total</th><th className="n">Pagado</th><th className="n">Saldo</th><th>Vence</th><th>Estado</th><th /></tr>
          </thead>
          <tbody>
            {compras.map((c) => {
              const ev = estadoVisible(c);
              return (
                <tr key={c.id}>
                  <td>{fmtFecha(c.fecha)}</td>
                  <td><span className="pv-chip" style={{ marginTop: 0 }}>{c.id}</span></td>
                  <td>{c.factura || '—'}</td>
                  <td>{c.concepto || c.items.map((i) => i.d).join(', ')}</td>
                  <td className="n">{cop(c.total)}</td>
                  <td className="n">{c.pagado > 0 ? cop(c.pagado) : '—'}</td>
                  <td className="n">{saldoDe(c) > 0 ? <b>{cop(saldoDe(c))}</b> : '—'}</td>
                  <td>{c.vence ? fmtFecha(c.vence) : '—'}</td>
                  <td><span className={`pv-pill ${ev}`}>{ETIQUETA[ev]}</span></td>
                  <td>
                    <div className="pv-acc">
                      {saldoDe(c) > 0 && <button className="pv-btn" onClick={() => onAbonar(c)}>Abonar</button>}
                      <button className="pv-btn" onClick={() => onVer(c)}>Ver</button>
                      <button className="pv-ico" title="Ticket con QR" aria-label="Ticket" onClick={() => onTicket(c)}><Ico d={D_PRINT} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="pv-vacio">Todavía no le has hecho compras a este proveedor.</div>
      )}
    </div>
  );
}

/* ───────────── Historial de un proveedor (móvil, tarjetas) ───────────── */

function HistorialMovil({ p, s, compras, onVer, onAbonar, onTicket, onNueva, onEstadoCuenta, onExportar }: HistProps) {
  return (
    <div className="pv-hm">
      <div className="pv-mini">
        <div><small>Pagado</small><b>{cop(s.pagado)}</b></div>
        <div><small>Por pagar</small><b>{cop(s.saldo)}</b></div>
        <div><small>Compra promedio</small><b>{cop(s.promedio)}</b></div>
        <div><small>Compras</small><b>{s.n}</b></div>
      </div>
      <div className="pv-card-acc">
        <button className="pv-btn pri" onClick={onNueva}>+ Compra a {p.nombre.split(' ')[0]}</button>
        <button className="pv-btn" onClick={onEstadoCuenta}>Estado de cuenta</button>
        <button className="pv-btn" onClick={onExportar}>Exportar</button>
      </div>

      {compras.length ? (
        <div className="pv-hm-lista">
          {compras.map((c) => {
            const ev = estadoVisible(c);
            return (
              <div key={c.id} className="pv-hm-fila">
                <div className="pv-hm-top">
                  <span>
                    <b>{fmtFecha(c.fecha)}</b>
                    <span className="pv-chip">{c.id}</span>
                  </span>
                  <span className={`pv-pill ${ev}`}>{ETIQUETA[ev]}</span>
                </div>
                <span className="pv-sub">{c.factura ? `Fact. ${c.factura} · ` : ''}{c.concepto || c.items.map((i) => i.d).join(', ')}</span>
                <div className="pv-hm-nums">
                  <div><small>Total</small><b>{cop(c.total)}</b></div>
                  <div><small>Pagado</small><b>{c.pagado > 0 ? cop(c.pagado) : '—'}</b></div>
                  <div><small>Saldo</small><b>{saldoDe(c) > 0 ? cop(saldoDe(c)) : '—'}</b></div>
                </div>
                {vencida(c) && <span className="pv-sub rojo">Vencida hace {diasVencida(c)} d</span>}
                <div className="pv-card-acc">
                  {saldoDe(c) > 0 && <button className="pv-btn" onClick={() => onAbonar(c)}>Abonar</button>}
                  <button className="pv-btn" onClick={() => onVer(c)}>Ver</button>
                  <button className="pv-ico" title="Ticket con QR" aria-label="Ticket" onClick={() => onTicket(c)}><Ico d={D_PRINT} /></button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pv-vacio">Todavía no le has hecho compras a este proveedor.</div>
      )}
    </div>
  );
}