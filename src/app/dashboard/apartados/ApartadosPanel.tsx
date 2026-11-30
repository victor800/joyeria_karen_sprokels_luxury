// 📁 RUTA: src/app/dashboard/apartados/ApartadosPanel.tsx   (REEMPLAZA TODO EL ARCHIVO)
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
/** Si una lectura falla, se reintenta rápido (en vez de esperar 25 s) y solo se muestra error al agotar estos intentos */
const REINTENTOS_MS = [1500, 3000, 6000, 12000];
const TAMANOS = [10, 20, 50];

const ESTADOS: { v: string; l: string }[] = [
  { v: 'solicitado', l: 'Por confirmar' },
  { v: 'activo', l: 'Separado' },
  { v: 'entregado', l: 'Entregado' },
  { v: 'cancelado', l: 'Cancelado' },
];
const ETIQ: Record<string, string> = { ...Object.fromEntries(ESTADOS.map((e) => [e.v, e.l])), vencido: 'Vencido' };

type Pago = { id: string; f: string; v: number; n: string };
type TipoModal = 'detalle' | 'pagos' | 'editar' | 'eliminar';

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
const fechaHora = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
};
const horaCorta = (d: Date) => d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const saldo = (p: Apartado) => Math.max(0, num(p.total) - num(p.abonado));
const vigente = (p: Apartado) => p.estado === 'solicitado' || p.estado === 'activo';
const efectivo = (p: Apartado) => (vigente(p) && diasHasta(p.vence) < 0 ? 'vencido' : p.estado);
const pctAbono = (p: Apartado) => (num(p.total) > 0 ? Math.min(100, Math.round((num(p.abonado) / num(p.total)) * 100)) : 0);

/** Historial de abonos guardado como JSON en la hoja */
const pagosDe = (p: Apartado): Pago[] => {
  try {
    const a = JSON.parse(p.pagos || '[]') as unknown;
    return Array.isArray(a)
      ? a.filter((x): x is Pago => !!x && typeof x === 'object' && typeof (x as Pago).v === 'number')
      : [];
  } catch {
    return [];
  }
};

/** Cantidad de pagos del historial (incluye la línea "abonos anteriores sin detalle" si existe) */
const cantPagos = (p: Apartado) => {
  const lista = pagosDe(p);
  const detallado = lista.reduce((a, x) => a + x.v, 0);
  return lista.length + (num(p.abonado) - detallado > 0 ? 1 : 0);
};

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

/* ───────── iconos ───────── */
const Ico = ({ children }: { children: ReactNode }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const IcPagos = () => (<Ico><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.4" /><path d="M6.5 9.5v.01M17.5 14.5v.01" /></Ico>);
const IcEditar = () => (<Ico><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="m13.5 6.5 4 4" /></Ico>);
const IcWhatsApp = () => (<Ico><path d="M3 21l1.65-4.9A9 9 0 1 1 8 19.4L3 21z" /><path d="M9.2 8.6c-.5.6-.5 1.5 0 2.5 1 2 2.600 3.200 4.600 3.800.8.200 1.500-.1 1.900-.8l-1.600-.9-.9.600c-1.100-.5-2-1.400-2.500-2.500l.6-.9-.9-1.600c-.4 0-.9.300-1.200.8z" /></Ico>);
const IcBorrar = () => (<Ico><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></Ico>);

/* ───────── piezas pequeñas ───────── */
function Miniatura({ p, grande = false }: { p: Apartado; grande?: boolean }) {
  const [mal, setMal] = useState(false);
  useEffect(() => { setMal(false); }, [p.foto]);
  if (p.foto && !mal) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={p.foto} alt={p.pieza} className={`apz-img${grande ? ' g' : ''}`} loading="lazy" onError={() => setMal(true)} />
    );
  }
  return <span className={`apz-img vacio${grande ? ' g' : ''}`} aria-label="Sin foto">💍</span>;
}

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

/** Lista de abonos (solo lectura) para el popup de detalles */
function ListaPagos({ p }: { p: Apartado }) {
  const pagos = pagosDe(p).slice().reverse(); // el más reciente primero
  const detallado = pagos.reduce((a, x) => a + x.v, 0);
  const sinDetalle = Math.max(0, num(p.abonado) - detallado);

  if (pagos.length === 0 && sinDetalle === 0) {
    return <p className="apz-vacio-m">Aún no hay abonos registrados.</p>;
  }
  return (
    <ul className="apz-pagos">
      {pagos.map((x) => (
        <li key={x.id}>
          <span className="apz-pago-pto" aria-hidden />
          <div className="apz-pago-tx">
            <b>{cop(x.v)}</b>
            <small>{fechaHora(x.f)}{x.n ? ` · ${x.n}` : ''}</small>
          </div>
        </li>
      ))}
      {sinDetalle > 0 && (
        <li>
          <span className="apz-pago-pto gris" aria-hidden />
          <div className="apz-pago-tx">
            <b>{cop(sinDetalle)}</b>
            <small>Abonos anteriores sin detalle</small>
          </div>
        </li>
      )}
    </ul>
  );
}

