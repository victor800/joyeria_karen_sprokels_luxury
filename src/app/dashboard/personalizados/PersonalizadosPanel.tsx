// 📁 RUTA: src/app/dashboard/personalizados/PersonalizadosPanel.tsx
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Personalizado } from '@/lib/personalizados';
import {
  desbloquearAudio,
  sonarCampana,
  permisoAvisos,
  pedirPermisoAvisos,
  notificar,
  type PermisoAviso,
} from '@/lib/avisos';

/** Cada cuánto se consulta la hoja */
const INTERVALO_MS = 25_000;

const ESTADOS: { v: string; l: string }[] = [
  { v: 'nuevo', l: 'Nuevo' },
  { v: 'en_diseno', l: 'En diseño' },
  { v: 'cotizado', l: 'Cotizado' },
  { v: 'en_fabricacion', l: 'En fabricación' },
  { v: 'listo', l: 'Listo para entrega' },
  { v: 'entregado', l: 'Entregado' },
];

const CLASES: { v: string; l: string }[] = [
  { v: 'personalizado', l: 'Joya a medida' },
  { v: 'taller', l: 'Taller' },
  { v: 'reparacion', l: 'Reparación' },
  { v: 'general', l: 'Cotización general' },
];

const MODOS: Record<string, string> = {
  tienda: 'La lleva a la tienda',
  domicilio: 'Recoger a domicilio',
  envio: 'La envía por mensajería',
};

const etiqueta = (v: string) => ESTADOS.find((e) => e.v === v)?.l ?? v;
const etiquetaClase = (v: string) => CLASES.find((c) => c.v === v)?.l ?? 'Joya a medida';

const cop = (n: string) => (n ? `$${Number(n).toLocaleString('es-CO')}` : '—');

const fechaCorta = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fechaLarga = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
};

const horaCorta = (d: Date) => d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Quita el prefijo "Taller · " / "Reparación · " para mostrar solo el servicio */
const sinPrefijo = (tipo: string) => tipo.replace(/^(Taller|Reparación|Cotización general)( · )?/, '');

/** Link de WhatsApp al CLIENTE con mensaje de cotización ya escrito */
function waCliente(p: Personalizado) {
  const t = p.telefono.length === 10 ? `57${p.telefono}` : p.telefono;
  const serv = sinPrefijo(p.tipo);
  const que =
    p.clase === 'taller'
      ? `reparación en el taller${serv ? ` (${serv})` : ''}`
      : p.clase === 'reparacion'
        ? `reparación${serv ? ` (${serv})` : ''}`
        : p.clase === 'general'
          ? 'cotización'
          : `${p.tipo || 'joya'}${p.quilate ? ` en oro ${p.quilate}` : ''}`;
  const msg = [
    `Hola ${p.cliente} 👋`,
    `Te escribimos por tu solicitud de *${que}* (ref. ${p.id.toUpperCase()}).`,
    p.clase === 'taller' || p.clase === 'reparacion'
      ? 'Ya revisamos tu pieza y te compartimos el diagnóstico y la cotización:'
      : 'Ya revisamos tu pedido y te compartimos la cotización:',
  ].join('\n');
  return `https://wa.me/${t}?text=${encodeURIComponent(msg)}`;
}

