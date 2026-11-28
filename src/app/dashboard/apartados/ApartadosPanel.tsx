// 📁 RUTA: src/app/dashboard/apartados/ApartadosPanel.tsx   (ARCHIVO NUEVO)
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Apartado } from '@/lib/apartados';
import {
  desbloquearAudio,
  sonarCampana,
  permisoAvisos,
  pedirPermisoAvisos,
  notificar,
  type PermisoAviso,
} from '@/lib/avisos';

const INTERVALO_MS = 25_000;
const PROTEGER_MS = 90_000;
const TAMANOS = [10, 20, 50];

const ESTADOS: { v: string; l: string }[] = [
  { v: 'solicitado', l: 'Por confirmar' },
  { v: 'activo', l: 'Separado' },
  { v: 'entregado', l: 'Entregado' },
  { v: 'cancelado', l: 'Cancelado' },
];
const ETIQ: Record<string, string> = { ...Object.fromEntries(ESTADOS.map((e) => [e.v, e.l])), vencido: 'Vencido' };

/* ───────── utilidades ───────── */
const num = (s: string) => Number(s) || 0;
const cop = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
const hoyISO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const esFecha = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const diasHasta = (iso: string) =>
  esFecha(iso) ? Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${hoyISO()}T12:00:00Z`)) / 86400000) : NaN;
const fechaVence = (iso: string) =>
  esFecha(iso)
    ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '—';
const fechaCorta = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
};
const horaCorta = (d: Date) => d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const saldo = (p: Apartado) => Math.max(0, num(p.total) - num(p.abonado));
const vigente = (p: Apartado) => p.estado === 'solicitado' || p.estado === 'activo';
const efectivo = (p: Apartado) => (vigente(p) && diasHasta(p.vence) < 0 ? 'vencido' : p.estado);
const pctAbono = (p: Apartado) => (num(p.total) > 0 ? Math.min(100, Math.round((num(p.abonado) / num(p.total)) * 100)) : 0);

function textoVence(p: Apartado) {
  if (!vigente(p)) return fechaVence(p.vence);
  const d = diasHasta(p.vence);
  if (isNaN(d)) return '—';
  if (d < 0) return `Vencido hace ${-d} ${-d === 1 ? 'día' : 'días'}`;
  if (d === 0) return 'Vence hoy';
  return `Vence en ${d} ${d === 1 ? 'día' : 'días'}`;
}

/** WhatsApp al CLIENTE con el resumen de su apartado */
function waCliente(p: Apartado) {
  const t = p.telefono.length === 10 ? `57${p.telefono}` : p.telefono;
  const msg = [
    `Hola ${p.cliente} 👋`,
    `Te escribimos por tu apartado de *${p.pieza}${p.tamano ? ` (${p.tamano})` : ''}* (ref. ${p.id.toUpperCase()}).`,
    `Valor: ${cop(num(p.total))} · Abonado: ${cop(num(p.abonado))} · Saldo: ${cop(saldo(p))}`,
    `Tu pieza queda separada hasta el ${fechaVence(p.vence)}.`,
  ].join('\n');
  return `https://wa.me/${t}?text=${encodeURIComponent(msg)}`;
}

/* ───────── piezas pequeñas ───────── */
function Abono({ p }: { p: Apartado }) {
  const pct = pctAbono(p);
  return (
    <div className="apz-prog" title={`Abonado ${pct}%`}>
      <div className="apz-prog-bar"><i className={pct >= 100 ? 'full' : ''} style={{ width: `${pct}%` }} /></div>
      <span>{pct}%</span>
    </div>
  );
}

function ChipVence({ p }: { p: Apartado }) {
  const e = efectivo(p);
  const d = diasHasta(p.vence);
  const cls = e === 'vencido' ? 'rojo' : vigente(p) && d <= 5 ? 'ambar' : '';
  return <span className={`apz-vence ${cls}`}>{textoVence(p)}</span>;
}

function SelectorEstado({ p, ocupado, onCambiar }: { p: Apartado; ocupado: boolean; onCambiar: (e: string) => void }) {
  return (
    <span className="apz-sel">
      <select value={p.estado} disabled={ocupado} onChange={(e) => onCambiar(e.target.value)} aria-label={`Estado de ${p.cliente}`}>
        {ESTADOS.map((e) => <option key={e.v} value={e.v}>{e.l}</option>)}
      </select>
      {ocupado && (<><i className="apz-spin" aria-hidden /><small>Actualizando…</small></>)}
    </span>
  );
}

