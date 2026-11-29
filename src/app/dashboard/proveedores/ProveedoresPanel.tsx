// 📁 RUTA: src/app/dashboard/proveedores/ProveedoresPanel.tsx   (ARCHIVO NUEVO)
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CATEGORIAS,
  METODOS,
  type Compra,
  type DatosProveedores,
  type Proveedor,
  type TiendaTicket,
} from '@/types/proveedor';

const cop = (n: number) =>
  n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const input = 'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900';
const btn = 'rounded-lg px-3 py-2 text-sm font-medium';
const btnPri = `${btn} bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50`;
const btnSec = `${btn} border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100`;

type Modal =
  | { t: 'prov'; p?: Proveedor }
  | { t: 'compra'; c?: Compra }
  | { t: 'pago'; c: Compra }
  | { t: 'detalle'; c: Compra }
  | null;

function saldoDe(c: Compra) {
  return c.estado === 'anulada' ? 0 : c.total - c.pagado;
}
function vencida(c: Compra) {
  return c.estado !== 'anulada' && saldoDe(c) > 0 && !!c.vence && c.vence < hoy();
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

function Ventana({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose}>
      <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-5 text-neutral-900" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button className={btnSec} onClick={onClose}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export default function ProveedoresPanel() {
  const [datos, setDatos] = useState<DatosProveedores | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [tab, setTab] = useState<'compras' | 'proveedores'>('compras');
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<Modal>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const r = await fetch('/api/proveedores', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Error al cargar.');
      setDatos(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  /** Envía una acción; devuelve true si salió bien */
  async function enviar(body: Record<string, unknown>): Promise<boolean> {
    setGuardando(true);
    setError('');
    try {
      const r = await fetch('/api/proveedores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'No se pudo guardar.');
      setDatos((d) => ({ proveedores: j.proveedores, compras: j.compras, tienda: d?.tienda ?? null }));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
      return false;
    } finally {
      setGuardando(false);
    }
  }

  const resumen = useMemo(() => {
    const c = datos?.compras ?? [];
    const activas = c.filter((x) => x.estado !== 'anulada');
    return {
      comprado: activas.reduce((s, x) => s + x.total, 0),
      porPagar: activas.reduce((s, x) => s + (x.total - x.pagado), 0),
      vencidas: c.filter(vencida).length,
    };
  }, [datos]);

  const compras = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (datos?.compras ?? []).filter(
      (c) => !t || `${c.id} ${c.proveedor} ${c.factura} ${c.concepto}`.toLowerCase().includes(t),
    );
  }, [datos, q]);

  const proveedores = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (datos?.proveedores ?? []).filter(
      (p) => !t || `${p.nombre} ${p.nit} ${p.contacto} ${p.producto} ${p.ciudad}`.toLowerCase().includes(t),
    );
  }, [datos, q]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Proveedores y compras</h1>
        <div className="flex gap-2">
          <button className={btnSec} onClick={() => setModal({ t: 'prov' })}>+ Proveedor</button>
          <button className={btnPri} onClick={() => setModal({ t: 'compra' })} disabled={!datos?.proveedores.length}>
            + Compra
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Total comprado', cop(resumen.comprado)],
          ['Por pagar', cop(resumen.porPagar)],
          ['Compras vencidas', String(resumen.vencidas)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-neutral-200 bg-white p-4 text-neutral-900">
            <div className="text-xs text-neutral-500">{k}</div>
            <div className="text-xl font-semibold">{v}</div>
          </div>
        ))}
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        {(['compras', 'proveedores'] as const).map((t) => (
          <button key={t} className={tab === t ? btnPri : btnSec} onClick={() => setTab(t)}>
            {t === 'compras' ? 'Compras' : 'Proveedores'}
          </button>
        ))}
        <input className={`${input} max-w-xs`} placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={btnSec} onClick={cargar}>Recargar</button>
      </div>

      {cargando && !datos ? (
        <p className="text-sm text-neutral-500">Cargando…</p>
      ) : tab === 'compras' ? (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white text-neutral-900">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                {['Fecha', 'Proveedor', 'Factura', 'Total', 'Saldo', 'Estado', ''].map((h) => (
                  <th key={h} className="px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compras.map((c) => (
                <tr key={c.id} className="border-t border-neutral-100">
                  <td className="px-3 py-2">{c.fecha}</td>
                  <td className="px-3 py-2">{c.proveedor}</td>
                  <td className="px-3 py-2">{c.factura || '—'}</td>
                  <td className="px-3 py-2">{cop(c.total)}</td>
                  <td className="px-3 py-2">{cop(saldoDe(c))}</td>
                  <td className="px-3 py-2">{vencida(c) ? 'vencida' : c.estado}</td>
                  <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right">
                    <button className={btnSec} onClick={() => setModal({ t: 'detalle', c })}>Ver</button>
                    {c.estado !== 'anulada' && saldoDe(c) > 0 && (
                      <button className={btnSec} onClick={() => setModal({ t: 'pago', c })}>Abonar</button>
                    )}
                  </td>
                </tr>
              ))}
              {!compras.length && (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-neutral-500">Sin compras.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white text-neutral-900">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                {['Nombre', 'Categoría', 'Contacto', 'Condiciones', 'Estado', ''].map((h) => (
                  <th key={h} className="px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {proveedores.map((p) => (
                <tr key={p.id} className="border-t border-neutral-100">
                  <td className="px-3 py-2">{p.nombre}<div className="text-xs text-neutral-500">{p.nit}</div></td>
                  <td className="px-3 py-2">{p.categoria}</td>
                  <td className="px-3 py-2">{p.contacto}<div className="text-xs text-neutral-500">{p.telefono}</div></td>
                  <td className="px-3 py-2">{p.condiciones === 'credito' ? `Crédito ${p.diasCredito} d` : 'Contado'}</td>
                  <td className="px-3 py-2">{p.estado}</td>
                  <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right">
                    <button className={btnSec} onClick={() => setModal({ t: 'prov', p })}>Editar</button>
                    <button
                      className={btnSec}
                      onClick={async () => {
                        if (confirm(`¿Eliminar a ${p.nombre}?`)) await enviar({ accion: 'eliminar_proveedor', id: p.id });
                      }}
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
              {!proveedores.length && (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-neutral-500">Sin proveedores.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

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
      {modal?.t === 'compra' && datos && (
        <FormCompra
          c={modal.c}
          proveedores={datos.proveedores.filter((p) => p.estado === 'activo' || p.id === modal.c?.proveedorId)}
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
          c={datos?.compras.find((x) => x.id === modal.c.id) ?? modal.c}
          tienda={datos?.tienda ?? null}
          onClose={() => setModal(null)}
          onEditar={(c) => setModal({ t: 'compra', c })}
          onQuitarPago={(c, pagoId) => enviar({ accion: 'quitar_pago', id: c.id, pagoId })}
          onAnular={async (c) => {
            if (confirm('¿Anular esta compra?')) await enviar({ accion: 'anular_compra', id: c.id });
          }}
          onEliminar={async (c) => {
            if (confirm('¿Eliminar definitivamente esta compra?') && (await enviar({ accion: 'eliminar_compra', id: c.id }))) {
              setModal(null);
            }
          }}
        />
      )}
    </div>
  );
}

/* ───────────── Formularios ───────────── */

function FormProveedor({
  p, guardando, onClose, onSave,
}: {
  p?: Proveedor;
  guardando: boolean;
  onClose: () => void;
  onSave: (f: Record<string, unknown>) => void;
}) {
  const [f, setF] = useState({
    nombre: p?.nombre ?? '', nit: p?.nit ?? '', contacto: p?.contacto ?? '', telefono: p?.telefono ?? '',
    correo: p?.correo ?? '', direccion: p?.direccion ?? '', ciudad: p?.ciudad ?? '',
    categoria: p?.categoria ?? 'Otro', producto: p?.producto ?? '', condiciones: p?.condiciones ?? 'contado',
    diasCredito: String(p?.diasCredito ?? 0), estado: p?.estado ?? 'activo', nota: p?.nota ?? '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));

  return (
    <Ventana titulo={p ? 'Editar proveedor' : 'Nuevo proveedor'} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Nombre *"><input className={input} value={f.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="NIT"><input className={input} value={f.nit} onChange={set('nit')} /></Campo>
        <Campo label="Contacto"><input className={input} value={f.contacto} onChange={set('contacto')} /></Campo>
        <Campo label="Teléfono"><input className={input} value={f.telefono} onChange={set('telefono')} /></Campo>
        <Campo label="Correo"><input className={input} value={f.correo} onChange={set('correo')} /></Campo>
        <Campo label="Ciudad"><input className={input} value={f.ciudad} onChange={set('ciudad')} /></Campo>
        <Campo label="Dirección"><input className={input} value={f.direccion} onChange={set('direccion')} /></Campo>
        <Campo label="Qué le compras"><input className={input} value={f.producto} onChange={set('producto')} /></Campo>
        <Campo label="Categoría">
          <select className={input} value={f.categoria} onChange={set('categoria')}>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Campo>
        <Campo label="Estado">
          <select className={input} value={f.estado} onChange={set('estado')}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </Campo>
        <Campo label="Condiciones">
          <select className={input} value={f.condiciones} onChange={set('condiciones')}>
            <option value="contado">Contado</option>
            <option value="credito">Crédito</option>
          </select>
        </Campo>
        {f.condiciones === 'credito' && (
          <Campo label="Días de crédito">
            <input className={input} inputMode="numeric" value={f.diasCredito} onChange={set('diasCredito')} />
          </Campo>
        )}
        <div className="sm:col-span-2">
          <Campo label="Nota"><textarea className={input} rows={2} value={f.nota} onChange={set('nota')} /></Campo>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className={btnSec} onClick={onClose}>Cancelar</button>
        <button className={btnPri} disabled={guardando || !f.nombre.trim()} onClick={() => onSave(f)}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Ventana>
  );
}

type ItemForm = { d: string; c: string; v: string };

function FormCompra({
  c, proveedores, guardando, onClose, onSave,
}: {
  c?: Compra;
  proveedores: Proveedor[];
  guardando: boolean;
  onClose: () => void;
  onSave: (f: Record<string, unknown>) => void;
}) {
  const [f, setF] = useState({
    fecha: c?.fecha ?? hoy(), proveedorId: c?.proveedorId ?? proveedores[0]?.id ?? '', factura: c?.factura ?? '',
    concepto: c?.concepto ?? '', vence: c?.vence ?? '', metodo: c?.metodo ?? 'Efectivo', nota: c?.nota ?? '',
    pagoInicial: '',
  });
  const [items, setItems] = useState<ItemForm[]>(
    c?.items.map((i) => ({ d: i.d, c: String(i.c), v: String(i.v) })) ?? [{ d: '', c: '1', v: '' }],
  );
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));
  const setItem = (i: number, k: keyof ItemForm, v: string) =>
    setItems((arr) => arr.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const total = items.reduce((s, i) => {
    const cant = Number(i.c.replace(',', '.')) || 0;
    const val = Number(i.v.replace(/[^\d]/g, '')) || 0;
    return s + Math.round(cant * val);
  }, 0);

  return (
    <Ventana titulo={c ? `Editar compra ${c.id}` : 'Nueva compra'} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Proveedor">
          <select className={input} value={f.proveedorId} onChange={set('proveedorId')}>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo label="Fecha"><input type="date" className={input} value={f.fecha} onChange={set('fecha')} /></Campo>
        <Campo label="N° factura / remisión"><input className={input} value={f.factura} onChange={set('factura')} /></Campo>
        <Campo label="Vence (opcional)"><input type="date" className={input} value={f.vence} onChange={set('vence')} /></Campo>
        <div className="sm:col-span-2">
          <Campo label="Concepto"><input className={input} value={f.concepto} onChange={set('concepto')} /></Campo>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="text-xs font-medium text-neutral-600">Ítems</div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_70px_110px_32px] gap-2">
            <input className={input} placeholder="Descripción" value={it.d} onChange={(e) => setItem(i, 'd', e.target.value)} />
            <input className={input} placeholder="Cant." value={it.c} onChange={(e) => setItem(i, 'c', e.target.value)} />
            <input className={input} placeholder="Valor unit." value={it.v} onChange={(e) => setItem(i, 'v', e.target.value)} />
            <button
              className={btnSec}
              onClick={() => setItems((a) => (a.length > 1 ? a.filter((_, j) => j !== i) : a))}
            >
              ×
            </button>
          </div>
        ))}
        <button className={btnSec} onClick={() => setItems((a) => [...a, { d: '', c: '1', v: '' }])}>+ Ítem</button>
        <div className="text-right text-sm font-semibold">Total: {cop(total)}</div>
      </div>

      {!c && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Campo label="Pago inicial (opcional)">
            <input className={input} inputMode="numeric" value={f.pagoInicial} onChange={set('pagoInicial')} />
          </Campo>
          <Campo label="Método">
            <select className={input} value={f.metodo} onChange={set('metodo')}>
              {METODOS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Campo>
        </div>
      )}
      <div className="mt-3">
        <Campo label="Nota"><textarea className={input} rows={2} value={f.nota} onChange={set('nota')} /></Campo>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button className={btnSec} onClick={onClose}>Cancelar</button>
        <button className={btnPri} disabled={guardando || !f.proveedorId || total <= 0} onClick={() => onSave({ ...f, items })}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Ventana>
  );
}

function FormPago({
  c, guardando, onClose, onSave,
}: {
  c: Compra;
  guardando: boolean;
  onClose: () => void;
  onSave: (f: Record<string, unknown>) => void;
}) {
  const [f, setF] = useState({ v: String(saldoDe(c)), f: hoy(), m: 'Efectivo', n: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Ventana titulo={`Abonar a ${c.proveedor}`} onClose={onClose}>
      <p className="mb-3 text-sm text-neutral-600">Saldo pendiente: <b>{cop(saldoDe(c))}</b></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Valor"><input className={input} inputMode="numeric" value={f.v} onChange={set('v')} /></Campo>
        <Campo label="Fecha"><input type="date" className={input} value={f.f} onChange={set('f')} /></Campo>
        <Campo label="Método">
          <select className={input} value={f.m} onChange={set('m')}>
            {METODOS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Campo>
        <Campo label="Nota"><input className={input} value={f.n} onChange={set('n')} /></Campo>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className={btnSec} onClick={onClose}>Cancelar</button>
        <button className={btnPri} disabled={guardando} onClick={() => onSave(f)}>
          {guardando ? 'Guardando…' : 'Registrar abono'}
        </button>
      </div>
    </Ventana>
  );
}

function Detalle({
  c, tienda, onClose, onEditar, onQuitarPago, onAnular, onEliminar,
}: {
  c: Compra;
  tienda: TiendaTicket | null;
  onClose: () => void;
  onEditar: (c: Compra) => void;
  onQuitarPago: (c: Compra, pagoId: string) => void;
  onAnular: (c: Compra) => void;
  onEliminar: (c: Compra) => void;
}) {
  return (
    <Ventana titulo={`${c.id} · ${c.proveedor}`} onClose={onClose}>
      <div className="space-y-1 text-sm">
        <div>Fecha: {c.fecha} {c.vence && `· Vence: ${c.vence}`} · Estado: <b>{c.estado}</b></div>
        {c.factura && <div>Factura: {c.factura}</div>}
        {c.concepto && <div>Concepto: {c.concepto}</div>}
      </div>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {c.items.map((i, k) => (
            <tr key={k} className="border-t border-neutral-100">
              <td className="py-1">{i.d}</td>
              <td className="py-1 text-right">{i.c} × {cop(i.v)}</td>
              <td className="py-1 text-right">{cop(Math.round(i.c * i.v))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 text-right text-sm">
        Total {cop(c.total)} · Pagado {cop(c.pagado)} · <b>Saldo {cop(saldoDe(c))}</b>
      </div>

      {c.pagos.length > 0 && (
        <div className="mt-3">
          <div className="text-xs font-medium text-neutral-600">Abonos</div>
          {c.pagos.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-t border-neutral-100 py-1 text-sm">
              <span>{p.f} · {p.m}{p.n && ` · ${p.n}`}</span>
              <span className="flex items-center gap-2">
                {cop(p.v)}
                <button className={btnSec} onClick={() => onQuitarPago(c, p.id)}>Quitar</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button className={btnSec} onClick={() => imprimirTicket(c, tienda)}>Ticket</button>
        {c.estado !== 'anulada' && <button className={btnSec} onClick={() => onEditar(c)}>Editar</button>}
        {c.estado !== 'anulada' && <button className={btnSec} onClick={() => onAnular(c)}>Anular</button>}
        <button className={btnSec} onClick={() => onEliminar(c)}>Eliminar</button>
      </div>
    </Ventana>
  );
}