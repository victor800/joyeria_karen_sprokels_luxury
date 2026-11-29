// 📁 RUTA: src/app/dashboard/proveedores/ProveedoresForms.tsx   (ARCHIVO NUEVO)
'use client';

import { useState, type ChangeEvent, type ReactNode } from 'react';
import { CATEGORIAS, METODOS, type Compra, type Proveedor, type TiendaTicket } from '@/types/proveedor';
import {
  cop, estadoVisible, ETIQUETA, fmtFecha, hoy, imprimir, saldoDe, ticketCompra, ticketPago, textoWaCompra, waLink,
} from '@/lib/proveedores-util';

type Cambio = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

export function Ventana({ titulo, onClose, children, ancho }: { titulo: string; onClose: () => void; children: ReactNode; ancho?: number }) {
  return (
    <div className="pv-fondo" onClick={onClose}>
      <div className="pv-modal" style={ancho ? { maxWidth: ancho } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="pv-modal-cab">
          <h2>{titulo}</h2>
          <button className="pv-btn" onClick={onClose}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Campo({ label, full, children }: { label: string; full?: boolean; children: ReactNode }) {
  return (
    <label className={`pv-lbl ${full ? 'full' : ''}`}>
      {label}
      <div>{children}</div>
    </label>
  );
}

/* ───────────── Proveedor ───────────── */

export function FormProveedor({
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
        <Campo label="Contacto / celular (para WhatsApp)"><input className="pv-inp" value={f.contacto} onChange={set('contacto')} /></Campo>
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

/* ───────────── Compra ───────────── */

type ItemForm = { d: string; c: string; v: string };

export function FormCompra({
  c, proveedorId, proveedores, guardando, onClose, onSave,
}: {
  c?: Compra; proveedorId?: string; proveedores: Proveedor[]; guardando: boolean;
  onClose: () => void; onSave: (f: Record<string, unknown>) => void;
}) {
  const [f, setF] = useState({
    fecha: c?.fecha ?? hoy(), proveedorId: c?.proveedorId ?? proveedorId ?? proveedores[0]?.id ?? '',
    factura: c?.factura ?? '', concepto: c?.concepto ?? '', vence: c?.vence ?? '', metodo: c?.metodo || 'Efectivo',
    nota: c?.nota ?? '', pagoInicial: '',
  });
  const [items, setItems] = useState<ItemForm[]>(
    c?.items.map((i) => ({ d: i.d, c: String(i.c), v: String(i.v) })) ?? [{ d: '', c: '1', v: '' }],
  );
  const set = (k: keyof typeof f) => (e: Cambio) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setItem = (i: number, k: keyof ItemForm, v: string) =>
    setItems((arr) => arr.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const sub = (i: ItemForm) => Math.round((Number(i.c.replace(',', '.')) || 0) * (Number(i.v.replace(/[^\d]/g, '')) || 0));
  const total = items.reduce((s, i) => s + sub(i), 0);
  const prov = proveedores.find((p) => p.id === f.proveedorId);

  return (
    <Ventana titulo={c ? `Editar compra ${c.id}` : 'Nueva compra'} onClose={onClose} ancho={760}>
      <div className="pv-grid">
        <Campo label="Proveedor">
          <select className="pv-inp" value={f.proveedorId} onChange={set('proveedorId')}>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo label="Fecha de la compra"><input type="date" className="pv-inp" value={f.fecha} onChange={set('fecha')} /></Campo>
        <Campo label="N° factura / remisión"><input className="pv-inp" value={f.factura} onChange={set('factura')} /></Campo>
        <Campo label="Vence (opcional)">
          <input type="date" className="pv-inp" value={f.vence} onChange={set('vence')} />
        </Campo>
        <Campo label="Concepto" full><input className="pv-inp" value={f.concepto} onChange={set('concepto')} /></Campo>
      </div>
      {prov?.condiciones === 'credito' && !f.vence && (
        <p className="pv-hint">Este proveedor da {prov.diasCredito} días de crédito: si dejas el vencimiento vacío se calcula solo.</p>
      )}

      <div className="pv-lbl" style={{ marginTop: 16 }}>Ítems (la cantidad admite decimales, ej. 3,5 g)</div>
      <div className="pv-items">
        {items.map((it, i) => (
          <div key={i} className="pv-item">
            <input className="pv-inp" placeholder="Descripción" value={it.d} onChange={(e) => setItem(i, 'd', e.target.value)} />
            <input className="pv-inp" placeholder="Cant." value={it.c} onChange={(e) => setItem(i, 'c', e.target.value)} />
            <input className="pv-inp" placeholder="Valor unit." inputMode="numeric" value={it.v} onChange={(e) => setItem(i, 'v', e.target.value)} />
            <span className="pv-sub-item">{cop(sub(it))}</span>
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
          {guardando ? 'Guardando…' : 'Guardar compra'}
        </button>
      </div>
    </Ventana>
  );
}

/* ───────────── Abono ───────────── */

export function FormPago({
  c, guardando, onClose, onSave,
}: { c: Compra; guardando: boolean; onClose: () => void; onSave: (f: Record<string, unknown>) => void }) {
  const [f, setF] = useState({ v: String(saldoDe(c)), f: hoy(), m: 'Efectivo', n: '' });
  const set = (k: keyof typeof f) => (e: Cambio) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Ventana titulo={`Abonar a ${c.proveedor}`} onClose={onClose} ancho={520}>
      <p className="pv-hint" style={{ marginTop: 0 }}>
        Compra {c.id} · Saldo pendiente <b>{cop(saldoDe(c))}</b>
      </p>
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

/* ───────────── Detalle de la compra ───────────── */

export function Detalle({
  c, proveedor, tienda, onClose, onEditar, onQuitarPago, onAnular, onAbonar,
}: {
  c: Compra;
  proveedor: Proveedor | null;
  tienda: TiendaTicket | null;
  onClose: () => void;
  onEditar: (c: Compra) => void;
  onQuitarPago: (c: Compra, pagoId: string) => void;
  onAnular: (c: Compra) => void;
  onAbonar: (c: Compra) => void;
}) {
  const wa = waLink(proveedor, textoWaCompra(c, tienda));
  const estado = estadoVisible(c);
  return (
    <Ventana titulo={`${c.id} · ${c.proveedor}`} onClose={onClose} ancho={720}>
      <div className="pv-det-cab">
        <span className={`pv-pill ${estado}`}>{ETIQUETA[estado]}</span>
        <span>Fecha {fmtFecha(c.fecha)}</span>
        {c.vence && <span>Vence {fmtFecha(c.vence)}</span>}
        {c.factura && <span>Factura {c.factura}</span>}
        {c.metodo && <span>Método {c.metodo}</span>}
      </div>
      {c.concepto && <p className="pv-hint">{c.concepto}</p>}
      {c.nota && <p className="pv-hint">Nota: {c.nota}</p>}

      <div style={{ marginTop: 12 }}>
        {c.items.map((i, k) => (
          <div key={k} className="pv-fila">
            <span>{i.d}<span className="pv-sub">{i.c} × {cop(i.v)}</span></span>
            <b>{cop(Math.round(i.c * i.v))}</b>
          </div>
        ))}
      </div>
      <div className="pv-totales">
        <span>Total <b>{cop(c.total)}</b></span>
        <span>Pagado <b>{cop(c.pagado)}</b></span>
        <span>Saldo <b>{cop(saldoDe(c))}</b></span>
      </div>

      {c.pagos.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="pv-lbl">Historial de abonos</div>
          {c.pagos.map((p) => (
            <div key={p.id} className="pv-fila">
              <span>{fmtFecha(p.f)} · {p.m}{p.n && ` · ${p.n}`}</span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <b>{cop(p.v)}</b>
                <button className="pv-btn" onClick={() => imprimir(ticketPago(c, p, tienda, proveedor))}>Comprobante</button>
                <button className="pv-btn" onClick={() => onQuitarPago(c, p.id)}>Quitar</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="pv-pie">
        {saldoDe(c) > 0 && <button className="pv-btn pri" onClick={() => onAbonar(c)}>Abonar</button>}
        <button className="pv-btn" onClick={() => imprimir(ticketCompra(c, tienda, proveedor))}>Ticket con QR</button>
        {wa && <a className="pv-btn" href={wa} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>}
        {c.estado !== 'anulada' && <button className="pv-btn" onClick={() => onEditar(c)}>Editar</button>}
        {c.estado !== 'anulada' && <button className="pv-btn" onClick={() => onAnular(c)}>Anular</button>}
      </div>
    </Ventana>
  );
}