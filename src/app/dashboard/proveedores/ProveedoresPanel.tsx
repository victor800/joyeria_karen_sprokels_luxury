// 📁 RUTA: src/app/dashboard/proveedores/ProveedoresPanel.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import './proveedores.css';
import {
  CATEGORIAS,
  METODOS,
  type Compra,
  type DatosProveedores,
  type Proveedor,
  type TiendaTicket,
} from '@/types/proveedor';

/* ───────────── Utilidades ───────────── */

const cop = (n: number) => n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const hora = (d: Date) => d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Bogota' });

const saldoDe = (c: Compra) => (c.estado === 'anulada' ? 0 : c.total - c.pagado);
const vencida = (c: Compra) => c.estado !== 'anulada' && saldoDe(c) > 0 && !!c.vence && c.vence < hoy();
const estadoVisible = (c: Compra) => (vencida(c) ? 'vencida' : c.estado);

/** WhatsApp: toma el contacto o el teléfono; si son 10 dígitos le antepone 57 */
function waLink(p: Proveedor): string | null {
  for (const raw of [p.contacto, p.telefono]) {
    const d = (raw || '').replace(/\D/g, '');
    if (d.length === 10 && d.startsWith('3')) return `https://wa.me/57${d}`;
    if (d.length === 12 && d.startsWith('57')) return `https://wa.me/${d}`;
  }
  return null;
}