export default function PersonalizadosPanel({ tienda }: { tienda?: string }) {
  const [rows, setRows] = useState<Personalizado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [clase, setClase] = useState('todas');
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<Personalizado | null>(null);
  const [cambiando, setCambiando] = useState<string>(''); // id que se está actualizando
  const [nuevos, setNuevos] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<{ n: number; texto: string } | null>(null);
  const [ultima, setUltima] = useState<Date | null>(null);
  const [sesionVencida, setSesionVencida] = useState(false);
  const [permiso, setPermiso] = useState<PermisoAviso>('default');

  const conocidos = useRef<Set<string> | null>(null); // ids ya vistos (null = primera carga)
  const enCurso = useRef(false);
  const ocupado = useRef(false);
  ocupado.current = !!cambiando;

  /* Estado del permiso + desbloquear audio en el primer clic */
  useEffect(() => {
    setPermiso(permisoAvisos());
    const primerToque = () => desbloquearAudio();
    window.addEventListener('pointerdown', primerToque, { once: true });
    window.addEventListener('keydown', primerToque, { once: true });
    return () => {
      window.removeEventListener('pointerdown', primerToque);
      window.removeEventListener('keydown', primerToque);
    };
  }, []);

  const avisarLlegada = useCallback((llegaron: Personalizado[]) => {
    const n = llegaron.length;
    const p = llegaron[0];
    const origen = p.clase === 'taller' ? '🔧 Taller' : etiquetaClase(p.clase);
    const que = p.tipo ? ` · ${sinPrefijo(p.tipo)}` : '';
    const texto = n === 1 ? `${origen} — ${p.cliente}${que}` : `${p.cliente} y ${n - 1} más`;

    setAviso((prev) => ({ n: (prev?.n ?? 0) + n, texto }));
    sonarCampana();
    notificar(
      n === 1 ? (p.clase === 'taller' ? '🔧 Nueva solicitud del taller' : '💍 Nueva cotización') : `💍 ${n} nuevas cotizaciones`,
      n === 1 ? `${p.cliente}${que}\n${p.idea.split('\n')[0].slice(0, 90)}` : texto,
    );
  }, []);

  const cargar = useCallback(async (silencioso = false) => {
    if (enCurso.current) return;
    enCurso.current = true;
    if (!silencioso) setActualizando(true);
    try {
      const r = await fetch(`/api/personalizados${tienda ? `?tienda=${encodeURIComponent(tienda)}` : ''}`, { cache: 'no-store' });
      if (r.status === 401) {
        setSesionVencida(true);
        throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      }
      if (!r.ok) throw new Error('No se pudieron cargar los encargos.');
      const data = (await r.json()) as Personalizado[];

      // Detectar solicitudes que no estaban en la carga anterior
      if (conocidos.current) {
        const llegaron = data.filter((p) => !conocidos.current!.has(p.id));
        if (llegaron.length) {
          setNuevos((prev) => new Set([...prev, ...llegaron.map((p) => p.id)]));
          avisarLlegada(llegaron);
        }
      }
      conocidos.current = new Set(data.map((p) => p.id));

      setRows(data);
      setUltima(new Date());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los encargos.');
    } finally {
      enCurso.current = false;
      setCargando(false);
      setActualizando(false);
    }
  }, [tienda, avisarLlegada]);

  /* Carga inicial + refresco automático (también en segundo plano, para que lleguen las notificaciones) */
  useEffect(() => {
    cargar();
    if (sesionVencida) return;
    const id = window.setInterval(() => {
      if (!ocupado.current) cargar(true);
    }, INTERVALO_MS);
    const alVolver = () => {
      if (document.visibilityState === 'visible' && !ocupado.current) cargar(true);
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [cargar, sesionVencida]);

  /* Contador de nuevas en el título de la pestaña */
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = nuevos.size ? `(${nuevos.size}) ${base}` : base;
  }, [nuevos]);

  async function activarAvisos() {
    desbloquearAudio();
    const p = await pedirPermisoAvisos();
    setPermiso(p);
    if (p === 'granted') {
      sonarCampana();
      notificar('🔔 Avisos activados', 'Te avisaremos aquí cuando llegue una cotización nueva.');
    }
  }

  const marcarVisto = (id: string) =>
    setNuevos((prev) => {
      if (!prev.has(id)) return prev;
      const n = new Set(prev);
      n.delete(id);
      return n;
    });

  const verNuevas = () => {
    setAviso(null);
    setFiltro('todos');
    setClase('todas');
    setBusca('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function guardar(id: string, cambios: Partial<Personalizado>) {
    setCambiando(id);
    setError('');
    try {
      const r = await fetch('/api/personalizados', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...cambios }),
      });
      if (r.status === 401) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      if (!r.ok) throw new Error('No se pudo guardar el cambio.');
      setRows((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
      setSel((s) => (s && s.id === id ? { ...s, ...cambios } : s));
      marcarVisto(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el cambio.');
    } finally {
      setCambiando('');
    }
  }

  const abrir = (p: Personalizado) => {
    marcarVisto(p.id);
    setSel(p);
  };

  const cuenta = (e: string) => rows.filter((r) => r.estado === e).length;
  const cuentaClase = (c: string) => rows.filter((r) => (r.clase || 'personalizado') === c).length;

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return rows.filter((p) => {
      if (filtro !== 'todos' && p.estado !== filtro) return false;
      if (clase !== 'todas' && (p.clase || 'personalizado') !== clase) return false;
      if (!q) return true;
      return [p.cliente, p.idea, p.tipo, p.telefono, p.id, p.correo].some((x) => (x ?? '').toLowerCase().includes(q));
    });
  }, [rows, filtro, clase, busca]);

  return (
    <div className="pzd">
      <style>{CSS}</style>

      {aviso && (
        <div className="pzd-aviso" role="status">
          <span className="pzd-aviso-ico" aria-hidden>💍</span>
          <span className="pzd-aviso-tx">
            <b>{aviso.n === 1 ? 'Nueva solicitud' : `${aviso.n} nuevas solicitudes`}</b>
            <small>{aviso.texto}</small>
          </span>
          <button type="button" onClick={verNuevas}>Ver</button>
          <button type="button" className="x" onClick={() => setAviso(null)} aria-label="Cerrar aviso">×</button>
        </div>
      )}

      <div className="pzd-kpis">
        <div><small>Nuevos</small><b>{cuenta('nuevo')}</b></div>
        <div><small>En diseño</small><b>{cuenta('en_diseno')}</b></div>
        <div><small>En fabricación</small><b>{cuenta('en_fabricacion')}</b></div>
        <div><small>Listos para entrega</small><b>{cuenta('listo')}</b></div>
      </div>

      <div className="pzd-sync">
        <span className={`pzd-punto ${sesionVencida ? 'off' : ''}`} aria-hidden />
        <span>
          {sesionVencida
            ? 'Actualización detenida'
            : ultima
              ? `Actualizado ${horaCorta(ultima)} · se refresca cada ${INTERVALO_MS / 1000} s`
              : 'Conectando…'}
        </span>
        <button type="button" onClick={() => cargar()} disabled={actualizando}>
          {actualizando ? 'Actualizando…' : 'Actualizar'}
        </button>
        {permiso === 'default' && (
          <button type="button" className="pzd-activar" onClick={activarAvisos}>🔔 Activar avisos</button>
        )}
        {permiso === 'granted' && <span className="pzd-ok">🔔 Avisos activados</span>}
        {permiso === 'denied' && <span className="pzd-off">Avisos bloqueados: actívalos en el candado de la barra de direcciones</span>}
        <button type="button" onClick={() => { desbloquearAudio(); sonarCampana(); }}>Probar sonido</button>
      </div>

      <div className="pzd-barra">
        <div className="pzd-filtros" role="group" aria-label="Filtrar por tipo de solicitud">
          <button className={clase === 'todas' ? 'on' : ''} onClick={() => setClase('todas')}>Todas las solicitudes ({rows.length})</button>
          {CLASES.map((c) => (
            <button key={c.v} className={clase === c.v ? 'on' : ''} onClick={() => setClase(c.v)}>
              {c.l} ({cuentaClase(c.v)})
            </button>
          ))}
        </div>
        <input className="pzd-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, teléfono, idea, TAL-…" aria-label="Buscar encargos" />
      </div>

      <div className="pzd-filtros" role="group" aria-label="Filtrar por estado">
        <button className={filtro === 'todos' ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos los estados</button>
        {ESTADOS.map((e) => (
          <button key={e.v} className={filtro === e.v ? 'on' : ''} onClick={() => setFiltro(e.v)}>
            {e.l} ({cuenta(e.v)})
          </button>
        ))}
      </div>

      {error && <p className="pzd-error" role="alert">{error}</p>}

      <div className="pzd-wrap">
        <table>
          <thead>
            <tr>
              <th>Foto</th>
              <th>Cliente</th>
              <th>Descripción</th>
              <th>Quilataje</th>
              <th>Anticipo</th>
              <th>Entrega estimada</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={8} className="pzd-vacio">Cargando encargos…</td></tr>
            )}
            {!cargando && !lista.length && (
              <tr><td colSpan={8} className="pzd-vacio">{rows.length ? 'Ningún encargo coincide con el filtro.' : 'Aún no hay encargos. Aparecerán aquí cuando un cliente use el formulario, el taller o el botón de cotizar de la web.'}</td></tr>
            )}
            {lista.map((p) => (
              <tr key={p.id} className={nuevos.has(p.id) ? 'pzd-nueva' : ''}>
                <td>
                  {p.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-foto" onClick={() => abrir(p)} />
                  ) : (
                    <span className="pzd-nofoto" aria-label="Sin foto">—</span>
                  )}
                </td>
                <td>
                  <b>{p.cliente}</b>
                  {nuevos.has(p.id) && <span className="pzd-badge">Nueva</span>}
                  <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>
                    {etiquetaClase(p.clase)}{p.clase === 'taller' ? ` · ${p.id.toUpperCase()}` : ''}
                  </span>
                  <small>{fechaCorta(p.fecha)}{p.tipo ? ` · ${sinPrefijo(p.tipo)}` : ''}</small>
                  {p.telefono && <small>{p.telefono}</small>}
                </td>
                <td className="pzd-desc" title={p.idea}>
                  {p.idea}
                  {p.nota && <small className="pzd-nota">Nota: {p.nota}</small>}
                </td>
                <td>{p.quilate || '—'}</td>
                <td>{cop(p.anticipo)}</td>
                <td>{p.entrega || '—'}</td>
                <td>
                  <select
                    value={p.estado}
                    disabled={cambiando === p.id}
                    onChange={(e) => guardar(p.id, { estado: e.target.value })}
                    aria-label={`Estado de ${p.cliente}`}
                  >
                    {ESTADOS.map((e) => <option key={e.v} value={e.v}>{e.l}</option>)}
                  </select>
                </td>
                <td>
                  <div className="pzd-acc">
                    <button type="button" onClick={() => abrir(p)}>Ver detalles</button>
                    {p.telefono && (
                      <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" onClick={() => marcarVisto(p.id)}>WhatsApp</a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sel && (
        <Detalle
          key={sel.id}
          p={sel}
          guardando={cambiando === sel.id}
          onCerrar={() => setSel(null)}
          onGuardar={(c) => guardar(sel.id, c)}
        />
      )}
    </div>
  );
}