function Seccion({ titulo, abierto = true, children }: { titulo: string; abierto?: boolean; children: ReactNode }) {
  return (
    <details className="apz-sec" open={abierto}>
      <summary>{titulo}</summary>
      <div className="apz-sec-body">{children}</div>
    </details>
  );
}

/* ───────── panel principal ───────── */
export default function ApartadosPanel({ tienda }: { tienda?: string }) {
  const [rows, setRows] = useState<Apartado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<Apartado | null>(null);
  const [ocupados, setOcupados] = useState<Set<string>>(new Set());
  const [nuevos, setNuevos] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<{ n: number; texto: string } | null>(null);
  const [ultima, setUltima] = useState<Date | null>(null);
  const [sesionVencida, setSesionVencida] = useState(false);
  const [permiso, setPermiso] = useState<PermisoAviso>('default');
  const [pag, setPag] = useState(1);
  const [porPag, setPorPag] = useState(10);
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());

  const conocidos = useRef<Set<string> | null>(null);
  const enCurso = useRef(false);
  const ocupado = useRef(false);
  ocupado.current = ocupados.size > 0;
  const rowsRef = useRef<Apartado[]>([]);
  rowsRef.current = rows;
  const pendientes = useRef<Map<string, { cambios: Partial<Apartado>; t: number }>>(new Map());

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

  const avisarLlegada = useCallback((llegaron: Apartado[]) => {
    const n = llegaron.length;
    const p = llegaron[0];
    const texto = n === 1 ? `${p.cliente} · ${p.pieza}` : `${p.cliente} y ${n - 1} más`;
    setAviso((prev) => ({ n: (prev?.n ?? 0) + n, texto }));
    sonarCampana();
    notificar(n === 1 ? '🔖 Nuevo apartado' : `🔖 ${n} nuevos apartados`, texto);
  }, []);

  const cargar = useCallback(async (silencioso = false) => {
    if (enCurso.current) return;
    enCurso.current = true;
    if (!silencioso) setActualizando(true);
    try {
      const r = await fetch(`/api/apartados${tienda ? `?tienda=${encodeURIComponent(tienda)}` : ''}`, { cache: 'no-store' });
      if (r.status === 401) {
        setSesionVencida(true);
        throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      }
      if (!r.ok) throw new Error('No se pudieron cargar los apartados.');
      const crudo = (await r.json()) as Apartado[];

      const ahora = Date.now();
      let vencido = false;
      const data = crudo.map((p) => {
        const pe = pendientes.current.get(p.id);
        if (!pe) return p;
        const igual = Object.entries(pe.cambios).every(([k, v]) => p[k as keyof Apartado] === v);
        if (igual || ahora - pe.t > PROTEGER_MS) {
          pendientes.current.delete(p.id);
          if (!igual) vencido = true;
          return p;
        }
        return { ...p, ...pe.cambios };
      });

      if (conocidos.current) {
        const llegaron = data.filter((p) => !conocidos.current!.has(p.id));
        if (llegaron.length) {
          setNuevos((prev) => new Set([...prev, ...llegaron.map((p) => p.id)]));
          avisarLlegada(llegaron);
        }
      }
      conocidos.current = new Set(data.map((p) => p.id));

      setRows(data);
      setSel((s) => (s ? data.find((p) => p.id === s.id) ?? s : s));
      setUltima(new Date());
      setError(vencido ? 'La hoja de cálculo no reflejó un cambio. Revisa la pestaña "Apartados".' : '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los apartados.');
    } finally {
      enCurso.current = false;
      setCargando(false);
      setActualizando(false);
    }
  }, [tienda, avisarLlegada]);

  useEffect(() => {
    cargar();
    if (sesionVencida) return;
    const id = window.setInterval(() => { if (!ocupado.current) cargar(true); }, INTERVALO_MS);
    const alVolver = () => { if (document.visibilityState === 'visible' && !ocupado.current) cargar(true); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [cargar, sesionVencida]);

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
      notificar('🔔 Avisos activados', 'Te avisaremos aquí cuando alguien separe una pieza.');
    }
  }

  const marcarVisto = (id: string) =>
    setNuevos((prev) => {
      if (!prev.has(id)) return prev;
      const n = new Set(prev);
      n.delete(id);
      return n;
    });

  const aplicarLocal = (id: string, cambios: Partial<Apartado>) => {
    setRows((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
    setSel((s) => (s && s.id === id ? { ...s, ...cambios } : s));
  };

  async function guardar(id: string, cambios: Partial<Apartado>): Promise<boolean> {
    const previo = rowsRef.current.find((p) => p.id === id);
    setOcupados((prev) => new Set(prev).add(id));
    setError('');
    pendientes.current.set(id, { cambios, t: Date.now() });
    aplicarLocal(id, cambios);
    try {
      const r = await fetch('/api/apartados', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...cambios }),
      });
      if (r.status === 401) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      if (!r.ok) {
        let msg = 'No se pudo guardar el cambio.';
        try {
          const j = (await r.json()) as { error?: string; detalle?: string };
          if (j.error) msg = j.detalle ? `${j.error} (${j.detalle})` : j.error;
        } catch { /* sin JSON */ }
        throw new Error(msg);
      }
      marcarVisto(id);
      return true;
    } catch (e) {
      pendientes.current.delete(id);
      if (previo) {
        const volver: Partial<Apartado> = {};
        for (const k of Object.keys(cambios) as (keyof Apartado)[]) volver[k] = previo[k];
        aplicarLocal(id, volver);
      }
      setError(e instanceof Error ? e.message : 'No se pudo guardar el cambio.');
      return false;
    } finally {
      setOcupados((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  }

  const abrir = (p: Apartado) => { marcarVisto(p.id); setSel(p); };
  const alternarAbierta = (id: string) => {
    marcarVisto(id);
    setAbiertas((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  /* KPIs */
  const vigentes = rows.filter((p) => vigente(p) && efectivo(p) !== 'vencido');
  const saldoPorCobrar = rows.filter(vigente).reduce((a, p) => a + saldo(p), 0);
  const vencenSemana = rows.filter((p) => vigente(p) && diasHasta(p.vence) >= 0 && diasHasta(p.vence) <= 7).length;
  const vencidos = rows.filter((p) => efectivo(p) === 'vencido').length;

  const cuenta = (e: string) => rows.filter((p) => efectivo(p) === e).length;

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return rows.filter((p) => {
      if (filtro !== 'todos' && efectivo(p) !== filtro) return false;
      if (!q) return true;
      return [p.cliente, p.pieza, p.telefono, p.id, p.correo, p.nota].some((x) => (x ?? '').toLowerCase().includes(q));
    });
  }, [rows, filtro, busca]);

  useEffect(() => { setPag(1); }, [filtro, busca, porPag]);
  const totalPag = Math.max(1, Math.ceil(lista.length / porPag));
  const pagina = Math.min(pag, totalPag);
  const desde = lista.length ? (pagina - 1) * porPag + 1 : 0;
  const hasta = Math.min(pagina * porPag, lista.length);
  const visibles = useMemo(() => lista.slice((pagina - 1) * porPag, pagina * porPag), [lista, pagina, porPag]);

  /** Al pasar a "Por confirmar → Separado" no hace falta nada más; el estado lo decide el joyero */
  const cambiarEstado = (p: Apartado, estado: string) => guardar(p.id, { estado });

  return (
    <div className="apz">
      <style>{CSS}</style>

      {aviso && (
        <div className="apz-aviso" role="status">
          <span className="apz-aviso-ico" aria-hidden>🔖</span>
          <span className="apz-aviso-tx">
            <b>{aviso.n === 1 ? 'Nuevo apartado' : `${aviso.n} nuevos apartados`}</b>
            <small>{aviso.texto}</small>
          </span>
          <button type="button" onClick={() => { setAviso(null); setFiltro('todos'); setBusca(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Ver</button>
          <button type="button" className="x" onClick={() => setAviso(null)} aria-label="Cerrar aviso">×</button>
        </div>
      )}

      <div className="apz-kpis">
        <div><small>Apartados activos</small><b>{vigentes.length}</b></div>
        <div><small>Saldo por cobrar</small><b>{cop(saldoPorCobrar)}</b></div>
        <div><small>Vencen esta semana</small><b>{vencenSemana}</b></div>
        <div><small>Vencidos</small><b>{vencidos}</b></div>
      </div>

      <div className="apz-sync">
        <span className={`apz-punto ${sesionVencida ? 'off' : ''}`} aria-hidden />
        <span>
          {sesionVencida ? 'Actualización detenida' : ultima ? `Actualizado ${horaCorta(ultima)} · se refresca cada ${INTERVALO_MS / 1000} s` : 'Conectando…'}
        </span>
        <button type="button" onClick={() => cargar()} disabled={actualizando}>{actualizando ? 'Actualizando…' : 'Actualizar'}</button>
        {permiso === 'default' && <button type="button" className="apz-activar" onClick={activarAvisos}>🔔 Activar avisos</button>}
        {permiso === 'granted' && <span className="apz-ok">🔔 Avisos activados</span>}
        {permiso === 'denied' && <span className="apz-off">Avisos bloqueados: actívalos en el candado de la barra de direcciones</span>}
      </div>

      <div className="apz-barra">
        <div className="apz-filtros apz-filtros-estado" role="group" aria-label="Filtrar por estado">
          <button className={filtro === 'todos' ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos ({rows.length})</button>
          {[...ESTADOS, { v: 'vencido', l: 'Vencido' }].map((e) => (
            <button key={e.v} className={filtro === e.v ? 'on' : ''} onClick={() => setFiltro(e.v)}>
              {e.l} ({cuenta(e.v)})
            </button>
          ))}
        </div>
        <input className="apz-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, pieza, teléfono, APA-…" aria-label="Buscar apartados" />
      </div>

      {error && <p className="apz-error" role="alert">{error}</p>}

      {/* Escritorio */}
      <div className="apz-wrap apz-tabla">
        <table>
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Pieza</th>
              <th>Total</th>
              <th>Abonado</th>
              <th>Saldo</th>
              <th>Vence</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando && <tr><td colSpan={8} className="apz-vacio">Cargando apartados…</td></tr>}
            {!cargando && !lista.length && (
              <tr><td colSpan={8} className="apz-vacio">{rows.length ? 'Ningún apartado coincide con el filtro.' : 'Aún no hay apartados. Aparecerán aquí cuando un cliente use el botón “Separar” del catálogo.'}</td></tr>
            )}
            {visibles.map((p) => (
              <tr key={p.id} className={nuevos.has(p.id) ? 'apz-nueva' : ''}>
                <td className="apz-cli">
                  <b>{p.cliente}</b>
                  {nuevos.has(p.id) && <span className="apz-badge">Nuevo</span>}
                  <span className="apz-tag">{p.id.toUpperCase()}</span>
                  <small>{fechaCorta(p.fecha)} · {p.dias} días</small>
                  {p.telefono && <small>{p.telefono}</small>}
                </td>
                <td className="apz-pieza">
                  <b>{p.pieza}</b>
                  {p.tamano && <small>Tamaño {p.tamano}</small>}
                  {p.nota && <small className="apz-nota">“{p.nota}”</small>}
                </td>
                <td>{cop(num(p.total))}</td>
                <td className="apz-abo"><span>{cop(num(p.abonado))}</span><Abono p={p} /></td>
                <td><b>{cop(saldo(p))}</b></td>
                <td className="apz-venc"><span>{fechaVence(p.vence)}</span><ChipVence p={p} /></td>
                <td className="apz-est"><SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(e) => cambiarEstado(p, e)} /></td>
                <td>
                  <div className="apz-acc">
                    <button type="button" onClick={() => abrir(p)}>Ver detalles</button>
                    {p.telefono && <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" onClick={() => marcarVisto(p.id)}>WhatsApp</a>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil */}
      <div className="apz-cards">
        {cargando && <p className="apz-vacio">Cargando apartados…</p>}
        {!cargando && !lista.length && <p className="apz-vacio">{rows.length ? 'Ningún apartado coincide con el filtro.' : 'Aún no hay apartados.'}</p>}
        {visibles.map((p) => {
          const abierta = abiertas.has(p.id);
          return (
            <article key={p.id} className={`apz-m ${nuevos.has(p.id) ? 'apz-nueva' : ''}`}>
              <button type="button" className="apz-m-cab" onClick={() => alternarAbierta(p.id)} aria-expanded={abierta}>
                <span className="apz-m-tit">
                  <b>{p.pieza}{nuevos.has(p.id) && <span className="apz-badge">Nuevo</span>}</b>
                  <span>{p.cliente} · {p.id.toUpperCase()}</span>
                  <ChipVence p={p} />
                </span>
                <span className="apz-chev" aria-hidden>{abierta ? '▴' : '▾'}</span>
              </button>
              <div className="apz-m-est">
                <span className="apz-estado-chip">{ETIQ[efectivo(p)] ?? p.estado}</span>
                <span className="apz-m-saldo">Saldo <b>{cop(saldo(p))}</b></span>
                <Abono p={p} />
              </div>
              {abierta && (
                <div className="apz-m-body">
                  {p.nota && <p className="apz-nota-c">“{p.nota}”</p>}
                  <dl className="apz-campos">
                    <div><dt>Total</dt><dd>{cop(num(p.total))}</dd></div>
                    <div><dt>Abonado</dt><dd>{cop(num(p.abonado))}</dd></div>
                    <div><dt>Vence</dt><dd>{fechaVence(p.vence)}</dd></div>
                    {p.tamano && <div><dt>Tamaño</dt><dd>{p.tamano}</dd></div>}
                    {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
                  </dl>
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(e) => cambiarEstado(p, e)} />
                  <div className="apz-acc full">
                    <button type="button" onClick={() => abrir(p)}>Ver detalles</button>
                    {p.telefono && <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" onClick={() => marcarVisto(p.id)}>WhatsApp</a>}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {lista.length > 0 && (
        <nav className="apz-pag" aria-label="Paginación">
          <span className="apz-pag-info">Mostrando {desde}–{hasta} de {lista.length}</span>
          <div className="apz-pag-ctl">
            <button type="button" onClick={() => setPag(1)} disabled={pagina === 1} aria-label="Primera página">«</button>
            <button type="button" onClick={() => setPag(pagina - 1)} disabled={pagina === 1}>Anterior</button>
            <span className="apz-pag-n">Página {pagina} de {totalPag}</span>
            <button type="button" onClick={() => setPag(pagina + 1)} disabled={pagina === totalPag}>Siguiente</button>
            <button type="button" onClick={() => setPag(totalPag)} disabled={pagina === totalPag} aria-label="Última página">»</button>
          </div>
          <label className="apz-pag-tam">
            Por página
            <select value={porPag} onChange={(e) => setPorPag(Number(e.target.value))}>
              {TAMANOS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </nav>
      )}

      {sel && (
        <Detalle key={sel.id} p={sel} guardando={ocupados.has(sel.id)} onCerrar={() => setSel(null)} onGuardar={(c) => guardar(sel.id, c)} />
      )}
    </div>
  );
}

/* ───────── detalle (modal / hoja inferior en móvil) ───────── */
function Detalle({ p, guardando, onCerrar, onGuardar }: {
  p: Apartado;
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (c: Partial<Apartado>) => Promise<boolean> | void;
}) {
  const [abonado, setAbonado] = useState(p.abonado === '0' ? '' : p.abonado);
  const [vence, setVence] = useState(p.vence);
  const [nota, setNota] = useState(p.nota_interna);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  const abonoNum = num(abonado);
  const sinCambios = String(abonoNum) === String(num(p.abonado)) && vence === p.vence && nota === p.nota_interna;

  const guardarTodo = () => {
    const c: Partial<Apartado> = { abonado: String(abonoNum), vence, nota_interna: nota };
    // Si ya hay abono y estaba "Por confirmar", pasa a "Separado"
    if (abonoNum > 0 && p.estado === 'solicitado') c.estado = 'activo';
    return onGuardar(c);
  };

  return (
    <div className="apz-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Apartado de ${p.cliente}`}>
      <div className="apz-card" onClick={(e) => e.stopPropagation()}>
        <div className="apz-asa" aria-hidden />
        <button type="button" className="apz-x" onClick={onCerrar} aria-label="Cerrar">×</button>

        <header className="apz-cab">
          <h3>{p.pieza}</h3>
          <span className="apz-ref">#{p.id.toUpperCase()}{p.tamano ? ` · Tamaño ${p.tamano}` : ''}</span>
          <div className="apz-cab-meta">
            <span className={`apz-tag e-${efectivo(p)}`}>{ETIQ[efectivo(p)] ?? p.estado}</span>
            <ChipVence p={p} />
          </div>
        </header>

        <div className="apz-estado-box">
          <SelectorEstado p={p} ocupado={guardando} onCambiar={(estado) => onGuardar({ estado })} />
          <Abono p={p} />
          <dl className="apz-campos fila">
            <div><dt>Total</dt><dd>{cop(num(p.total))}</dd></div>
            <div><dt>Abonado</dt><dd>{cop(num(p.abonado))}</dd></div>
            <div><dt>Saldo</dt><dd>{cop(saldo(p))}</dd></div>
          </dl>
        </div>

        <Seccion titulo="Cliente">
          <dl className="apz-campos fila">
            <div><dt>Nombre</dt><dd>{p.cliente}</dd></div>
            {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
            {p.correo && <div><dt>Correo</dt><dd>{p.correo}</dd></div>}
            <div><dt>Separó el</dt><dd>{fechaCorta(p.fecha)} ({p.dias} días)</dd></div>
          </dl>
          {p.nota && <p className="apz-nota-c"><b>Nota del cliente:</b> {p.nota}</p>}
        </Seccion>

        <Seccion titulo="Abonos y vencimiento">
          <div className="apz-fila">
            <label>
              Abonado en total (COP)
              <input value={abonado} onChange={(e) => setAbonado(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ej: 200000" />
            </label>
            <label>
              Vence
              <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
            </label>
          </div>
          <button type="button" className="apz-link" onClick={() => setAbonado(String(num(p.total)))}>Marcar pagada completa ({cop(num(p.total))})</button>
          <label>
            Nota interna
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={1000} placeholder="Acuerdos de pago, ajustes, fecha de entrega…" />
          </label>
        </Seccion>

        <div className="apz-btns">
          <button type="button" className="pri" disabled={guardando || sinCambios} onClick={guardarTodo}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          {p.telefono && <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>}
        </div>
      </div>
    </div>
  );
}

const CSS = `
.apz { display: grid; gap: 16px; }
.apz-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.apz-kpis div { padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(224,183,63,.3); background: rgba(15,95,59,.22); }
.apz-kpis small { display: block; font-size: 11.5px; letter-spacing: .06em; opacity: .75; }
.apz-kpis b { font-size: 26px; font-weight: 600; }

.apz-aviso { position: sticky; top: 12px; z-index: 30; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px;
  background: linear-gradient(135deg, #0f5f3b, #0b4a2e); color: #f4efdc; border: 1px solid #e0b73f; box-shadow: 0 14px 34px rgba(0,0,0,.35); animation: apz-in .4s cubic-bezier(.2,.7,.2,1) both; }
.apz-aviso-ico { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 50%; font-size: 20px; background: rgba(224,183,63,.18); }
.apz-aviso-tx { flex: 1; display: grid; gap: 2px; min-width: 0; }
.apz-aviso-tx b { font-size: 14.5px; color: #f0d680; }
.apz-aviso-tx small { font-size: 12.5px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apz-aviso button { padding: 8px 18px; border-radius: 99px; border: 0; background: linear-gradient(135deg, #f0d680, #e0b73f); color: #1c1608; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.apz-aviso button.x { padding: 0; width: 30px; height: 30px; background: none; color: #f4efdc; font-size: 22px; line-height: 1; font-weight: 400; }
@keyframes apz-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
@keyframes apz-giro { to { transform: rotate(360deg); } }

.apz-sync { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.apz-sync > span:not(.apz-punto) { opacity: .85; }
.apz-sync button { padding: 6px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12px; cursor: pointer; }
.apz-sync button:disabled { opacity: .5; cursor: progress; }
.apz-sync .apz-activar { background: #e0b73f; border-color: #e0b73f; color: #1c1608; font-weight: 700; }
.apz-sync .apz-ok { color: #2e9e5e; font-weight: 600; }
.apz-off { color: #a3261c; font-size: 12px; }
.apz-punto { width: 8px; height: 8px; border-radius: 50%; background: #2ecc71; box-shadow: 0 0 0 0 rgba(46,204,113,.6); animation: apz-pulso 2s infinite; }
.apz-punto.off { background: #a3261c; animation: none; }
@keyframes apz-pulso { 0% { box-shadow: 0 0 0 0 rgba(46,204,113,.55); } 70% { box-shadow: 0 0 0 8px rgba(46,204,113,0); } 100% { box-shadow: 0 0 0 0 rgba(46,204,113,0); } }

.apz-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.apz-filtros { display: flex; flex-wrap: wrap; gap: 8px; }
.apz-filtros button { padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.4); background: none; color: inherit; cursor: pointer; font: inherit; font-size: 12.5px; }
.apz-filtros button.on { background: #e0b73f; color: #1c1608; border-color: #e0b73f; font-weight: 600; }
.apz-busca { min-width: 260px; padding: 9px 14px; border-radius: 99px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 16px; }
.apz-error { margin: 0; padding: 10px 14px; border-radius: 10px; background: rgba(163,38,28,.12); color: #a3261c; font-size: 13px; font-weight: 600; }

.apz-wrap { overflow-x: auto; border-radius: 14px; border: 1px solid rgba(224,183,63,.25); }
.apz table { width: 100%; border-collapse: collapse; font-size: 13px; }
.apz th { text-align: left; padding: 12px; font-size: 11.5px; font-weight: 600; letter-spacing: .04em; opacity: .75; white-space: nowrap; }
.apz td { padding: 12px; border-top: 1px solid rgba(224,183,63,.15); vertical-align: middle; }
.apz td small { display: block; opacity: .65; font-size: 11.5px; }
.apz .apz-cli { min-width: 170px; }
.apz .apz-pieza { min-width: 190px; max-width: 280px; }
.apz .apz-nota { font-style: italic; }
.apz .apz-abo, .apz .apz-venc { min-width: 130px; }
.apz .apz-abo > *, .apz .apz-venc > * { display: block; margin-bottom: 6px; }
.apz .apz-abo > *:last-child, .apz .apz-venc > *:last-child { margin-bottom: 0; }
.apz-vacio { text-align: center; padding: 32px !important; opacity: .65; margin: 0; }

.apz tr.apz-nueva td { background: rgba(224,183,63,.14); }
.apz tr.apz-nueva td:first-child { box-shadow: inset 4px 0 0 #e0b73f; }
.apz-badge { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #1c1608; background: #e0b73f; vertical-align: middle; }
.apz-tag { display: block; width: fit-content; margin: 3px 0 2px; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 600; border: 1px solid rgba(224,183,63,.5); color: #8a6d1f; background: rgba(224,183,63,.12); }
.apz-card .apz-tag { display: inline-block; }
.apz-tag.e-vencido { color: #a3261c; border-color: rgba(163,38,28,.45); background: rgba(163,38,28,.1); }
.apz-tag.e-entregado { color: #1f8a4d; border-color: rgba(31,138,77,.45); background: rgba(31,138,77,.1); }
.apz-tag.e-cancelado { color: #5d6f68; border-color: rgba(93,111,104,.45); background: rgba(93,111,104,.1); }

.apz-vence { display: inline-block; width: fit-content; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; color: #1f6d41; background: rgba(46,158,94,.14); }
.apz-vence.ambar { color: #8a5a00; background: rgba(224,160,40,.2); }
.apz-vence.rojo { color: #a3261c; background: rgba(163,38,28,.13); }

.apz select, .apz input, .apz textarea { padding: 8px 10px; border-radius: 10px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 13px; }
.apz select:disabled { opacity: .6; }
.apz-sel { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.apz-sel select { min-width: 140px; }
.apz-sel small { opacity: .75; font-size: 11.5px; }
.apz-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(224,183,63,.3); border-top-color: #e0b73f; animation: apz-giro .7s linear infinite; flex: 0 0 16px; }

.apz-prog { display: flex; align-items: center; gap: 8px; min-width: 100px; }
.apz-prog-bar { flex: 1; height: 7px; border-radius: 99px; background: rgba(224,183,63,.2); overflow: hidden; }
.apz-prog-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f0d680, #e0b73f); transition: width .5s ease; }
.apz-prog-bar i.full { background: linear-gradient(90deg, #2e9e5e, #2ecc71); }
.apz-prog span { font-size: 11.5px; font-weight: 700; opacity: .8; min-width: 34px; text-align: right; }

.apz-acc { display: flex; gap: 8px; white-space: nowrap; }
.apz-acc.full { flex-wrap: wrap; white-space: normal; }
.apz-acc button, .apz-btns button, .apz a.wa { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; text-decoration: none; line-height: 1.2; text-align: center; }
.apz a.wa { background: #25d366; border-color: #25d366; color: #07240f; font-weight: 700; }
.apz-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; }
.apz-btns button:disabled { opacity: .5; cursor: not-allowed; }
.apz button:focus-visible, .apz a:focus-visible, .apz select:focus-visible, .apz input:focus-visible, .apz textarea:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

.apz-campos { margin: 0; display: grid; gap: 6px; }
.apz-campos > div { display: grid; grid-template-columns: 110px 1fr; gap: 8px; align-items: baseline; padding: 6px 10px; border-radius: 10px; background: rgba(224,183,63,.1); }
.apz-campos dt { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; opacity: .65; }
.apz-campos dd { margin: 0; font-size: 13px; word-break: break-word; }
.apz-campos.fila { grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
.apz-campos.fila > div { grid-template-columns: 1fr; gap: 2px; }
.apz-nota-c { margin: 0; font-size: 13px; font-style: italic; opacity: .85; }

.apz-pag { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 12.5px; }
.apz-pag-info { opacity: .75; }
.apz-pag-ctl { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.apz-pag-ctl button { padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; }
.apz-pag-ctl button:disabled { opacity: .35; cursor: not-allowed; }
.apz-pag-n { padding: 0 8px; font-weight: 600; }
.apz-pag-tam { display: flex; align-items: center; gap: 8px; opacity: .85; }

.apz-cards { display: none; gap: 12px; }
.apz-m { border-radius: 16px; border: 1px solid rgba(224,183,63,.3); background: rgba(15,95,59,.12); overflow: hidden; }
.apz-m.apz-nueva { border-color: #e0b73f; box-shadow: inset 4px 0 0 #e0b73f; }
.apz-m-cab { width: 100%; display: flex; align-items: center; gap: 10px; padding: 14px 14px 6px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.apz-m-tit { flex: 1; min-width: 0; display: grid; gap: 4px; }
.apz-m-tit b { font-size: 15px; }
.apz-m-tit > span:not(.apz-vence) { font-size: 12px; opacity: .7; }
.apz-chev { font-size: 16px; opacity: .7; }
.apz-m-est { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 6px 14px 14px; }
.apz-m-est .apz-prog { flex: 1 1 100%; }
.apz-m-saldo { font-size: 12.5px; opacity: .85; }
.apz-estado-chip { padding: 3px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 700; color: #1c1608; background: #e0b73f; }
.apz-m-body { display: grid; gap: 12px; padding: 12px 14px 14px; border-top: 1px dashed rgba(224,183,63,.35); animation: apz-in .25s ease both; }
.apz-m-body .apz-sel select { flex: 1; }

.apz-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.apz-card { position: relative; width: min(580px, 100%); max-height: 92vh; overflow: auto; padding: 22px; border-radius: 20px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: apz-in .25s ease both; }
.apz-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: -6px auto 2px; }
.apz-cab { display: grid; gap: 4px; padding-right: 34px; }
.apz-cab h3 { margin: 0; font-size: 21px; line-height: 1.15; }
.apz-ref { font-size: 12px; font-weight: 700; letter-spacing: .05em; color: #8a6d1f; }
.apz-cab-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.apz-estado-box { display: grid; gap: 10px; padding: 12px; border-radius: 14px; background: #f6f2e4; }
.apz-card .apz-campos > div { background: #fff; }
.apz-sec { border: 1px solid #ece4cc; border-radius: 14px; background: #fff; }
.apz-sec > summary { cursor: pointer; list-style: none; padding: 12px 14px; font-size: 13px; font-weight: 700; color: #4f6159; display: flex; justify-content: space-between; align-items: center; }
.apz-sec > summary::-webkit-details-marker { display: none; }
.apz-sec > summary::after { content: '▾'; font-size: 14px; transition: transform .2s; }
.apz-sec[open] > summary::after { transform: rotate(180deg); }
.apz-sec-body { display: grid; gap: 10px; padding: 0 14px 14px; }
.apz-card label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; color: #4f6159; }
.apz-card label input, .apz-card label textarea { width: 100%; font-weight: 400; font-size: 16px; box-sizing: border-box; }
.apz-fila { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.apz-link { width: fit-content; border: 0; background: none; padding: 0; color: #0b4a2e; font: inherit; font-size: 12.5px; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.apz-btns { display: flex; gap: 10px; flex-wrap: wrap; }
.apz-x { position: absolute; top: 10px; right: 12px; width: 36px; height: 36px; border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #4f6159; }

@media (max-width: 900px) { .apz-kpis { grid-template-columns: 1fr 1fr; } }
@media (max-width: 760px) {
  .apz-tabla { display: none; }
  .apz-cards { display: grid; }
  .apz-pag { justify-content: center; }
  .apz-pag-info, .apz-pag-tam { width: 100%; justify-content: center; text-align: center; }
  .apz-filtros-estado { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; width: 100%; }
  .apz-filtros-estado button { white-space: nowrap; flex: 0 0 auto; }
  .apz-modal { align-items: end; padding: 0; }
  .apz-card { width: 100%; max-height: 92vh; border-radius: 22px 22px 0 0; padding: 14px 16px 22px; animation: apz-sube .3s cubic-bezier(.2,.7,.2,1) both; }
  .apz-asa { display: block; }
  .apz-campos > div { grid-template-columns: 1fr; gap: 2px; }
}
@keyframes apz-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 700px) {
  .apz-fila { grid-template-columns: 1fr; }
  .apz-busca { width: 100%; min-width: 0; }
  .apz-aviso { top: 8px; }
}
@media (prefers-reduced-motion: reduce) { .apz-aviso, .apz-spin, .apz-card, .apz-m-body { animation: none; } }
`;