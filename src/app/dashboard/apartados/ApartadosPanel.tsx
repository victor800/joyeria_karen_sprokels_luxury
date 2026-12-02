// 📁 RUTA: src/app/dashboard/apartados/ApartadosPanel.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  BellOff,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Gem,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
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

/** Color de acento de la tarjeta móvil según urgencia */
const tono = (p: Apartado) => {
  const e = efectivo(p);
  if (e === 'vencido') return 'rojo';
  if (e === 'entregado') return 'verde';
  if (e === 'cancelado') return 'gris';
  const d = diasHasta(p.vence);
  return !isNaN(d) && d <= 5 ? 'ambar' : 'oro';
};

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
  return (
    <span className={`apz-img vacio${grande ? ' g' : ''}`} aria-label="Sin foto">
      <Gem size={grande ? 28 : 22} strokeWidth={1.6} aria-hidden />
    </span>
  );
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

/** Popup: cierra con Escape y bloquea el scroll del fondo mientras está abierto */
function useModal(onCerrar: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', onKey);
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previo;
    };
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

  /** Acciones en la tabla de escritorio */
  const accionesEscritorio = (p: Apartado) => (
    <div className="apz-acc">
      <button type="button" onClick={() => abrir(p, 'detalle')}>Ver detalles</button>
      {p.telefono && (
        <a className="apz-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp" aria-label={`Escribir por WhatsApp a ${p.cliente}`} onClick={() => marcarVisto(p.id)}>
          <MessageCircle size={16} strokeWidth={1.9} aria-hidden />
        </a>
      )}
      <button type="button" className="apz-ic" title={`Historial de pagos (${cantPagos(p)})`} aria-label={`Historial de pagos de ${p.cliente}: ${cantPagos(p)} ${cantPagos(p) === 1 ? 'pago' : 'pagos'}`} onClick={() => abrir(p, 'pagos')}>
        <Wallet size={16} strokeWidth={1.9} aria-hidden />
        {cantPagos(p) > 0 && <span className="apz-cnt" aria-hidden>{cantPagos(p)}</span>}
      </button>
      <button type="button" className="apz-ic" title="Editar apartado" aria-label={`Editar apartado de ${p.cliente}`} onClick={() => abrir(p, 'editar')}>
        <Pencil size={16} strokeWidth={1.9} aria-hidden />
      </button>
      <button type="button" className="apz-ic peligro" title="Eliminar apartado" aria-label={`Eliminar apartado de ${p.cliente}`} onClick={() => abrir(p, 'eliminar')}>
        <Trash2 size={16} strokeWidth={1.9} aria-hidden />
      </button>
    </div>
  );

  /** Acciones en la tarjeta móvil: botones grandes con icono + etiqueta */
  const accionesMovil = (p: Apartado) => (
    <div className="apz-mac">
      <div className="apz-mac-grid">
        <button type="button" className="apz-mac-b" onClick={() => abrir(p, 'detalle')}>
          <Eye size={20} strokeWidth={1.8} aria-hidden />
          <span>Detalles</span>
        </button>
        <button type="button" className="apz-mac-b" onClick={() => abrir(p, 'pagos')} aria-label={`Pagos de ${p.cliente}: ${cantPagos(p)}`}>
          <Wallet size={20} strokeWidth={1.8} aria-hidden />
          <span>Pagos</span>
          {cantPagos(p) > 0 && <em className="apz-cnt" aria-hidden>{cantPagos(p)}</em>}
        </button>
        <button type="button" className="apz-mac-b" onClick={() => abrir(p, 'editar')}>
          <Pencil size={20} strokeWidth={1.8} aria-hidden />
          <span>Editar</span>
        </button>
        {p.telefono && (
          <a className="apz-mac-b wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" onClick={() => marcarVisto(p.id)}>
            <MessageCircle size={20} strokeWidth={1.8} aria-hidden />
            <span>WhatsApp</span>
          </a>
        )}
      </div>
      <button type="button" className="apz-mac-del" onClick={() => abrir(p, 'eliminar')}>
        <Trash2 size={15} strokeWidth={1.9} aria-hidden /> Eliminar apartado
      </button>
    </div>
  );

  const textoSync = sesionVencida
    ? 'Actualización detenida'
    : reintento > 0
      ? `Reconectando… (intento ${reintento + 1})`
      : ultima
        ? `Actualizado ${horaCorta(ultima)}`
        : 'Conectando…';

  return (
    <div className="apz">
      <style>{CSS}</style>

      {aviso && (
        <div className="apz-aviso" role="status">
          <span className="apz-aviso-ico" aria-hidden><Bell size={20} strokeWidth={1.8} /></span>
          <span className="apz-aviso-tx">
            <b>{aviso.n === 1 ? 'Nuevo apartado' : `${aviso.n} nuevos apartados`}</b>
            <small>{aviso.texto}</small>
          </span>
          <button type="button" onClick={() => { setAviso(null); setFiltro('todos'); setBusca(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Ver</button>
          <button type="button" className="x" onClick={() => setAviso(null)} aria-label="Cerrar aviso"><X size={18} aria-hidden /></button>
        </div>
      )}

      <div className="apz-kpis">
        <div><small>Activos</small><b>{vigentes.length}</b></div>
        <div className="apz-kpi-saldo"><small>Saldo por cobrar</small><b>{cop(saldoPorCobrar)}</b></div>
        <div className={vencenSemana ? 'alerta-ambar' : ''}><small>Vencen en 7 días</small><b>{vencenSemana}</b></div>
        <div className={vencidos ? 'alerta-roja' : ''}><small>Vencidos</small><b>{vencidos}</b></div>
      </div>

      <div className="apz-sync">
        <span className={`apz-punto ${sesionVencida ? 'off' : ''}`} aria-hidden />
        <span className="apz-sync-tx">
          {textoSync}
          <span className="apz-solo-pc">{!sesionVencida && reintento === 0 && ultima ? ` · se refresca cada ${INTERVALO_MS / 1000} s` : ''}</span>
        </span>
        <button type="button" className="apz-sync-b" onClick={() => cargar()} disabled={actualizando} aria-label="Actualizar ahora">
          <RefreshCw size={14} strokeWidth={2} className={actualizando ? 'apz-girar' : ''} aria-hidden />
          <span className="apz-txt">{actualizando ? 'Actualizando…' : 'Actualizar'}</span>
        </button>
        {permiso === 'default' && (
          <button type="button" className="apz-sync-b apz-activar" onClick={activarAvisos} aria-label="Activar avisos">
            <Bell size={14} strokeWidth={2} aria-hidden />
            <span className="apz-txt">Activar avisos</span>
          </button>
        )}
        {permiso === 'granted' && (
          <span className="apz-ok" title="Avisos activados">
            <Bell size={14} strokeWidth={2} aria-hidden />
            <span className="apz-txt">Avisos activados</span>
          </span>
        )}
        {permiso === 'denied' && (
          <span className="apz-off" title="Avisos bloqueados: actívalos en el candado de la barra de direcciones">
            <BellOff size={14} strokeWidth={2} aria-hidden />
            <span className="apz-txt">Avisos bloqueados: actívalos en el candado de la barra de direcciones</span>
          </span>
        )}
      </div>

      <div className="apz-barra">
        <label className="apz-busca-w">
          <Search size={18} strokeWidth={1.9} aria-hidden />
          <input className="apz-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, pieza, teléfono, APA-…" aria-label="Buscar apartados" />
        </label>
        <div className="apz-filtros apz-filtros-estado" role="group" aria-label="Filtrar por estado">
          <button type="button" className={filtro === 'todos' ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos <i>{rows.length}</i></button>
          {[...ESTADOS, { v: 'vencido', l: 'Vencido' }].map((e) => (
            <button type="button" key={e.v} className={filtro === e.v ? 'on' : ''} onClick={() => setFiltro(e.v)}>
              {e.l} <i>{cuenta(e.v)}</i>
            </button>
          ))}
        </div>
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
                <td>{accionesEscritorio(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil */}
      <div className="apz-cards">
        {cargando && <p className="apz-vacio">Cargando apartados…</p>}
        {!cargando && !lista.length && (
          <p className="apz-vacio">{rows.length ? 'Ningún apartado coincide con el filtro.' : 'Aún no hay apartados. Aparecerán aquí cuando un cliente use “Separar” en el catálogo.'}</p>
        )}
        {visibles.map((p) => {
          const abierta = abiertas.has(p.id);
          const e = efectivo(p);
          return (
            <article key={p.id} className={`apz-m t-${tono(p)}${nuevos.has(p.id) ? ' apz-nueva' : ''}${abierta ? ' abierta' : ''}`}>
              <button type="button" className="apz-m-cab" onClick={() => alternarAbierta(p.id)} aria-expanded={abierta}>
                <Miniatura p={p} />
                <span className="apz-m-tit">
                  <b>
                    <span className="apz-m-pieza">{p.pieza}</span>
                    {nuevos.has(p.id) && <span className="apz-badge">Nuevo</span>}
                  </b>
                  <span className="apz-m-cli">{p.cliente} · {p.id.toUpperCase()}</span>
                  <span className="apz-m-chips">
                    <span className={`apz-estado-chip e-${e}`}>{ETIQ[e] ?? p.estado}</span>
                    <ChipVence p={p} />
                  </span>
                </span>
                <ChevronDown className="apz-chev" size={20} strokeWidth={2} aria-hidden />
              </button>

              <div className="apz-m-res">
                <div className="apz-m-saldo">
                  <small>{saldo(p) > 0 ? 'Saldo pendiente' : 'Saldo'}</small>
                  <b>{cop(saldo(p))}</b>
                </div>
                <Abono p={p} />
              </div>

              {abierta && (
                <div className="apz-m-body">
                  <dl className="apz-m-cifras">
                    <div><dt>Total</dt><dd>{cop(num(p.total))}</dd></div>
                    <div><dt>Abonado</dt><dd>{cop(num(p.abonado))}</dd></div>
                    <div><dt>Vence</dt><dd>{fechaVence(p.vence)}</dd></div>
                  </dl>

                  <ul className="apz-info">
                    {p.telefono && (
                      <li><Phone size={16} strokeWidth={1.8} aria-hidden /><a href={`tel:${p.telefono}`}>{p.telefono}</a></li>
                    )}
                    {p.correo && (
                      <li><Mail size={16} strokeWidth={1.8} aria-hidden /><a href={`mailto:${p.correo}`}>{p.correo}</a></li>
                    )}
                    <li><CalendarClock size={16} strokeWidth={1.8} aria-hidden /><span>Separó el {fechaCorta(p.fecha)} · {p.dias} días</span></li>
                    {p.tamano && <li><Gem size={16} strokeWidth={1.8} aria-hidden /><span>Tamaño {p.tamano}</span></li>}
                  </ul>

                  {p.nota && <p className="apz-nota-c">“{p.nota}”</p>}

                  <div className="apz-m-estado">
                    <small>Estado</small>
                    <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(v) => guardar(p.id, { estado: v })} />
                  </div>

                  {accionesMovil(p)}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {lista.length > 0 && (
        <nav className="apz-pag" aria-label="Paginación">
          <span className="apz-pag-info">{desde}–{hasta} de {lista.length}</span>
          <div className="apz-pag-ctl">
            <button type="button" className="apz-solo-pc-b" onClick={() => setPag(1)} disabled={pagina === 1} aria-label="Primera página"><ChevronsLeft size={16} aria-hidden /></button>
            <button type="button" onClick={() => setPag(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">
              <ChevronLeft size={16} aria-hidden /><span className="apz-txt-pag">Anterior</span>
            </button>
            <span className="apz-pag-n">{pagina} / {totalPag}</span>
            <button type="button" onClick={() => setPag(pagina + 1)} disabled={pagina === totalPag} aria-label="Página siguiente">
              <span className="apz-txt-pag">Siguiente</span><ChevronRight size={16} aria-hidden />
            </button>
            <button type="button" className="apz-solo-pc-b" onClick={() => setPag(totalPag)} disabled={pagina === totalPag} aria-label="Última página"><ChevronsRight size={16} aria-hidden /></button>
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
      <button type="button" className="apz-x" onClick={onCerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button>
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
  useModal(onCerrar);

  const sinCambios = vence === p.vence && nota === p.nota_interna;

  return (
    <div className="apz-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Apartado de ${p.cliente}`}>
      <div className="apz-card" onClick={(e) => e.stopPropagation()}>
        <CabModal p={p} onCerrar={onCerrar} sub={
          <div className="apz-cab-meta">
            <span className={`apz-estado-chip e-${efectivo(p)}`}>{ETIQ[efectivo(p)] ?? p.estado}</span>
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

        <div className="apz-btns apz-pie">
          <button type="button" className="pri" disabled={guardando || sinCambios} onClick={() => onGuardar({ vence, nota_interna: nota })}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          {p.telefono && (
            <a className="apz-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp" aria-label={`Escribir por WhatsApp a ${p.cliente}`}>
              <MessageCircle size={18} strokeWidth={1.9} aria-hidden />
            </a>
          )}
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
  useModal(onCerrar);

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
        <CabModal p={p} onCerrar={onCerrar} sub={<span className={`apz-estado-chip e-${efectivo(p)}`}>{ETIQ[efectivo(p)] ?? p.estado}</span>} />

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
                  <button type="button" className="apz-ic chico peligro" title="Quitar este pago" aria-label={`Quitar pago de ${cop(x.v)}`} onClick={() => setQuitando(x.id)}>
                    <Trash2 size={15} strokeWidth={1.9} aria-hidden />
                  </button>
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
            <div className="apz-btns apz-pie">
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
  useModal(onCerrar);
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
        <button type="button" className="apz-x" onClick={onCerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button>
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
        <div className="apz-btns apz-pie">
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
  useModal(onCerrar);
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
          <span className="apz-elim-ico" aria-hidden><Trash2 size={24} strokeWidth={1.8} /></span>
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
.apz { display: grid; gap: 16px; min-width: 0; }
.apz * { -webkit-tap-highlight-color: transparent; }
.apz svg { flex: 0 0 auto; }

/* KPIs */
.apz-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.apz-kpis div { padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(224,183,63,.3); background: rgba(15,95,59,.22); min-width: 0; }
.apz-kpis small { display: block; font-size: 11.5px; letter-spacing: .06em; opacity: .75; }
.apz-kpis b { font-size: 26px; font-weight: 600; overflow-wrap: anywhere; }
.apz-kpis .alerta-ambar { border-color: rgba(224,160,40,.7); }
.apz-kpis .alerta-ambar b { color: #f0c04a; }
.apz-kpis .alerta-roja { border-color: rgba(220,80,70,.7); background: rgba(163,38,28,.18); }
.apz-kpis .alerta-roja b { color: #ff8f86; }

/* Aviso de nuevo apartado */
.apz-aviso { position: sticky; top: 12px; z-index: 30; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px;
  background: linear-gradient(135deg, #0f5f3b, #0b4a2e); color: #f4efdc; border: 1px solid #e0b73f; box-shadow: 0 14px 34px rgba(0,0,0,.35); animation: apz-in .4s cubic-bezier(.2,.7,.2,1) both; }
.apz-aviso-ico { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 50%; color: #f0d680; background: rgba(224,183,63,.18); }
.apz-aviso-tx { flex: 1; display: grid; gap: 2px; min-width: 0; }
.apz-aviso-tx b { font-size: 14.5px; color: #f0d680; }
.apz-aviso-tx small { font-size: 12.5px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apz-aviso button { padding: 8px 18px; border-radius: 99px; border: 0; background: linear-gradient(135deg, #f0d680, #e0b73f); color: #1c1608; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.apz-aviso button.x { padding: 0; width: 34px; height: 34px; display: grid; place-items: center; background: none; color: #f4efdc; }
@keyframes apz-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
@keyframes apz-giro { to { transform: rotate(360deg); } }
.apz-girar { animation: apz-giro .8s linear infinite; }

/* Estado de sincronización */
.apz-sync { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.apz-sync-tx { opacity: .85; min-width: 0; }
.apz-sync-b, .apz-ok, .apz-off { display: inline-flex; align-items: center; gap: 6px; }
.apz-sync-b { padding: 6px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12px; cursor: pointer; }
.apz-sync-b:disabled { opacity: .6; cursor: progress; }
.apz-sync .apz-activar { background: #e0b73f; border-color: #e0b73f; color: #1c1608; font-weight: 700; }
.apz-ok { color: #2e9e5e; font-weight: 600; }
.apz-off { color: #e0685d; font-size: 12px; }
.apz-punto { width: 8px; height: 8px; flex: 0 0 8px; border-radius: 50%; background: #2ecc71; box-shadow: 0 0 0 0 rgba(46,204,113,.6); animation: apz-pulso 2s infinite; }
.apz-punto.off { background: #a3261c; animation: none; }
@keyframes apz-pulso { 0% { box-shadow: 0 0 0 0 rgba(46,204,113,.55); } 70% { box-shadow: 0 0 0 8px rgba(46,204,113,0); } 100% { box-shadow: 0 0 0 0 rgba(46,204,113,0); } }

/* Búsqueda y filtros */
.apz-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.apz-filtros { display: flex; flex-wrap: wrap; gap: 8px; }
.apz-filtros button { display: inline-flex; align-items: center; gap: 7px; padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.4); background: none; color: inherit; cursor: pointer; font: inherit; font-size: 12.5px; }
.apz-filtros button i { font-style: normal; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 99px; background: rgba(224,183,63,.2); }
.apz-filtros button.on { background: #e0b73f; color: #1c1608; border-color: #e0b73f; font-weight: 600; }
.apz-filtros button.on i { background: rgba(28,22,8,.18); }
.apz-busca-w { position: relative; display: block; order: 2; }
.apz-busca-w svg { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: #8a6d1f; pointer-events: none; }
.apz-busca { min-width: 280px; padding: 9px 14px 9px 40px; border-radius: 99px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 16px; box-sizing: border-box; }
.apz-filtros-estado { order: 1; }
.apz-error { margin: 0; padding: 10px 14px; border-radius: 10px; background: rgba(163,38,28,.12); color: #e0685d; font-size: 13px; font-weight: 600; }

/* Tabla de escritorio */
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
.apz-img.vacio { display: grid; place-items: center; color: #8a6d1f; background: rgba(224,183,63,.12); }
.apz-img-btn { padding: 0; border: 0; background: none; cursor: pointer; display: block; border-radius: 12px; }

.apz tr.apz-nueva td { background: rgba(224,183,63,.14); }
.apz tr.apz-nueva td:first-child { box-shadow: inset 4px 0 0 #e0b73f; }
.apz-badge { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #1c1608; background: #e0b73f; vertical-align: middle; }
.apz-tag { display: block; width: fit-content; margin: 3px 0 2px; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 600; border: 1px solid rgba(224,183,63,.5); color: #d9b24a; background: rgba(224,183,63,.12); }

/* Chips de estado y vencimiento */
.apz-estado-chip { display: inline-flex; align-items: center; width: fit-content; padding: 3px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 700; color: #1c1608; background: #e0b73f; white-space: nowrap; }
.apz-estado-chip.e-vencido { color: #fff; background: #a3261c; }
.apz-estado-chip.e-entregado { color: #fff; background: #1f8a4d; }
.apz-estado-chip.e-cancelado { color: #fff; background: #5d6f68; }
.apz-vence { display: inline-block; width: fit-content; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; color: #1f6d41; background: rgba(46,158,94,.14); white-space: nowrap; }
.apz-vence.ambar { color: #8a5a00; background: rgba(224,160,40,.2); }
.apz-vence.rojo { color: #a3261c; background: rgba(163,38,28,.13); }
.apz-m .apz-vence { color: #8fe0b2; background: rgba(46,158,94,.2); }
.apz-m .apz-vence.ambar { color: #f2c75c; background: rgba(224,160,40,.2); }
.apz-m .apz-vence.rojo { color: #ff9b92; background: rgba(163,38,28,.28); }

.apz select, .apz input, .apz textarea { padding: 8px 10px; border-radius: 10px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 13px; }
.apz select:disabled { opacity: .6; }
.apz-sel { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.apz-sel select { min-width: 140px; }
.apz-sel small { opacity: .75; font-size: 11.5px; }
.apz-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(224,183,63,.3); border-top-color: #e0b73f; animation: apz-giro .7s linear infinite; flex: 0 0 16px; }

/* Barra de progreso del abono */
.apz-prog { display: flex; align-items: center; gap: 8px; min-width: 100px; }
.apz-prog-bar { flex: 1; height: 7px; border-radius: 99px; background: rgba(224,183,63,.2); overflow: hidden; }
.apz-prog-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f0d680, #e0b73f); transition: width .5s ease; }
.apz-prog-bar i.full { background: linear-gradient(90deg, #2e9e5e, #2ecc71); }
.apz-prog span { font-size: 11.5px; font-weight: 700; opacity: .8; min-width: 34px; text-align: right; }

/* Acciones de escritorio */
.apz-acc { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.apz-acc > button:not(.apz-ic) { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; line-height: 1.2; }
.apz a.apz-wa { display: inline-grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; padding: 0; border-radius: 50%; background: #25d366; border: 1px solid #25d366; color: #07240f; text-decoration: none; transition: filter .15s; }
.apz a.apz-wa:hover { filter: brightness(.92); }
.apz .apz-ic { position: relative; display: inline-grid; place-items: center; width: 34px; height: 34px; padding: 0; flex: 0 0 34px; border-radius: 50%; border: 1px solid #b08d3c; background: none; color: inherit; cursor: pointer; transition: background .15s, color .15s; }
.apz .apz-cnt { position: absolute; top: -6px; right: -6px; min-width: 17px; height: 17px; padding: 0 4px; box-sizing: border-box; display: grid; place-items: center; border-radius: 99px; background: #0b4a2e; color: #f3e2a6; border: 1.5px solid #fffdf8; font-size: 10px; font-weight: 800; font-style: normal; line-height: 1; pointer-events: none; }
.apz .apz-ic:hover { background: rgba(224,183,63,.2); }
.apz .apz-ic.peligro { color: #e0685d; border-color: rgba(224,104,93,.55); }
.apz .apz-ic.peligro:hover { background: #a3261c; color: #fff; }
.apz-card .apz-ic.peligro { color: #a3261c; }
.apz .apz-ic.chico { width: 30px; height: 30px; flex-basis: 30px; }
.apz-btns { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.apz-btns button { padding: 10px 16px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 13px; cursor: pointer; line-height: 1.2; text-align: center; }
.apz-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; font-weight: 600; }
.apz-btns .rojo { background: #a3261c; border-color: #a3261c; color: #fff; font-weight: 700; }
.apz-btns button:disabled { opacity: .5; cursor: not-allowed; }
.apz button:focus-visible, .apz a:focus-visible, .apz select:focus-visible, .apz input:focus-visible, .apz textarea:focus-visible { outline: 2px solid #e0b73f; outline-offset: 2px; }

/* Campos (popups) */
.apz-campos { margin: 0; display: grid; gap: 6px; }
.apz-campos > div { display: grid; grid-template-columns: 110px 1fr; gap: 8px; align-items: baseline; padding: 6px 10px; border-radius: 10px; background: rgba(224,183,63,.1); }
.apz-campos dt { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; opacity: .65; }
.apz-campos dd { margin: 0; font-size: 13px; word-break: break-word; }
.apz-campos.fila { grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
.apz-campos.fila > div { grid-template-columns: 1fr; gap: 2px; }
.apz-nota-c { margin: 0; font-size: 13px; font-style: italic; opacity: .85; }

/* Paginación */
.apz-pag { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 12.5px; }
.apz-pag-info { opacity: .75; }
.apz-pag-ctl { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.apz-pag-ctl button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; }
.apz-pag-ctl button:disabled { opacity: .35; cursor: not-allowed; }
.apz-pag-n { padding: 0 8px; font-weight: 600; }
.apz-pag-tam { display: flex; align-items: center; gap: 8px; opacity: .85; }

/* ───────── Tarjetas móviles ───────── */
.apz-cards { display: none; gap: 12px; }
.apz-m { --acento: #e0b73f; position: relative; border-radius: 18px; border: 1px solid rgba(224,183,63,.25); background: rgba(15,95,59,.16); overflow: hidden; transition: border-color .2s, background .2s; }
.apz-m::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--acento); }
.apz-m.t-rojo { --acento: #d9473b; }
.apz-m.t-ambar { --acento: #f0a52a; }
.apz-m.t-verde { --acento: #2e9e5e; }
.apz-m.t-gris { --acento: #6f817a; }
.apz-m.abierta { background: rgba(15,95,59,.26); border-color: rgba(224,183,63,.45); }
.apz-m.apz-nueva { border-color: #e0b73f; box-shadow: 0 0 0 1px rgba(224,183,63,.55); }
.apz-m-cab { width: 100%; display: flex; align-items: center; gap: 12px; padding: 14px 12px 8px 16px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 44px; }
.apz-m-tit { flex: 1; min-width: 0; display: grid; gap: 4px; }
.apz-m-tit b { font-size: 15px; line-height: 1.25; display: flex; align-items: center; gap: 6px; min-width: 0; }
.apz-m-pieza { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.apz-m-tit .apz-badge { margin: 0; flex: 0 0 auto; }
.apz-m-cli { font-size: 12.5px; opacity: .72; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.apz-m-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.apz-chev { opacity: .7; transition: transform .25s ease; }
.apz-m.abierta .apz-chev { transform: rotate(180deg); }
.apz-m-res { display: flex; align-items: center; gap: 14px; padding: 6px 16px 14px; }
.apz-m-saldo { display: grid; gap: 1px; min-width: 0; }
.apz-m-saldo small { font-size: 10.5px; letter-spacing: .06em; opacity: .65; text-transform: none; }
.apz-m-saldo b { font-size: 17px; font-weight: 700; }
.apz-m-res .apz-prog { flex: 1; min-width: 0; }
.apz-m-body { display: grid; gap: 14px; padding: 14px 16px 16px; border-top: 1px dashed rgba(224,183,63,.35); animation: apz-in .25s ease both; }
.apz-m-cifras { margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.apz-m-cifras > div { padding: 9px 10px; border-radius: 12px; background: rgba(0,0,0,.18); min-width: 0; }
.apz-m-cifras dt { font-size: 10.5px; opacity: .65; margin-bottom: 2px; }
.apz-m-cifras dd { margin: 0; font-size: 13px; font-weight: 700; overflow-wrap: anywhere; }
.apz-info { list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; }
.apz-info li { display: flex; align-items: center; gap: 10px; font-size: 13.5px; min-width: 0; }
.apz-info li svg { color: #e0b73f; }
.apz-info li a, .apz-info li span { color: inherit; min-width: 0; overflow-wrap: anywhere; }
.apz-info li a { text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(224,183,63,.6); }
.apz-m-body .apz-nota-c { padding: 10px 12px; border-radius: 12px; background: rgba(0,0,0,.18); border-left: 3px solid rgba(224,183,63,.6); }
.apz-m-estado { display: grid; gap: 6px; }
.apz-m-estado > small { font-size: 11px; font-weight: 700; letter-spacing: .06em; opacity: .65; }
.apz-m-estado .apz-sel select { flex: 1; min-height: 44px; }

/* Acciones móviles */
.apz-mac { display: grid; gap: 10px; }
.apz-mac-grid { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
.apz-mac-b { position: relative; display: grid; justify-items: center; align-content: center; gap: 5px; min-height: 62px; padding: 8px 4px; border-radius: 14px; border: 1px solid rgba(224,183,63,.4); background: rgba(224,183,63,.08); color: inherit; font: inherit; font-size: 11.5px; font-weight: 600; text-decoration: none; cursor: pointer; transition: background .15s, transform .1s; }
.apz-mac-b:active { transform: scale(.97); background: rgba(224,183,63,.22); }
.apz-mac-b.wa { background: #25d366; border-color: #25d366; color: #07240f; }
.apz-mac-b .apz-cnt { top: 5px; right: 8px; border-color: #0f3d28; background: #e0b73f; color: #1c1608; }
.apz-mac-del { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 42px; border: 0; border-radius: 12px; background: none; color: #ff9b92; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.apz-mac-del:active { background: rgba(163,38,28,.25); }

/* ───────── Popups ───────── */
.apz-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.apz-card { position: relative; width: min(580px, 100%); max-height: 92vh; max-height: 92dvh; overflow: auto; overscroll-behavior: contain; padding: 22px; border-radius: 20px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; align-content: start; box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: apz-in .25s ease both; }
.apz-card.chico { width: min(420px, 100%); }
.apz-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: -6px auto 2px; }
.apz-cab { display: flex; align-items: center; gap: 14px; padding-right: 34px; }
.apz-cab-tx { display: grid; gap: 3px; min-width: 0; }
.apz-cab h3 { margin: 0; font-size: 20px; line-height: 1.15; }
.apz-ref { font-size: 12px; font-weight: 700; letter-spacing: .05em; color: #8a6d1f; }
.apz-ref.claro { color: #6b7a72; font-weight: 500; letter-spacing: 0; }
.apz-cab-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.apz-estado-box { display: grid; gap: 10px; padding: 12px; border-radius: 14px; background: #f6f2e4; }
.apz-card .apz-campos > div { background: #fff; }
.apz-sec { border: 1px solid #ece4cc; border-radius: 14px; background: #fff; }
.apz-sec > summary { cursor: pointer; list-style: none; padding: 14px; font-size: 13px; font-weight: 700; color: #4f6159; display: flex; justify-content: space-between; align-items: center; min-height: 20px; }
.apz-sec > summary::-webkit-details-marker { display: none; }
.apz-sec > summary::after { content: ''; width: 8px; height: 8px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(45deg) translateY(-2px); transition: transform .2s; }
.apz-sec[open] > summary::after { transform: rotate(225deg) translateY(-2px); }
.apz-sec-body { display: grid; gap: 10px; padding: 0 14px 14px; }
.apz-card label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; color: #4f6159; }
.apz-card label input, .apz-card label textarea { width: 100%; font-weight: 400; font-size: 16px; box-sizing: border-box; }
.apz-fila { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.apz-link { width: fit-content; border: 0; background: none; padding: 0; color: #0b4a2e; font: inherit; font-size: 12.5px; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.apz-x { position: absolute; top: 10px; right: 10px; z-index: 2; width: 40px; height: 40px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; cursor: pointer; color: #4f6159; }
.apz-x:hover { background: #f1ecd9; }
.apz-err-box { margin: 0; padding: 9px 12px; border-radius: 10px; font-size: 12.5px; color: #b3372f; background: #fbeceb; border: 1px solid #efc2bd; }
.apz-card .apz-vence { color: #1f6d41; }
.apz-card .apz-vence.ambar { color: #8a5a00; }
.apz-card .apz-vence.rojo { color: #a3261c; }
.apz-card .apz-btns a.apz-wa { width: 40px; height: 40px; flex-basis: 40px; }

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
.apz-conf button { padding: 6px 12px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 11.5px; cursor: pointer; }
.apz-conf button.si { background: #a3261c; border-color: #a3261c; color: #fff; font-weight: 700; }

/* Eliminar */
.apz-elim { display: grid; gap: 10px; text-align: center; justify-items: center; padding: 4px 4px 2px; }
.apz-elim h3 { margin: 0; font-size: 19px; }
.apz-elim p { margin: 0; font-size: 13.5px; line-height: 1.5; color: #4f6159; }
.apz-elim .apz-btns { justify-content: center; width: 100%; }
.apz-elim-ico { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; color: #a3261c; background: rgba(163,38,28,.12); }

/* ───────── Responsive ───────── */
@media (min-width: 761px) {
  .apz-txt-pag { display: inline; }
}
@media (max-width: 900px) { .apz-kpis { grid-template-columns: 1fr 1fr; } }
@media (max-width: 760px) {
  .apz { gap: 12px; }
  .apz-tabla, .apz-solo-pc, .apz-solo-pc-b { display: none; }
  .apz-cards { display: grid; }

  /* KPIs compactos */
  .apz-kpis { gap: 8px; }
  .apz-kpis div { padding: 10px 12px; border-radius: 14px; }
  .apz-kpis small { font-size: 11px; letter-spacing: .02em; }
  .apz-kpis b { font-size: 21px; line-height: 1.2; }

  /* Sincronización en una sola línea */
  .apz-sync { flex-wrap: nowrap; gap: 8px; }
  .apz-sync-tx { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
  .apz-sync-b, .apz-ok, .apz-off { flex: 0 0 auto; }
  .apz-sync-b { width: 38px; height: 38px; padding: 0; justify-content: center; }
  .apz-txt { display: none; }

  /* Búsqueda arriba, filtros deslizables debajo */
  .apz-barra { display: grid; gap: 10px; }
  .apz-busca-w { order: 1; }
  .apz-busca { width: 100%; min-width: 0; min-height: 46px; }
  .apz-filtros-estado { order: 2; flex-wrap: nowrap; overflow-x: auto; margin: 0 calc(-1 * clamp(16px, 3.2vw, 40px)); padding: 2px clamp(16px, 3.2vw, 40px) 6px; scroll-snap-type: x proximity; scrollbar-width: none; }
  .apz-filtros-estado::-webkit-scrollbar { display: none; }
  .apz-filtros-estado button { flex: 0 0 auto; white-space: nowrap; min-height: 38px; scroll-snap-align: start; }

  /* Paginación */
  .apz-pag { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; }
  .apz-pag-info { justify-self: start; }
  .apz-pag-tam { justify-self: end; }
  .apz-pag-ctl { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; }
  .apz-pag-ctl button { min-height: 44px; }
  .apz-pag-n { text-align: center; }

  /* Formularios sin zoom en iOS */
  .apz select, .apz input, .apz textarea { font-size: 16px; }

  /* Popups como hoja inferior */
  .apz-modal { align-items: end; padding: 0; }
  .apz-card, .apz-card.chico { width: 100%; max-height: 92vh; max-height: 92dvh; border-radius: 24px 24px 0 0; padding: 14px 16px 0; animation: apz-sube .3s cubic-bezier(.2,.7,.2,1) both; }
  .apz-card > :last-child { margin-bottom: calc(18px + env(safe-area-inset-bottom, 0px)); }
  .apz-asa { display: block; }
  .apz-x { top: 18px; }
  .apz-campos > div { grid-template-columns: 1fr; gap: 2px; }
  .apz-card .apz-pie { position: sticky; bottom: 0; z-index: 3; margin: 4px -16px 0; padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px)); background: #fffdf8; border-top: 1px solid #ece4cc; flex-wrap: nowrap; }
  .apz-card > .apz-pie:last-child { margin-bottom: 0; }
  .apz-card .apz-pie button { flex: 1; min-height: 46px; }
  .apz-card .apz-pie a.apz-wa { width: 46px; height: 46px; flex-basis: 46px; }
  .apz-card .apz-btns button { min-height: 44px; }
  .apz-card .apz-sec > summary { min-height: 24px; }
  .apz-elim .apz-btns { flex-direction: column-reverse; }
  .apz-elim .apz-btns button { width: 100%; min-height: 48px; }
}
@keyframes apz-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 700px) {
  .apz-fila { grid-template-columns: 1fr; }
  .apz-aviso { top: 8px; }
}
@media (max-width: 420px) {
  .apz-resumen { grid-template-columns: 1fr; }
  .apz-m-cifras { grid-template-columns: 1fr 1fr; }
  .apz-m-cifras > div:last-child { grid-column: 1 / -1; }
  .apz-img { width: 48px; height: 48px; flex-basis: 48px; }
}
@media (prefers-reduced-motion: reduce) { .apz-aviso, .apz-spin, .apz-card, .apz-m-body, .apz-girar, .apz-punto { animation: none; } .apz-chev, .apz-prog-bar i { transition: none; } }
`;