/* ───────────────────────── Detalle (modal) ───────────────────────── */
function Detalle({
  p,
  guardando,
  onCerrar,
  onGuardar,
}: {
  p: Personalizado;
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (c: Partial<Personalizado>) => void;
}) {
  const [nota, setNota] = useState(p.nota);
  const [anticipo, setAnticipo] = useState(p.anticipo);
  const [entrega, setEntrega] = useState(p.entrega);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  const sinCambios = nota === p.nota && anticipo === p.anticipo && entrega === p.entrega;
  const esTaller = p.clase === 'taller' || p.clase === 'reparacion';

  return (
    <div className="pzd-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Encargo de ${p.cliente}`}>
      <div className="pzd-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pzd-x" onClick={onCerrar} aria-label="Cerrar">×</button>

        <h3>{p.cliente} <small>#{p.id.toUpperCase()}</small></h3>
        <p className="pzd-meta">
          <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>{etiquetaClase(p.clase)}</span>{' '}
          Recibido {fechaLarga(p.fecha)}
          {p.tipo ? ` · ${sinPrefijo(p.tipo)}` : ''}
          {p.quilate ? ` · Oro ${p.quilate}` : ''}
          {p.presupuesto ? ` · Presupuesto: ${p.presupuesto}` : ''}
        </p>
        <p className="pzd-estado">Estado: <b>{etiqueta(p.estado)}</b></p>

        {p.foto && (
          <a href={p.foto} target="_blank" rel="noopener noreferrer" title="Abrir la foto completa">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-big" />
          </a>
        )}

        <p className="pzd-idea"><b>{esTaller ? 'Pieza y daño:' : 'Lo que pide el cliente:'}</b> {p.idea}</p>

        <div className="pzd-contacto">
          {p.telefono && <p>WhatsApp: <b>{p.telefono}</b></p>}
          {p.correo && <p>Correo: <b>{p.correo}</b></p>}
          {p.modo_entrega && <p>Entrega de la pieza: <b>{MODOS[p.modo_entrega] ?? p.modo_entrega}</b></p>}
          {p.direccion && <p>Dirección: <b>{p.direccion}</b></p>}
        </div>

        <label>
          Nota interna
          <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={1000}
            placeholder={esTaller ? 'Diagnóstico, valor final, observaciones…' : 'Medidas, acuerdos, detalles de fabricación…'} />
        </label>

        <div className="pzd-fila">
          <label>
            Anticipo (COP)
            <input value={anticipo} onChange={(e) => setAnticipo(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ej: 500000" />
          </label>
          <label>
            Entrega estimada
            <input type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />
          </label>
        </div>

        <div className="pzd-btns">
          <button type="button" className="pri" disabled={guardando || sinCambios} onClick={() => onGuardar({ nota, anticipo, entrega })}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          {p.telefono && (
            <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer">Cotizar por WhatsApp</a>
          )}
        </div>
      </div>
    </div>
  );
}

const CSS = `
.pzd { display: grid; gap: 16px; }
.pzd-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.pzd-kpis div { padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(224,183,63,.3); background: rgba(15,95,59,.22); }
.pzd-kpis small { display: block; font-size: 11.5px; letter-spacing: .06em; opacity: .75; }
.pzd-kpis b { font-size: 28px; font-weight: 600; }

/* Aviso de nuevas */
.pzd-aviso { position: sticky; top: 12px; z-index: 30; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px;
  background: linear-gradient(135deg, #0f5f3b, #0b4a2e); color: #f4efdc; border: 1px solid #e0b73f; box-shadow: 0 14px 34px rgba(0,0,0,.35); animation: pzd-in .4s cubic-bezier(.2,.7,.2,1) both; }
.pzd-aviso-ico { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 50%; font-size: 20px; background: rgba(224,183,63,.18); animation: pzd-campana 1.6s ease-in-out 2; }
.pzd-aviso-tx { flex: 1; display: grid; gap: 2px; min-width: 0; }
.pzd-aviso-tx b { font-size: 14.5px; color: #f0d680; }
.pzd-aviso-tx small { font-size: 12.5px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pzd-aviso button { padding: 8px 18px; border-radius: 99px; border: 0; background: linear-gradient(135deg, #f0d680, #e0b73f); color: #1c1608; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.pzd-aviso button.x { padding: 0; width: 30px; height: 30px; background: none; color: #f4efdc; font-size: 22px; line-height: 1; font-weight: 400; }
@keyframes pzd-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
@keyframes pzd-campana { 0%, 100% { transform: rotate(0); } 15% { transform: rotate(14deg); } 30% { transform: rotate(-10deg); } 45% { transform: rotate(6deg); } 60% { transform: rotate(-3deg); } }

/* Estado de sincronización */
.pzd-sync { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.pzd-sync > span:not(.pzd-punto) { opacity: .85; }
.pzd-sync button { padding: 6px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12px; cursor: pointer; }
.pzd-sync button:disabled { opacity: .5; cursor: progress; }
.pzd-sync .pzd-activar { background: #e0b73f; border-color: #e0b73f; color: #1c1608; font-weight: 700; }
.pzd-sync .pzd-ok { color: #2e9e5e; font-weight: 600; }
.pzd-sync .pzd-off { color: #a3261c; font-size: 12px; }
.pzd-punto { width: 8px; height: 8px; border-radius: 50%; background: #2ecc71; box-shadow: 0 0 0 0 rgba(46,204,113,.6); animation: pzd-pulso 2s infinite; }
.pzd-punto.off { background: #a3261c; animation: none; }
@keyframes pzd-pulso { 0% { box-shadow: 0 0 0 0 rgba(46,204,113,.55); } 70% { box-shadow: 0 0 0 8px rgba(46,204,113,0); } 100% { box-shadow: 0 0 0 0 rgba(46,204,113,0); } }

.pzd-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.pzd-filtros { display: flex; flex-wrap: wrap; gap: 8px; }
.pzd-filtros button { padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.4); background: none; color: inherit; cursor: pointer; font: inherit; font-size: 12.5px; }
.pzd-filtros button.on { background: #e0b73f; color: #1c1608; border-color: #e0b73f; font-weight: 600; }
.pzd-busca { min-width: 240px; padding: 9px 14px; border-radius: 99px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 16px; }

.pzd-error { margin: 0; padding: 10px 14px; border-radius: 10px; background: rgba(163,38,28,.12); color: #a3261c; font-size: 13px; font-weight: 600; }

.pzd-wrap { overflow-x: auto; border-radius: 14px; border: 1px solid rgba(224,183,63,.25); }
.pzd table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pzd th { text-align: left; padding: 12px; font-size: 11.5px; font-weight: 600; letter-spacing: .04em; opacity: .75; white-space: nowrap; }
.pzd td { padding: 10px 12px; border-top: 1px solid rgba(224,183,63,.15); vertical-align: middle; }
.pzd td small { display: block; opacity: .65; font-size: 11.5px; }
.pzd .pzd-desc { max-width: 280px; white-space: pre-line; }
.pzd .pzd-nota { margin-top: 4px; font-style: italic; }
.pzd-foto { display: block; width: 56px; height: 56px; object-fit: cover; border-radius: 10px; cursor: pointer; border: 1px solid rgba(224,183,63,.4); }
.pzd-nofoto { opacity: .4; }
.pzd-vacio { text-align: center; padding: 32px !important; opacity: .65; }

/* Fila nueva */
.pzd tr.pzd-nueva td { background: rgba(224,183,63,.14); animation: pzd-brillo 2.4s ease-in-out 2; }
.pzd tr.pzd-nueva td:first-child { box-shadow: inset 4px 0 0 #e0b73f; }
@keyframes pzd-brillo { 0%, 100% { background: rgba(224,183,63,.14); } 50% { background: rgba(224,183,63,.3); } }
.pzd-badge { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #1c1608; background: #e0b73f; vertical-align: middle; }

.pzd-tag { display: inline-block; margin: 3px 0 2px; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 600; border: 1px solid rgba(224,183,63,.5); color: #8a6d1f; background: rgba(224,183,63,.12); }
.pzd-tag.c-taller { color: #9a5b1e; border-color: rgba(154,91,30,.5); background: rgba(154,91,30,.12); }
.pzd-tag.c-reparacion { color: #1d5d8a; border-color: rgba(29,93,138,.45); background: rgba(29,93,138,.1); }
.pzd-tag.c-general { color: #5d6f68; border-color: rgba(93,111,104,.45); background: rgba(93,111,104,.1); }
.pzd td .pzd-tag { display: block; width: fit-content; opacity: 1; font-size: 11px; }

.pzd select, .pzd input, .pzd textarea { padding: 8px 10px; border-radius: 10px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 13px; }
.pzd select:disabled { opacity: .6; }

.pzd-acc { display: flex; gap: 8px; white-space: nowrap; }
.pzd-acc button, .pzd-btns button, .pzd a.wa { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; text-decoration: none; line-height: 1.2; }
.pzd a.wa { background: #25d366; border-color: #25d366; color: #07240f; font-weight: 700; }
.pzd-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; }
.pzd-btns button:disabled { opacity: .5; cursor: not-allowed; }
.pzd button:focus-visible, .pzd a:focus-visible, .pzd select:focus-visible, .pzd input:focus-visible, .pzd textarea:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

/* Modal */
.pzd-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.pzd-card { position: relative; width: min(560px, 100%); max-height: 90vh; overflow: auto; padding: 24px; border-radius: 18px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.45); }
.pzd-card h3 { margin: 0; font-size: 20px; padding-right: 30px; }
.pzd-card h3 small { font-size: 12px; font-weight: 400; opacity: .5; }
.pzd-card p { margin: 0; }
.pzd-meta { font-size: 12.5px; color: #6b7a72; }
.pzd-estado { font-size: 13px; }
.pzd-idea { font-size: 14px; line-height: 1.5; white-space: pre-line; }
.pzd-contacto { display: grid; gap: 4px; padding: 10px 12px; border-radius: 12px; background: #f6f2e4; font-size: 13px; }
.pzd-big { display: block; width: 100%; max-height: 320px; object-fit: contain; border-radius: 12px; background: #f3eedb; }
.pzd-card label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; color: #4f6159; }
.pzd-card label input, .pzd-card label textarea { width: 100%; font-weight: 400; font-size: 16px; }
.pzd-fila { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pzd-btns { display: flex; gap: 10px; flex-wrap: wrap; }
.pzd-x { position: absolute; top: 8px; right: 12px; width: 36px; height: 36px; border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #4f6159; }

@media (max-width: 900px) {
  .pzd-kpis { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 700px) {
  .pzd-fila { grid-template-columns: 1fr; }
  .pzd-busca { width: 100%; min-width: 0; }
  .pzd-aviso { top: 8px; }
}
@media (prefers-reduced-motion: reduce) { .pzd-aviso, .pzd-aviso-ico, .pzd-punto, .pzd tr.pzd-nueva td { animation: none; } }
`;