/** Cierra el popup con Escape */
function useEscape(onCerrar: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar]);
}

/* ───────── panel principal ───────── */
export default function ApartadosPanel({ tienda }: { tienda?: string }) {
  const [rows, setRows] = useState<Apartado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [modal, setModal] = useState<{ tipo: TipoModal; id: string } | null>(null);
  const [ocupados, setOcupados] = useState<Set<string>>(new Set());
  const [nuevos, setNuevos] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<{ n: number; texto: string } | null>(null);
  const [ultima, setUltima] = useState<Date | null>(null);
  const [sesionVencida, setSesionVencida] = useState(false);
  const [permiso, setPermiso] = useState<PermisoAviso>('default');
  const [pag, setPag] = useState(1);
  const [porPag, setPorPag] = useState(10);
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [reintento, setReintento] = useState(0);

  const conocidos = useRef<Set<string> | null>(null);
  const enCurso = useRef(false);
  const ocupado = useRef(false);
  ocupado.current = ocupados.size > 0;
  const rowsRef = useRef<Apartado[]>([]);
  rowsRef.current = rows;
  const pendientes = useRef<Map<string, { cambios: Partial<Apartado>; t: number }>>(new Map());
  const eliminados = useRef<Set<string>>(new Set());
  const intento = useRef(0);
  const timerReintento = useRef<number | null>(null);
  const cargarRef = useRef<(silencioso?: boolean) => void>(() => {});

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
    let terminado = true; // false = quedó programado un reintento rápido
    try {
      const r = await fetch(`/api/apartados${tienda ? `?tienda=${encodeURIComponent(tienda)}` : ''}`, { cache: 'no-store' });
      if (r.status === 401) {
        setSesionVencida(true);
        setError('Tu sesión expiró. Vuelve a iniciar sesión.');
        return;
      }
      if (!r.ok) throw new Error('No se pudieron cargar los apartados.');
      const todos = (await r.json()) as Apartado[];

      // Lo eliminado aquí no reaparece si una lectura vieja llega tarde
      const idsHoja = new Set(todos.map((p) => p.id));
      for (const id of [...eliminados.current]) if (!idsHoja.has(id)) eliminados.current.delete(id);
      const crudo = todos.filter((p) => !eliminados.current.has(p.id));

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
      setUltima(new Date());
      setError(vencido ? 'La hoja de cálculo no reflejó un cambio. Revisa la pestaña "Apartados".' : '');

      // Lectura correcta: se reinicia el contador de reintentos
      intento.current = 0;
      setReintento(0);
      if (timerReintento.current) {
        window.clearTimeout(timerReintento.current);
        timerReintento.current = null;
      }
    } catch (e) {
      const i = intento.current;
      if (i < REINTENTOS_MS.length) {
        // Falló: se reintenta en unos segundos sin mostrar error (los datos que ya había se quedan en pantalla)
        intento.current = i + 1;
        setReintento(i + 1);
        terminado = false;
        if (timerReintento.current) window.clearTimeout(timerReintento.current);
        timerReintento.current = window.setTimeout(() => {
          timerReintento.current = null;
          cargarRef.current(true);
        }, REINTENTOS_MS[i]);
      } else {
        // Se agotaron los reintentos: ahora sí se muestra el error (el ciclo de 25 s lo seguirá intentando)
        intento.current = 0;
        setReintento(0);
        setError(e instanceof Error ? e.message : 'No se pudieron cargar los apartados.');
      }
    } finally {
      enCurso.current = false;
      if (terminado) setCargando(false);
      setActualizando(false);
    }
  }, [tienda, avisarLlegada]);
  cargarRef.current = cargar;

  useEffect(() => {
    cargar();
    if (sesionVencida) return;
    const id = window.setInterval(() => { if (!ocupado.current) cargar(true); }, INTERVALO_MS);
    const alVolver = () => { if (document.visibilityState === 'visible' && !ocupado.current) cargar(true); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      window.clearInterval(id);
      if (timerReintento.current) {
        window.clearTimeout(timerReintento.current);
        timerReintento.current = null;
      }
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

  const aplicarLocal = (id: string, cambios: Partial<Apartado>) =>
    setRows((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));

  const marcarOcupado = (id: string, on: boolean) =>
    setOcupados((prev) => {
      const n = new Set(prev);
      if (on) n.add(id); else n.delete(id);
      return n;
    });

  /** Cambios simples (estado, vencimiento, nota interna): se ven al instante y se revierten si falla */
  async function guardar(id: string, cambios: Partial<Apartado>): Promise<boolean> {
    const previo = rowsRef.current.find((p) => p.id === id);
    marcarOcupado(id, true);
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
      marcarOcupado(id, false);
    }
  }

  /** Abonos y edición: se espera la respuesta del servidor. Devuelve '' si salió bien o el mensaje de error. */
  async function enviarAccion(id: string, body: Record<string, unknown>): Promise<string> {
    marcarOcupado(id, true);
    try {
      const r = await fetch('/api/apartados', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      if (r.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
      const j = (await r.json().catch(() => ({}))) as { apartado?: Apartado; error?: string; detalle?: string };
      if (!r.ok) return j.error ? (j.detalle ? `${j.error} (${j.detalle})` : j.error) : 'No se pudo guardar.';
      if (j.apartado) {
        pendientes.current.set(id, { cambios: j.apartado, t: Date.now() });
        aplicarLocal(id, j.apartado);
      }
      marcarVisto(id);
      return '';
    } catch {
      return 'No se pudo conectar. Intenta de nuevo.';
    } finally {
      marcarOcupado(id, false);
    }
  }

  async function eliminar(id: string): Promise<string> {
    marcarOcupado(id, true);
    try {
      const r = await fetch(`/api/apartados?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (r.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string; detalle?: string };
        return j.error ? (j.detalle ? `${j.error} (${j.detalle})` : j.error) : 'No se pudo eliminar.';
      }
      eliminados.current.add(id);
      pendientes.current.delete(id);
      conocidos.current?.delete(id);
      setRows((prev) => prev.filter((p) => p.id !== id));
      setModal(null);
      return '';
    } catch {
      return 'No se pudo conectar. Intenta de nuevo.';
    } finally {
      marcarOcupado(id, false);
    }
  }

  const abrir = (p: Apartado, tipo: TipoModal) => { marcarVisto(p.id); setModal({ tipo, id: p.id }); };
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

  /* Apartado del popup abierto (siempre el dato más reciente) */
  const actual = modal ? rows.find((p) => p.id === modal.id) ?? null : null;
  useEffect(() => { if (modal && !cargando && !actual) setModal(null); }, [modal, cargando, actual]);

  /** Botones de acción de una fila: los nuevos son solo icono para ocupar menos espacio */
  const Acciones = ({ p, completo = false }: { p: Apartado; completo?: boolean }) => (
    <div className={`apz-acc${completo ? ' full' : ''}`}>
      <button type="button" onClick={() => abrir(p, 'detalle')}>Ver detalles</button>
      {p.telefono && (
        <a className="apz-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp" aria-label={`Escribir por WhatsApp a ${p.cliente}`} onClick={() => marcarVisto(p.id)}><IcWhatsApp /></a>
      )}
      <button type="button" className="apz-ic" title={`Historial de pagos (${cantPagos(p)})`} aria-label={`Historial de pagos de ${p.cliente}: ${cantPagos(p)} ${cantPagos(p) === 1 ? 'pago' : 'pagos'}`} onClick={() => abrir(p, 'pagos')}>
        <IcPagos />
        {cantPagos(p) > 0 && <span className="apz-cnt" aria-hidden>{cantPagos(p)}</span>}
      </button>
      <button type="button" className="apz-ic" title="Editar apartado" aria-label={`Editar apartado de ${p.cliente}`} onClick={() => abrir(p, 'editar')}><IcEditar /></button>
      <button type="button" className="apz-ic peligro" title="Eliminar apartado" aria-label={`Eliminar apartado de ${p.cliente}`} onClick={() => abrir(p, 'eliminar')}><IcBorrar /></button>
    </div>
  );

  const textoSync = sesionVencida
    ? 'Actualización detenida'
    : reintento > 0
      ? `Reconectando con la hoja… (intento ${reintento + 1})`
      : ultima
        ? `Actualizado ${horaCorta(ultima)} · se refresca cada ${INTERVALO_MS / 1000} s`
        : 'Conectando…';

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
        <span>{textoSync}</span>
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
                  <div className="apz-pz">
                    <button type="button" className="apz-img-btn" onClick={() => abrir(p, 'detalle')} aria-label={`Ver detalles de ${p.pieza}`}><Miniatura p={p} /></button>
                    <div>
                      <b>{p.pieza}</b>
                      {p.tamano && <small>Tamaño {p.tamano}</small>}
                      {p.nota && <small className="apz-nota">“{p.nota}”</small>}
                    </div>
                  </div>
                </td>
                <td>{cop(num(p.total))}</td>
                <td className="apz-abo"><span>{cop(num(p.abonado))}</span><Abono p={p} /></td>
                <td><b>{cop(saldo(p))}</b></td>
                <td className="apz-venc"><span>{fechaVence(p.vence)}</span><ChipVence p={p} /></td>
                <td className="apz-est"><SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(e) => guardar(p.id, { estado: e })} /></td>
                <td><Acciones p={p} /></td>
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
                <Miniatura p={p} />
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
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(e) => guardar(p.id, { estado: e })} />
                  <Acciones p={p} completo />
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

      {actual && modal?.tipo === 'detalle' && (
        <Detalle key={`d-${actual.id}`} p={actual} guardando={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onGuardar={(c) => guardar(actual.id, c)} onEstado={(e) => guardar(actual.id, { estado: e })}
          onPagos={() => abrir(actual, 'pagos')} />
      )}
      {actual && modal?.tipo === 'pagos' && (
        <Historial key={`p-${actual.id}`} p={actual} ocupado={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onAccion={(b) => enviarAccion(actual.id, b)} />
      )}
      {actual && modal?.tipo === 'editar' && (
        <Editar key={`e-${actual.id}`} p={actual} ocupado={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onAccion={async (b) => { const e = await enviarAccion(actual.id, { accion: 'editar', ...b }); if (!e) setModal(null); return e; }} />
      )}
      {actual && modal?.tipo === 'eliminar' && (
        <Eliminar key={`x-${actual.id}`} p={actual} ocupado={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onEliminar={() => eliminar(actual.id)} />
      )}
    </div>
  );
}

/* ───────── cabecera común de los popups ───────── */
function CabModal({ p, onCerrar, sub }: { p: Apartado; onCerrar: () => void; sub?: ReactNode }) {
  return (
    <>
      <div className="apz-asa" aria-hidden />
      <button type="button" className="apz-x" onClick={onCerrar} aria-label="Cerrar">×</button>
      <header className="apz-cab">
        <Miniatura p={p} grande />
        <div className="apz-cab-tx">
          <h3>{p.pieza}</h3>
          <span className="apz-ref">#{p.id.toUpperCase()}{p.tamano ? ` · Tamaño ${p.tamano}` : ''}</span>
          <span className="apz-ref claro">{p.cliente}</span>
          {sub}
        </div>
      </header>
    </>
  );
}

/* ───────── Ver detalles (gestión) ───────── */
function Detalle({ p, guardando, onCerrar, onGuardar, onEstado, onPagos }: {
  p: Apartado;
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (c: Partial<Apartado>) => Promise<boolean> | void;
  onEstado: (e: string) => void;
  onPagos: () => void;
}) {
  const [vence, setVence] = useState(p.vence);
  const [nota, setNota] = useState(p.nota_interna);
  useEscape(onCerrar);

  const sinCambios = vence === p.vence && nota === p.nota_interna;

  return (
    <div className="apz-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Apartado de ${p.cliente}`}>
      <div className="apz-card" onClick={(e) => e.stopPropagation()}>
        <CabModal p={p} onCerrar={onCerrar} sub={
          <div className="apz-cab-meta">
            <span className={`apz-tag e-${efectivo(p)}`}>{ETIQ[efectivo(p)] ?? p.estado}</span>
            <ChipVence p={p} />
          </div>
        } />

        <div className="apz-estado-box">
          <SelectorEstado p={p} ocupado={guardando} onCambiar={onEstado} />
          <Abono p={p} />
          <dl className="apz-campos fila">
            <div><dt>Total</dt><dd>{cop(num(p.total))}</dd></div>
            <div><dt>Abonado</dt><dd>{cop(num(p.abonado))}</dd></div>
            <div><dt>Saldo</dt><dd>{cop(saldo(p))}</dd></div>
          </dl>
        </div>

        <Seccion titulo={`Historial de abonos (${cantPagos(p)})`}>
          <ListaPagos p={p} />
          <div className="apz-btns">
            <button type="button" onClick={onPagos}>
              {vigente(p) || saldo(p) > 0 ? 'Registrar o quitar abonos' : 'Administrar abonos'}
            </button>
          </div>
        </Seccion>

        <Seccion titulo="Cliente">
          <dl className="apz-campos fila">
            <div><dt>Nombre</dt><dd>{p.cliente}</dd></div>
            {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
            {p.correo && <div><dt>Correo</dt><dd>{p.correo}</dd></div>}
            <div><dt>Separó el</dt><dd>{fechaCorta(p.fecha)} ({p.dias} días)</dd></div>
          </dl>
          {p.nota && <p className="apz-nota-c"><b>Nota del cliente:</b> {p.nota}</p>}
        </Seccion>

        <Seccion titulo="Vencimiento y notas">
          <label>
            Vence
            <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
          </label>
          <label>
            Nota interna
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={1000} placeholder="Acuerdos de pago, ajustes, fecha de entrega…" />
          </label>
        </Seccion>

        <div className="apz-btns">
          <button type="button" className="pri" disabled={guardando || sinCambios} onClick={() => onGuardar({ vence, nota_interna: nota })}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          {p.telefono && <a className="apz-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp" aria-label={`Escribir por WhatsApp a ${p.cliente}`}><IcWhatsApp /></a>}
        </div>
      </div>
    </div>
  );
}

/* ───────── Historial de pagos ───────── */
function Historial({ p, ocupado, onCerrar, onAccion }: {
  p: Apartado;
  ocupado: boolean;
  onCerrar: () => void;
  onAccion: (b: Record<string, unknown>) => Promise<string>;
}) {
  const [monto, setMonto] = useState('');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [quitando, setQuitando] = useState('');
  useEscape(onCerrar);

  const pagos = pagosDe(p).slice().reverse(); // el más reciente primero
  const detallado = pagos.reduce((a, x) => a + x.v, 0);
  const sinDetalle = Math.max(0, num(p.abonado) - detallado);
  const pendiente = saldo(p);
  const valor = Number(monto) || 0;

  const registrar = async () => {
    setError('');
    if (valor <= 0) return setError('Escribe el valor del abono.');
    const e = await onAccion({ accion: 'abono', monto: valor, nota: nota.trim() });
    if (e) setError(e);
    else { setMonto(''); setNota(''); }
  };

  const quitar = async (id: string) => {
    setError('');
    const e = await onAccion({ accion: 'quitar_pago', pagoId: id });
    setQuitando('');
    if (e) setError(e);
  };

  return (
    <div className="apz-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Pagos de ${p.cliente}`}>
      <div className="apz-card" onClick={(e) => e.stopPropagation()}>
        <CabModal p={p} onCerrar={onCerrar} sub={<span className={`apz-tag e-${efectivo(p)}`}>{ETIQ[efectivo(p)] ?? p.estado}</span>} />

        <div className="apz-resumen">
          <div><small>Valor total</small><b>{cop(num(p.total))}</b></div>
          <div className="ok"><small>Pagado</small><b>{cop(num(p.abonado))}</b></div>
          <div className={pendiente > 0 ? 'pend' : 'ok'}><small>Saldo</small><b>{cop(pendiente)}</b></div>
        </div>
        <Abono p={p} />

        <Seccion titulo={`Historial de pagos (${pagos.length + (sinDetalle > 0 ? 1 : 0)})`}>
          {pagos.length === 0 && sinDetalle === 0 && <p className="apz-vacio-m">Aún no hay abonos registrados.</p>}
          <ul className="apz-pagos">
            {pagos.map((x) => (
              <li key={x.id}>
                <span className="apz-pago-pto" aria-hidden />
                <div className="apz-pago-tx">
                  <b>{cop(x.v)}</b>
                  <small>{fechaHora(x.f)}{x.n ? ` · ${x.n}` : ''}</small>
                </div>
                {quitando === x.id ? (
                  <span className="apz-conf">
                    <button type="button" className="si" disabled={ocupado} onClick={() => quitar(x.id)}>Quitar</button>
                    <button type="button" onClick={() => setQuitando('')}>No</button>
                  </span>
                ) : (
                  <button type="button" className="apz-ic chico peligro" title="Quitar este pago" aria-label={`Quitar pago de ${cop(x.v)}`} onClick={() => setQuitando(x.id)}><IcBorrar /></button>
                )}
              </li>
            ))}
            {sinDetalle > 0 && (
              <li>
                <span className="apz-pago-pto gris" aria-hidden />
                <div className="apz-pago-tx">
                  <b>{cop(sinDetalle)}</b>
                  <small>Abonos anteriores sin detalle</small>
                </div>
              </li>
            )}
          </ul>
        </Seccion>

        {vigente(p) || pendiente > 0 ? (
          <Seccion titulo="Registrar un abono">
            <div className="apz-fila">
              <label>
                Valor del abono (COP)
                <input value={monto} onChange={(e) => setMonto(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ej: 200000" autoComplete="off" />
              </label>
              <label>
                Nota (opcional)
                <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={120} placeholder="Efectivo, transferencia…" autoComplete="off" />
              </label>
            </div>
            {pendiente > 0 && (
              <button type="button" className="apz-link" onClick={() => setMonto(String(pendiente))}>Usar el saldo completo ({cop(pendiente)})</button>
            )}
            {error && <p className="apz-err-box" role="alert">{error}</p>}
            <div className="apz-btns">
              <button type="button" className="pri" disabled={ocupado || valor <= 0} onClick={registrar}>
                {ocupado ? 'Guardando…' : 'Registrar abono'}
              </button>
            </div>
          </Seccion>
        ) : (
          error && <p className="apz-err-box" role="alert">{error}</p>
        )}
      </div>
    </div>
  );
}

/* ───────── Editar ───────── */
function Editar({ p, ocupado, onCerrar, onAccion }: {
  p: Apartado;
  ocupado: boolean;
  onCerrar: () => void;
  onAccion: (b: Record<string, unknown>) => Promise<string>;
}) {
  const [f, setF] = useState({
    cliente: p.cliente, telefono: p.telefono, correo: p.correo,
    pieza: p.pieza, tamano: p.tamano, total: p.total, vence: p.vence, nota: p.nota,
  });
  const [error, setError] = useState('');
  useEscape(onCerrar);
  const poner = (k: keyof typeof f, v: string) => setF((prev) => ({ ...prev, [k]: v }));

  const guardarCambios = async () => {
    setError('');
    const e = await onAccion({ ...f, total: Number(f.total) || 0 });
    if (e) setError(e);
  };

  return (
    <div className="apz-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Editar apartado de ${p.cliente}`}>
      <div className="apz-card" onClick={(e) => e.stopPropagation()}>
        <div className="apz-asa" aria-hidden />
        <button type="button" className="apz-x" onClick={onCerrar} aria-label="Cerrar">×</button>
        <header className="apz-cab">
          <Miniatura p={p} grande />
          <div className="apz-cab-tx">
            <h3>Editar apartado</h3>
            <span className="apz-ref">#{p.id.toUpperCase()}</span>
          </div>
        </header>

        <Seccion titulo="Cliente">
          <label>Nombre<input value={f.cliente} onChange={(e) => poner('cliente', e.target.value)} maxLength={80} autoComplete="off" /></label>
          <div className="apz-fila">
            <label>WhatsApp<input value={f.telefono} onChange={(e) => poner('telefono', e.target.value.replace(/\D/g, ''))} inputMode="tel" maxLength={12} autoComplete="off" /></label>
            <label>Correo<input type="email" value={f.correo} onChange={(e) => poner('correo', e.target.value)} autoComplete="off" /></label>
          </div>
        </Seccion>

        <Seccion titulo="Pieza">
          <label>Pieza<input value={f.pieza} onChange={(e) => poner('pieza', e.target.value)} maxLength={120} autoComplete="off" /></label>
          <div className="apz-fila">
            <label>Tamaño<input value={f.tamano} onChange={(e) => poner('tamano', e.target.value)} maxLength={40} autoComplete="off" /></label>
            <label>Valor total (COP)<input value={f.total} onChange={(e) => poner('total', e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="off" /></label>
          </div>
          <label>Vence<input type="date" value={f.vence} onChange={(e) => poner('vence', e.target.value)} /></label>
          <label>Nota del cliente<textarea value={f.nota} onChange={(e) => poner('nota', e.target.value)} rows={2} maxLength={300} /></label>
        </Seccion>

        {error && <p className="apz-err-box" role="alert">{error}</p>}
        <div className="apz-btns">
          <button type="button" className="pri" disabled={ocupado} onClick={guardarCambios}>{ocupado ? 'Guardando…' : 'Guardar cambios'}</button>
          <button type="button" onClick={onCerrar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Eliminar ───────── */
function Eliminar({ p, ocupado, onCerrar, onEliminar }: {
  p: Apartado;
  ocupado: boolean;
  onCerrar: () => void;
  onEliminar: () => Promise<string>;
}) {
  const [error, setError] = useState('');
  useEscape(onCerrar);
  const confirmar = async () => {
    setError('');
    const e = await onEliminar();
    if (e) setError(e);
  };
  return (
    <div className="apz-modal" onClick={onCerrar} role="alertdialog" aria-modal="true" aria-label="Eliminar apartado">
      <div className="apz-card chico" onClick={(e) => e.stopPropagation()}>
        <div className="apz-asa" aria-hidden />
        <div className="apz-elim">
          <span className="apz-elim-ico" aria-hidden><IcBorrar /></span>
          <h3>¿Eliminar este apartado?</h3>
          <p>
            Se borrará <b>{p.pieza}</b> de <b>{p.cliente}</b> (#{p.id.toUpperCase()}) de la hoja de cálculo
            {num(p.abonado) > 0 ? <>, junto con sus <b>{cop(num(p.abonado))}</b> de abonos registrados</> : null}.
            Esta acción no se puede deshacer.
          </p>
          {error && <p className="apz-err-box" role="alert">{error}</p>}
          <div className="apz-btns">
            <button type="button" className="rojo" disabled={ocupado} onClick={confirmar}>{ocupado ? 'Eliminando…' : 'Sí, eliminar'}</button>
            <button type="button" onClick={onCerrar}>Cancelar</button>
          </div>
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
.apz .apz-pieza { min-width: 220px; max-width: 300px; }
.apz .apz-nota { font-style: italic; }
.apz .apz-abo, .apz .apz-venc { min-width: 130px; }
.apz .apz-abo > *, .apz .apz-venc > * { display: block; margin-bottom: 6px; }
.apz .apz-abo > *:last-child, .apz .apz-venc > *:last-child { margin-bottom: 0; }
.apz-vacio { text-align: center; padding: 32px !important; opacity: .65; margin: 0; }
.apz-vacio-m { margin: 0; font-size: 13px; color: #6b7a72; text-align: center; padding: 8px 0; }

/* Foto de la pieza */
.apz-pz { display: flex; align-items: center; gap: 12px; }
.apz-img { display: block; width: 54px; height: 54px; flex: 0 0 54px; object-fit: cover; border-radius: 12px; border: 1px solid rgba(224,183,63,.4); background: #f3eedb; }
.apz-img.g { width: 76px; height: 76px; flex: 0 0 76px; border-radius: 14px; }
.apz-img.vacio { display: grid; place-items: center; font-size: 22px; color: #8a6d1f; background: rgba(224,183,63,.12); }
.apz-img-btn { padding: 0; border: 0; background: none; cursor: pointer; display: block; border-radius: 12px; }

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

/* Acciones: texto + iconos */
.apz-acc { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.apz-acc.full { flex-wrap: wrap; white-space: normal; }
.apz-acc button, .apz-btns button, .apz a.wa { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; text-decoration: none; line-height: 1.2; text-align: center; }
.apz a.wa { background: #25d366; border-color: #25d366; color: #07240f; font-weight: 700; }
.apz a.apz-wa { display: inline-grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; padding: 0; border-radius: 50%; background: #25d366; border: 1px solid #25d366; color: #07240f; text-decoration: none; transition: filter .15s; }
.apz a.apz-wa:hover { filter: brightness(.92); }
.apz-acc .apz-ic, .apz .apz-ic { display: inline-grid; place-items: center; width: 34px; height: 34px; padding: 0; flex: 0 0 34px; border-radius: 50%; border: 1px solid #b08d3c; background: none; color: inherit; cursor: pointer; transition: background .15s, color .15s; }
.apz .apz-ic { position: relative; }
.apz .apz-cnt { position: absolute; top: -6px; right: -6px; min-width: 17px; height: 17px; padding: 0 4px; box-sizing: border-box; display: grid; place-items: center; border-radius: 99px; background: #0b4a2e; color: #f3e2a6; border: 1.5px solid #fffdf8; font-size: 10px; font-weight: 800; line-height: 1; pointer-events: none; }
.apz .apz-ic:hover { background: rgba(224,183,63,.2); }
.apz .apz-ic.peligro { color: #a3261c; border-color: rgba(163,38,28,.55); }
.apz .apz-ic.peligro:hover { background: #a3261c; color: #fff; }
.apz .apz-ic.chico { width: 30px; height: 30px; flex-basis: 30px; }
.apz-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; }
.apz-btns .rojo { background: #a3261c; border-color: #a3261c; color: #fff; font-weight: 700; }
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
.apz-m-cab { width: 100%; display: flex; align-items: center; gap: 12px; padding: 14px 14px 6px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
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

/* Popups */
.apz-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.apz-card { position: relative; width: min(580px, 100%); max-height: 92vh; overflow: auto; padding: 22px; border-radius: 20px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: apz-in .25s ease both; }
.apz-card.chico { width: min(420px, 100%); }
.apz-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: -6px auto 2px; }
.apz-cab { display: flex; align-items: center; gap: 14px; padding-right: 34px; }
.apz-cab-tx { display: grid; gap: 3px; min-width: 0; }
.apz-cab h3 { margin: 0; font-size: 20px; line-height: 1.15; }
.apz-ref { font-size: 12px; font-weight: 700; letter-spacing: .05em; color: #8a6d1f; }
.apz-ref.claro { color: #6b7a72; font-weight: 500; letter-spacing: 0; }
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
.apz-err-box { margin: 0; padding: 9px 12px; border-radius: 10px; font-size: 12.5px; color: #b3372f; background: #fbeceb; border: 1px solid #efc2bd; }

/* Historial de pagos */
.apz-resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.apz-resumen > div { padding: 10px 12px; border-radius: 12px; background: #f6f2e4; min-width: 0; }
.apz-resumen small { display: block; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #6b7a72; margin-bottom: 3px; }
.apz-resumen b { font-size: 16px; color: #14201a; overflow-wrap: anywhere; }
.apz-resumen .ok b { color: #1f7a46; }
.apz-resumen .pend b { color: #a3261c; }
.apz-pagos { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
.apz-pagos li { position: relative; display: flex; align-items: center; gap: 12px; padding: 10px 0 10px 4px; border-top: 1px solid #f0ede3; }
.apz-pagos li:first-child { border-top: 0; }
.apz-pago-pto { width: 10px; height: 10px; flex: 0 0 10px; border-radius: 50%; background: #2e9e5e; box-shadow: 0 0 0 4px rgba(46,158,94,.15); }
.apz-pago-pto.gris { background: #b4b9b5; box-shadow: 0 0 0 4px rgba(150,150,150,.15); }
.apz-pago-tx { flex: 1; min-width: 0; display: grid; gap: 1px; }
.apz-pago-tx b { font-size: 15px; color: #14201a; }
.apz-pago-tx small { font-size: 11.5px; color: #6b7a72; }
.apz-conf { display: flex; gap: 6px; }
.apz-conf button { padding: 5px 11px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 11.5px; cursor: pointer; }
.apz-conf button.si { background: #a3261c; border-color: #a3261c; color: #fff; font-weight: 700; }

/* Eliminar */
.apz-elim { display: grid; gap: 10px; text-align: center; justify-items: center; padding: 4px 4px 2px; }
.apz-elim h3 { margin: 0; font-size: 19px; }
.apz-elim p { margin: 0; font-size: 13.5px; line-height: 1.5; color: #4f6159; }
.apz-elim .apz-btns { justify-content: center; }
.apz-elim-ico { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; color: #a3261c; background: rgba(163,38,28,.12); }
.apz-elim-ico svg { width: 24px; height: 24px; }

@media (max-width: 900px) { .apz-kpis { grid-template-columns: 1fr 1fr; } }
@media (max-width: 760px) {
  .apz-tabla { display: none; }
  .apz-cards { display: grid; }
  .apz-pag { justify-content: center; }
  .apz-pag-info, .apz-pag-tam { width: 100%; justify-content: center; text-align: center; }
  .apz-filtros-estado { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; width: 100%; }
  .apz-filtros-estado button { white-space: nowrap; flex: 0 0 auto; }
  .apz-modal { align-items: end; padding: 0; }
  .apz-card, .apz-card.chico { width: 100%; max-height: 92vh; border-radius: 22px 22px 0 0; padding: 14px 16px 22px; animation: apz-sube .3s cubic-bezier(.2,.7,.2,1) both; }
  .apz-asa { display: block; }
  .apz-campos > div { grid-template-columns: 1fr; gap: 2px; }
}
@keyframes apz-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 700px) {
  .apz-fila { grid-template-columns: 1fr; }
  .apz-busca { width: 100%; min-width: 0; }
  .apz-aviso { top: 8px; }
}
@media (max-width: 420px) { .apz-resumen { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .apz-aviso, .apz-spin, .apz-card, .apz-m-body { animation: none; } }
`;