function imprimirTicket(c: Compra, t: TiendaTicket | null) {
  const w = window.open('', '_blank', 'width=380,height=640');
  if (!w) return;
  const filas = c.items
    .map((i) => `<tr><td>${esc(i.d)}<br><small>${i.c} x ${cop(i.v)}</small></td><td style="text-align:right">${cop(Math.round(i.c * i.v))}</td></tr>`)
    .join('');
  w.document.write(`<html><head><title>${esc(c.id)}</title><style>
    body{font-family:monospace;width:72mm;margin:0 auto;padding:8px;font-size:12px}
    h1{font-size:14px;text-align:center;margin:4px 0} td{vertical-align:top;padding:2px 0}
    hr{border:0;border-top:1px dashed #000} .c{text-align:center}
  </style></head><body>
    ${t?.logo ? `<div class="c"><img src="${esc(t.logo)}" style="max-width:120px"/></div>` : ''}
    <h1>${esc(t?.nombre || 'Compra a proveedor')}</h1>
    <div class="c">${esc(t?.nit ? 'NIT ' + t.nit : '')}</div>
    <hr/><div>Compra: ${esc(c.id)}<br>Fecha: ${esc(c.fecha)}<br>Proveedor: ${esc(c.proveedor)}<br>${c.factura ? 'Factura: ' + esc(c.factura) + '<br>' : ''}</div>
    <hr/><table style="width:100%">${filas}</table><hr/>
    <div>Total: <b>${cop(c.total)}</b><br>Pagado: ${cop(c.pagado)}<br>Saldo: <b>${cop(saldoDe(c))}</b></div>
    ${t?.qr ? `<div class="c"><img src="${t.qr}" style="width:90px"/></div>` : ''}
    <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}

/* ───────────── Iconos ───────────── */

const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d={d} />
  </svg>
);
const D_EDIT = 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z';
const D_DEL = 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6';
const D_REF = 'M21 12a9 9 0 1 1-3-6.7M21 4v5h-5';
const D_WA = 'M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z';

/* ───────────── Panel ───────────── */

type Modal =
  | { t: 'prov'; p?: Proveedor }
  | { t: 'compra'; c?: Compra }
  | { t: 'pago'; c: Compra }
  | { t: 'detalle'; c: Compra }
  | null;

type Tab = 'compras' | 'proveedores';

export default function ProveedoresPanel() {
  const [datos, setDatos] = useState<DatosProveedores | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const [tab, setTab] = useState<Tab>('compras');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('todos');
  const [modal, setModal] = useState<Modal>(null);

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
    // Refresco automático cada 30 s (sin parpadeo) mientras la pestaña esté visible
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cargar(true, false);
    }, 30000);
    return () => clearInterval(t);
  }, [cargar]);

  /** Envía una acción; true si salió bien */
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
        await cargar(true, false); // guardado OK; solo falló la relectura
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      return false;
    } finally {
      setGuardando(false);
    }
  }

  const proveedores = datos?.proveedores ?? [];
  const compras = datos?.compras ?? [];

  const resumen = useMemo(() => {
    const activas = compras.filter((c) => c.estado !== 'anulada');
    return {
      activos: proveedores.filter((p) => p.estado === 'activo').length,
      comprado: activas.reduce((s, c) => s + c.total, 0),
      porPagar: activas.reduce((s, c) => s + (c.total - c.pagado), 0),
      nPorPagar: activas.filter((c) => c.total - c.pagado > 0).length,
      vencidas: compras.filter(vencida).length,
    };
  }, [proveedores, compras]);

  const porPagarProv = useMemo(() => {
    const m = new Map<string, number>();
    compras.forEach((c) => m.set(c.proveedorId, (m.get(c.proveedorId) ?? 0) + saldoDe(c)));
    return m;
  }, [compras]);

  const listaCompras = useMemo(() => {
    const t = q.trim().toLowerCase();
    return compras.filter((c) => {
      if (t && !`${c.id} ${c.proveedor} ${c.factura} ${c.concepto}`.toLowerCase().includes(t)) return false;
      if (estado === 'todos') return true;
      if (estado === 'porpagar') return saldoDe(c) > 0;
      return estadoVisible(c) === estado;
    });
  }, [compras, q, estado]);

  const listaProv = useMemo(() => {
    const t = q.trim().toLowerCase();
    return proveedores.filter((p) => {
      if (t && !`${p.nombre} ${p.nit} ${p.contacto} ${p.producto} ${p.ciudad} ${p.categoria}`.toLowerCase().includes(t)) return false;
      return estado === 'todos' || p.estado === estado;
    });
  }, [proveedores, q, estado]);

  const irA = (t: Tab, e = 'todos') => {
    setTab(t);
    setEstado(e);
    setQ('');
  };

  const n = tab === 'compras' ? listaCompras.length : listaProv.length;

  return (
    <div className="pv">
      <div className="pv-cab">
        <div>
          <h1>Proveedores y compras</h1>
          <p>Proveedores, compras de mercancía y cuentas por pagar.</p>
        </div>
        <div className="pv-cab-acc">
          <button className="pv-btn" onClick={() => setModal({ t: 'prov' })}>+ Proveedor</button>
          <button className="pv-btn pri" onClick={() => setModal({ t: 'compra' })} disabled={!proveedores.length}>
            + Compra
          </button>
        </div>
      </div>

      <div className="pv-kpis">
        <button className={`pv-kpi ${tab === 'proveedores' && estado === 'activo' ? 'on' : ''}`} onClick={() => irA('proveedores', 'activo')}>
          <small>Proveedores activos</small><b>{resumen.activos}</b><em>Ver solo estos</em>
        </button>
        <button className={`pv-kpi ${tab === 'compras' && estado === 'todos' ? 'on' : ''}`} onClick={() => irA('compras')}>
          <small>Total comprado</small><b>{cop(resumen.comprado)}</b><em>Ver todas las compras</em>
        </button>
        <button className={`pv-kpi ${estado === 'porpagar' ? 'on' : ''}`} onClick={() => irA('compras', 'porpagar')}>
          <small>Por pagar ({resumen.nPorPagar})</small><b>{cop(resumen.porPagar)}</b><em>Ver solo estas</em>
        </button>
        <button className={`pv-kpi ${estado === 'vencida' ? 'on' : ''}`} onClick={() => irA('compras', 'vencida')}>
          <small>Compras vencidas</small><b>{resumen.vencidas}</b><em>Ver solo estas</em>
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
            <b>{n} {tab === 'compras' ? (n === 1 ? 'compra' : 'compras') : n === 1 ? 'proveedor' : 'proveedores'}</b>
            {actualizado && <span className="pv-act">Actualizado {hora(actualizado)}</span>}
          </div>
          <button className="pv-ico" onClick={() => cargar()} title="Recargar" aria-label="Recargar" disabled={cargando}>
            <Ico d={D_REF} />
          </button>
        </div>

        <div className="pv-tabs">
          <button className={`pv-tab ${tab === 'compras' ? 'on' : ''}`} onClick={() => irA('compras')}>
            Compras<span className="pv-n">{compras.length}</span>
          </button>
          <button className={`pv-tab ${tab === 'proveedores' ? 'on' : ''}`} onClick={() => irA('proveedores')}>
            Proveedores<span className="pv-n">{proveedores.length}</span>
          </button>
        </div>

        <div className="pv-filtros">
          <input
            className="pv-inp"
            placeholder={tab === 'compras' ? 'Buscar por proveedor, factura, concepto o CMP-…' : 'Buscar por nombre, NIT, contacto o producto…'}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <span>Estado</span>
          <select className="pv-inp" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="todos">Todos ({n})</option>
            {tab === 'compras' ? (
              <>
                <option value="porpagar">Por pagar</option>
                <option value="pendiente">Pendiente</option>
                <option value="parcial">Con abono</option>
                <option value="pagado">Pagada</option>
                <option value="vencida">Vencida</option>
                <option value="anulada">Anulada</option>
              </>
            ) : (
              <>
                <option value="activo">Activos</option>
                <option value="inactivo">Inactivos</option>
              </>
            )}
          </select>
        </div>

        <div className="pv-tabla">
          {cargando && !datos ? (
            <div className="pv-vacio">Cargando…</div>
          ) : tab === 'compras' ? (
            <table>
              <thead>
                <tr>
                  <th>Proveedor</th><th>Detalle</th><th>Total</th><th>Saldo</th><th>Vence</th><th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {listaCompras.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{c.proveedor}</b>
                      <span className="pv-chip">{c.id}</span>
                      <span className="pv-sub">{c.fecha}</span>
                    </td>
                    <td>
                      {c.concepto || c.items[0]?.d || '—'}
                      <span className="pv-sub">{c.factura ? `Factura ${c.factura}` : `${c.items.length} ítem(s)`}</span>
                    </td>
                    <td><b>{cop(c.total)}</b></td>
                    <td>
                      {cop(saldoDe(c))}
                      {c.pagado > 0 && <span className="pv-sub">Pagado {cop(c.pagado)}</span>}
                    </td>
                    <td>{c.vence || '—'}</td>
                    <td><span className={`pv-pill ${estadoVisible(c)}`}>{estadoVisible(c)}</span></td>
                    <td>
                      <div className="pv-acc">
                        {saldoDe(c) > 0 && <button className="pv-btn" onClick={() => setModal({ t: 'pago', c })}>Abonar</button>}
                        <button className="pv-btn" onClick={() => setModal({ t: 'detalle', c })}>Ver detalles</button>
                        {c.estado !== 'anulada' && (
                          <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'compra', c })}><Ico d={D_EDIT} /></button>
                        )}
                        <button
                          className="pv-ico rojo"
                          title="Eliminar"
                          aria-label="Eliminar"
                          onClick={async () => {
                            if (confirm(`¿Eliminar la compra ${c.id}?`)) await enviar({ accion: 'eliminar_compra', id: c.id });
                          }}
                        >
                          <Ico d={D_DEL} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!listaCompras.length && (
                  <tr><td colSpan={7} className="pv-vacio">{compras.length ? 'Ninguna compra coincide con el filtro.' : 'Aún no hay compras. Crea la primera con “+ Compra”.'}</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Proveedor</th><th>Contacto</th><th>Qué le compras</th><th>Condiciones</th><th>Por pagar</th><th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {listaProv.map((p) => {
                  const wa = waLink(p);
                  const deuda = porPagarProv.get(p.id) ?? 0;
                  return (
                    <tr key={p.id}>
                      <td>
                        <b>{p.nombre}</b>
                        <span className="pv-chip">{p.categoria}</span>
                        <span className="pv-sub">{p.nit ? `NIT ${p.nit}` : p.id}{p.ciudad && ` · ${p.ciudad}`}</span>
                      </td>
                      <td>
                        {p.contacto || '—'}
                        <span className="pv-sub">{[p.telefono, p.correo].filter(Boolean).join(' · ')}</span>
                      </td>
                      <td>{p.producto || '—'}</td>
                      <td>{p.condiciones === 'credito' ? `Crédito ${p.diasCredito} d` : 'Contado'}</td>
                      <td>{deuda > 0 ? <b>{cop(deuda)}</b> : '—'}</td>
                      <td><span className={`pv-pill ${p.estado}`}>{p.estado}</span></td>
                      <td>
                        <div className="pv-acc">
                          <button className="pv-btn" onClick={() => { irA('compras', 'todos'); setQ(p.nombre); }}>Ver compras</button>
                          {wa && (
                            <a className="pv-ico wa" href={wa} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><Ico d={D_WA} /></a>
                          )}
                          <button className="pv-ico" title="Editar" aria-label="Editar" onClick={() => setModal({ t: 'prov', p })}><Ico d={D_EDIT} /></button>
                          <button
                            className="pv-ico rojo"
                            title="Eliminar"
                            aria-label="Eliminar"
                            onClick={async () => {
                              if (confirm(`¿Eliminar a ${p.nombre}?`)) await enviar({ accion: 'eliminar_proveedor', id: p.id });
                            }}
                          >
                            <Ico d={D_DEL} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!listaProv.length && (
                  <tr><td colSpan={7} className="pv-vacio">{proveedores.length ? 'Ningún proveedor coincide con el filtro.' : 'Aún no hay proveedores. Crea el primero con “+ Proveedor”.'}</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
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
          proveedores={proveedores.filter((p) => p.estado === 'activo' || p.id === modal.c?.proveedorId)}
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
          tienda={datos?.tienda ?? null}
          onClose={() => setModal(null)}
          onEditar={(c) => setModal({ t: 'compra', c })}
          onQuitarPago={(c, pagoId) => enviar({ accion: 'quitar_pago', id: c.id, pagoId })}
          onAnular={async (c) => {
            if (confirm('¿Anular esta compra?')) await enviar({ accion: 'anular_compra', id: c.id });
          }}
        />
      )}
    </div>
  );
}

/* ───────────── Ventanas y formularios ───────────── */

function Ventana({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="pv pv-fondo" onClick={onClose} style={{ padding: undefined }}>
      <div className="pv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pv-modal-cab">
          <h2>{titulo}</h2>
          <button className="pv-btn" onClick={onClose}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Campo({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={`pv-lbl ${full ? 'full' : ''}`}>
      {label}
      <div>{children}</div>
    </label>
  );
}

type Cambio = React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

function FormProveedor({
  p, guardando, onClose, onSave,
}: { p?: Proveedor; guardando: boolean; onClose: () => void; onSave: (f: Record<string, unknown>) => void }) {
  const [f, setF] = useState({
    nombre: p?.nombre ?? '', nit: p?.nit ?? '', contacto: p?.contacto ?? '', telefono: p?.telefono ?? '',
    correo: p?.correo ?? '', direccion: p?.direccion ?? '', ciudad: p?.ciudad ?? '',
    categoria: p?.categoria ?? 'Otro', producto: p?.producto ?? '', condiciones: p?.condiciones ?? 'contado',
    diasCredito: String(p?.diasCredito ?? 0), estado: p?.estado ?? 'activo', nota: p?.nota ?? '',
  });
  const set = (k: keyof typeof f) => (e: Cambio) => setF((s) => ({ ...s, [k]: e.target.value }));

  return (
    <Ventana titulo={p ? 'Editar proveedor' : 'Nuevo proveedor'} onClose={onClose}>
      <div className="pv-grid">
        <Campo label="Nombre *"><input className="pv-inp" value={f.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="NIT"><input className="pv-inp" value={f.nit} onChange={set('nit')} /></Campo>
        <Campo label="Persona de contacto / celular"><input className="pv-inp" value={f.contacto} onChange={set('contacto')} /></Campo>
        <Campo label="Teléfono"><input className="pv-inp" value={f.telefono} onChange={set('telefono')} /></Campo>
        <Campo label="Correo"><input className="pv-inp" value={f.correo} onChange={set('correo')} /></Campo>
        <Campo label="Ciudad"><input className="pv-inp" value={f.ciudad} onChange={set('ciudad')} /></Campo>
        <Campo label="Dirección"><input className="pv-inp" value={f.direccion} onChange={set('direccion')} /></Campo>
        <Campo label="Qué le compras"><input className="pv-inp" value={f.producto} onChange={set('producto')} /></Campo>
        <Campo label="Categoría">
          <select className="pv-inp" value={f.categoria} onChange={set('categoria')}>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Campo>
        <Campo label="Estado">
          <select className="pv-inp" value={f.estado} onChange={set('estado')}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </Campo>
        <Campo label="Condiciones">
          <select className="pv-inp" value={f.condiciones} onChange={set('condiciones')}>
            <option value="contado">Contado</option>
            <option value="credito">Crédito</option>
          </select>
        </Campo>
        {f.condiciones === 'credito' && (
          <Campo label="Días de crédito">
            <input className="pv-inp" inputMode="numeric" value={f.diasCredito} onChange={set('diasCredito')} />
          </Campo>
        )}
        <Campo label="Nota" full><textarea className="pv-inp" rows={2} value={f.nota} onChange={set('nota')} /></Campo>
      </div>
      <div className="pv-pie">
        <button className="pv-btn" onClick={onClose}>Cancelar</button>
        <button className="pv-btn pri" disabled={guardando || !f.nombre.trim()} onClick={() => onSave(f)}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Ventana>
  );
}

type ItemForm = { d: string; c: string; v: string };

function FormCompra({
  c, proveedores, guardando, onClose, onSave,
}: { c?: Compra; proveedores: Proveedor[]; guardando: boolean; onClose: () => void; onSave: (f: Record<string, unknown>) => void }) {
  const [f, setF] = useState({
    fecha: c?.fecha ?? hoy(), proveedorId: c?.proveedorId ?? proveedores[0]?.id ?? '', factura: c?.factura ?? '',
    concepto: c?.concepto ?? '', vence: c?.vence ?? '', metodo: c?.metodo || 'Efectivo', nota: c?.nota ?? '',
    pagoInicial: '',
  });
  const [items, setItems] = useState<ItemForm[]>(
    c?.items.map((i) => ({ d: i.d, c: String(i.c), v: String(i.v) })) ?? [{ d: '', c: '1', v: '' }],
  );
  const set = (k: keyof typeof f) => (e: Cambio) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setItem = (i: number, k: keyof ItemForm, v: string) =>
    setItems((arr) => arr.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const total = items.reduce((s, i) => {
    const cant = Number(i.c.replace(',', '.')) || 0;
    const val = Number(i.v.replace(/[^\d]/g, '')) || 0;
    return s + Math.round(cant * val);
  }, 0);

  return (
    <Ventana titulo={c ? `Editar compra ${c.id}` : 'Nueva compra'} onClose={onClose}>
      <div className="pv-grid">
        <Campo label="Proveedor">
          <select className="pv-inp" value={f.proveedorId} onChange={set('proveedorId')}>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo label="Fecha"><input type="date" className="pv-inp" value={f.fecha} onChange={set('fecha')} /></Campo>
        <Campo label="N° factura / remisión"><input className="pv-inp" value={f.factura} onChange={set('factura')} /></Campo>
        <Campo label="Vence (opcional)"><input type="date" className="pv-inp" value={f.vence} onChange={set('vence')} /></Campo>
        <Campo label="Concepto" full><input className="pv-inp" value={f.concepto} onChange={set('concepto')} /></Campo>
      </div>

      <div className="pv-lbl" style={{ marginTop: 16 }}>Ítems (cantidad admite decimales, ej. gramos)</div>
      <div className="pv-items">
        {items.map((it, i) => (
          <div key={i} className="pv-item">
            <input className="pv-inp" placeholder="Descripción" value={it.d} onChange={(e) => setItem(i, 'd', e.target.value)} />
            <input className="pv-inp" placeholder="Cant." value={it.c} onChange={(e) => setItem(i, 'c', e.target.value)} />
            <input className="pv-inp" placeholder="Valor unit." inputMode="numeric" value={it.v} onChange={(e) => setItem(i, 'v', e.target.value)} />
            <button className="pv-ico rojo" title="Quitar" onClick={() => setItems((a) => (a.length > 1 ? a.filter((_, j) => j !== i) : a))}>×</button>
          </div>
        ))}
        <div><button className="pv-btn" onClick={() => setItems((a) => [...a, { d: '', c: '1', v: '' }])}>+ Ítem</button></div>
      </div>
      <div className="pv-total">Total: {cop(total)}</div>

      {!c && (
        <div className="pv-grid" style={{ marginTop: 12 }}>
          <Campo label="Pago inicial (opcional)">
            <input className="pv-inp" inputMode="numeric" value={f.pagoInicial} onChange={set('pagoInicial')} />
          </Campo>
          <Campo label="Método de pago">
            <select className="pv-inp" value={f.metodo} onChange={set('metodo')}>
              {METODOS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Campo>
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        <Campo label="Nota"><textarea className="pv-inp" rows={2} value={f.nota} onChange={set('nota')} /></Campo>
      </div>

      <div className="pv-pie">
        <button className="pv-btn" onClick={onClose}>Cancelar</button>
        <button className="pv-btn pri" disabled={guardando || !f.proveedorId || total <= 0} onClick={() => onSave({ ...f, items })}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Ventana>
  );
}

function FormPago({
  c, guardando, onClose, onSave,
}: { c: Compra; guardando: boolean; onClose: () => void; onSave: (f: Record<string, unknown>) => void }) {
  const [f, setF] = useState({ v: String(saldoDe(c)), f: hoy(), m: 'Efectivo', n: '' });
  const set = (k: keyof typeof f) => (e: Cambio) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Ventana titulo={`Abonar a ${c.proveedor}`} onClose={onClose}>
      <p style={{ margin: '0 0 12px', fontSize: 13 }}>Saldo pendiente: <b>{cop(saldoDe(c))}</b></p>
      <div className="pv-grid">
        <Campo label="Valor"><input className="pv-inp" inputMode="numeric" value={f.v} onChange={set('v')} /></Campo>
        <Campo label="Fecha"><input type="date" className="pv-inp" value={f.f} onChange={set('f')} /></Campo>
        <Campo label="Método">
          <select className="pv-inp" value={f.m} onChange={set('m')}>
            {METODOS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Campo>
        <Campo label="Nota"><input className="pv-inp" value={f.n} onChange={set('n')} /></Campo>
      </div>
      <div className="pv-pie">
        <button className="pv-btn" onClick={onClose}>Cancelar</button>
        <button className="pv-btn pri" disabled={guardando} onClick={() => onSave(f)}>
          {guardando ? 'Guardando…' : 'Registrar abono'}
        </button>
      </div>
    </Ventana>
  );
}

function Detalle({
  c, tienda, onClose, onEditar, onQuitarPago, onAnular,
}: {
  c: Compra;
  tienda: TiendaTicket | null;
  onClose: () => void;
  onEditar: (c: Compra) => void;
  onQuitarPago: (c: Compra, pagoId: string) => void;
  onAnular: (c: Compra) => void;
}) {
  return (
    <Ventana titulo={`${c.id} · ${c.proveedor}`} onClose={onClose}>
      <div style={{ fontSize: 13, lineHeight: 1.7 }}>
        <span className={`pv-pill ${estadoVisible(c)}`}>{estadoVisible(c)}</span>{' '}
        Fecha {c.fecha}{c.vence && ` · Vence ${c.vence}`}
        {c.factura && <div>Factura: {c.factura}</div>}
        {c.concepto && <div>Concepto: {c.concepto}</div>}
        {c.nota && <div>Nota: {c.nota}</div>}
      </div>

      <div style={{ marginTop: 12 }}>
        {c.items.map((i, k) => (
          <div key={k} className="pv-fila">
            <span>{i.d}<span className="pv-sub">{i.c} × {cop(i.v)}</span></span>
            <b>{cop(Math.round(i.c * i.v))}</b>
          </div>
        ))}
      </div>
      <div className="pv-total">
        Total {cop(c.total)} · Pagado {cop(c.pagado)} · Saldo {cop(saldoDe(c))}
      </div>

      {c.pagos.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="pv-lbl">Abonos</div>
          {c.pagos.map((p) => (
            <div key={p.id} className="pv-fila">
              <span>{p.f} · {p.m}{p.n && ` · ${p.n}`}</span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <b>{cop(p.v)}</b>
                <button className="pv-btn" onClick={() => onQuitarPago(c, p.id)}>Quitar</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="pv-pie">
        <button className="pv-btn" onClick={() => imprimirTicket(c, tienda)}>Imprimir ticket</button>
        {c.estado !== 'anulada' && <button className="pv-btn" onClick={() => onEditar(c)}>Editar</button>}
        {c.estado !== 'anulada' && <button className="pv-btn" onClick={() => onAnular(c)}>Anular</button>}
      </div>
    </Ventana>
  );
}