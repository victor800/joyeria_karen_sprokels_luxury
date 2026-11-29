// 📁 RUTA: src/app/dashboard/personalizados/PersonalizadosPanel.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
const INTERVALO_MS = 60_000;
/** Tiempo que se protege un cambio local mientras la hoja lo refleja */
const PROTEGER_MS = 90_000;

type Est = { v: string; l: string };
type TipoModal = 'mensaje' | 'detalle' | 'editar' | 'eliminar';

/** Flujo de joyas a medida / cotización general */
const ESTADOS_GENERAL: Est[] = [
  { v: 'nuevo', l: 'Nuevo' },
  { v: 'en_diseno', l: 'En diseño' },
  { v: 'cotizado', l: 'Cotizado' },
  { v: 'en_fabricacion', l: 'En fabricación' },
  { v: 'listo', l: 'Listo para entrega' },
  { v: 'entregado', l: 'Entregado' },
];

/** Flujo del taller / reparaciones */
const ESTADOS_TALLER: Est[] = [
  { v: 'nuevo', l: 'Nuevo' },
  { v: 'cotizado', l: 'Cotizado' },
  { v: 'en_reparacion', l: 'En reparación' },
  { v: 'listo', l: 'Listo para entrega' },
  { v: 'entregado', l: 'Entregado' },
];

/** Todos los estados posibles (para filtros y etiquetas) */
const TODOS_ESTADOS: Est[] = [
  { v: 'nuevo', l: 'Nuevo' },
  { v: 'cotizado', l: 'Cotizado' },
  { v: 'en_diseno', l: 'En diseño' },
  { v: 'en_fabricacion', l: 'En fabricación' },
  { v: 'en_reparacion', l: 'En reparación' },
  { v: 'listo', l: 'Listo para entrega' },
  { v: 'entregado', l: 'Entregado' },
];

/** Estados que cuentan como "En proceso" */
const EN_PROCESO = ['en_diseno', 'en_fabricacion', 'en_reparacion'];

/** Tarjetas de resumen (también sirven de filtro rápido) */
const KPIS: Est[] = [
  { v: 'nuevo', l: 'Nuevos' },
  { v: 'cotizado', l: 'Cotizados' },
  { v: 'en_proceso', l: 'En proceso' },
  { v: 'listo', l: 'Listos para entrega' },
];

/** Estado de pago */
const PAGOS: Est[] = [
  { v: 'sin_pago', l: 'Sin pago' },
  { v: 'anticipo', l: 'Anticipo' },
  { v: 'pagado', l: 'Pagado' },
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

const TAMANOS = [10, 20, 50];
const CLAVE_LEIDOS = 'pzd-leidos';

const etiqueta = (v: string) => TODOS_ESTADOS.find((e) => e.v === v)?.l ?? v;
const etiquetaClase = (v: string) => CLASES.find((c) => c.v === v)?.l ?? 'Joya a medida';
const esClaseTaller = (c?: string) => c === 'taller' || c === 'reparacion';
const flujo = (p: Personalizado): Est[] => (esClaseTaller(p.clase) ? ESTADOS_TALLER : ESTADOS_GENERAL);

/** Porcentaje de avance según el estado dentro de su flujo */
const progreso = (p: Personalizado) => {
  const lista = flujo(p);
  const i = lista.findIndex((e) => e.v === p.estado);
  return i < 0 ? 0 : Math.round(((i + 1) / lista.length) * 100);
};

const num = (s?: string) => Number(s) || 0;
const copN = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
const cop = (n: string) => (n ? copN(Number(n)) : '—');
const pagoDe = (p: Personalizado) => (PAGOS.some((x) => x.v === p.pago) ? p.pago : 'sin_pago');
const saldoDe = (p: Personalizado) => Math.max(0, num(p.precio) - num(p.anticipo));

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

/** Líneas que se guardan aparte en la hoja (no son parte del mensaje del cliente) */
const ES_EXTRA = /^(Correo|Entrega|Dirección): /;
const ideaLimpia = (idea: string) =>
  (idea || '')
    .split('\n')
    .filter((l) => !ES_EXTRA.test(l))
    .join('\n')
    .trim();

/**
 * Ordena el texto libre de la solicitud:
 * "descripción\n\nNotas del cliente: x\nValor de referencia: y"
 * → { texto, campos: [{k:'Notas del cliente', v:'x'}, ...] }
 */
function parsearIdea(idea: string): { texto: string; campos: { k: string; v: string }[] } {
  const texto: string[] = [];
  const campos: { k: string; v: string }[] = [];
  for (const crudo of ideaLimpia(idea).split('\n')) {
    const linea = crudo.trim();
    if (!linea) continue;
    const m = linea.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]{3,28}):\s*(.*)$/);
    if (m) {
      campos.push({ k: m[1].trim(), v: m[2].trim() });
    } else if (campos.length) {
      campos[campos.length - 1].v += ` ${linea}`;
    } else {
      texto.push(linea);
    }
  }
  return { texto: texto.join('\n'), campos };
}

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
  const lineas = [
    `Hola ${p.cliente} 👋`,
    `Te escribimos por tu solicitud de *${que}* (ref. ${p.id.toUpperCase()}).`,
    esClaseTaller(p.clase)
      ? 'Ya revisamos tu pieza y te compartimos el diagnóstico y la cotización:'
      : 'Ya revisamos tu pedido y te compartimos la cotización:',
  ];
  if (num(p.precio) > 0) {
    lineas.push(`Valor: ${copN(num(p.precio))}`);
    if (num(p.anticipo) > 0) lineas.push(`Anticipo recibido: ${copN(num(p.anticipo))} · Saldo: ${copN(saldoDe(p))}`);
  }
  return `https://wa.me/${t}?text=${encodeURIComponent(lineas.join('\n'))}`;
}

/* ───────────────────────── Iconos ───────────────────────── */
const Ico = ({ children, size = 16 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const IcWhatsApp = () => (
  <Ico size={18}>
    <path d="M3 21l1.65-4.9A9 9 0 1 1 8 19.4L3 21z" />
    <path d="M9.2 8.6c-.5.6-.5 1.5 0 2.5 1 2 2.6 3.2 4.6 3.8.8.2 1.5-.1 1.9-.8l-1.6-.9-.9.6c-1.1-.5-2-1.4-2.5-2.5l.6-.9-.9-1.6c-.4 0-.9.3-1.2.8z" />
  </Ico>
);
const IcEditar = () => (<Ico><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="m13.5 6.5 4 4" /></Ico>);
const IcBorrar = () => (<Ico><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></Ico>);
const IcMensaje = () => (<Ico size={14}><path d="M4 5h16v11H9l-5 4V5z" /></Ico>);
const IcBuscar = () => (<Ico><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Ico>);
const IcRefrescar = () => (<Ico><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></Ico>);
const IcSonido = () => (<Ico><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /></Ico>);
const IcCampana = () => (<Ico size={14}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z" /><path d="M10 21h4" /></Ico>);

/* ───────────────────────── Piezas pequeñas reutilizables ───────────────────────── */

function Progreso({ p }: { p: Personalizado }) {
  const pct = progreso(p);
  return (
    <div className="pzd-prog" title={`${etiqueta(p.estado)} · ${pct}%`}>
      <div className="pzd-prog-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <i className={pct === 100 ? 'full' : ''} style={{ width: `${pct}%` }} />
      </div>
      <span>{pct}%</span>
    </div>
  );
}

function SelectorEstado({
  p,
  ocupado,
  onCambiar,
}: {
  p: Personalizado;
  ocupado: boolean;
  onCambiar: (estado: string) => void;
}) {
  const lista = flujo(p);
  const extra = lista.some((e) => e.v === p.estado) ? [] : [{ v: p.estado, l: etiqueta(p.estado) }];
  return (
    <span className="pzd-sel">
      <select
        value={p.estado}
        disabled={ocupado}
        onChange={(e) => onCambiar(e.target.value)}
        aria-label={`Estado de ${p.cliente}`}
      >
        {[...extra, ...lista].map((e) => (
          <option key={e.v} value={e.v}>{e.l}</option>
        ))}
      </select>
      {ocupado && (
        <>
          <i className="pzd-spin" aria-hidden />
          <small>Actualizando…</small>
        </>
      )}
    </span>
  );
}

function ChipPago({ p }: { p: Personalizado }) {
  const v = pagoDe(p);
  return <span className={`pzd-pago p-${v}`}>{PAGOS.find((x) => x.v === v)?.l}</span>;
}

function Seccion({ titulo, abierto = true, children }: { titulo: string; abierto?: boolean; children: ReactNode }) {
  return (
    <details className="pzd-sec" open={abierto}>
      <summary>{titulo}</summary>
      <div className="pzd-sec-body">{children}</div>
    </details>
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

/** Resumen corto de la solicitud (solo para las notificaciones del navegador) */
function resumenDe(p: Personalizado): string {
  const { texto, campos } = parsearIdea(p.idea);
  return texto || campos[0]?.v || 'Sin descripción';
}

/* ───────────────────────── Panel principal ───────────────────────── */

export default function PersonalizadosPanel({ tienda }: { tienda?: string }) {
  const [rows, setRows] = useState<Personalizado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [clase, setClase] = useState('todas');
  const [busca, setBusca] = useState('');
  const [modal, setModal] = useState<{ tipo: TipoModal; id: string } | null>(null);
  const [ocupados, setOcupados] = useState<Set<string>>(new Set()); // ids que se están guardando
  const [nuevos, setNuevos] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<{ n: number; texto: string } | null>(null);
  const [ultima, setUltima] = useState<Date | null>(null);
  const [sesionVencida, setSesionVencida] = useState(false);
  const [permiso, setPermiso] = useState<PermisoAviso>('default');

  // Paginación
  const [pag, setPag] = useState(1);
  const [porPag, setPorPag] = useState(10);

  // Selección múltiple (cambio de estado en lote) y tarjetas abiertas en móvil
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [estadoLote, setEstadoLote] = useState('');
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());

  /** Mensajes ya abiertos en este navegador (quita el círculo de "Ver mensaje") */
  const [leidos, setLeidos] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const g = localStorage.getItem(CLAVE_LEIDOS);
      if (g) setLeidos(new Set(JSON.parse(g) as string[]));
    } catch {}
  }, []);
  const marcarLeido = (id: string) =>
    setLeidos((prev) => {
      if (prev.has(id)) return prev;
      const n = new Set(prev);
      n.add(id);
      try { localStorage.setItem(CLAVE_LEIDOS, JSON.stringify([...n].slice(-500))); } catch {}
      return n;
    });

  const conocidos = useRef<Set<string> | null>(null); // ids ya vistos (null = primera carga)
  const enCurso = useRef(false);
  const ocupado = useRef(false);
  ocupado.current = ocupados.size > 0;
  const rowsRef = useRef<Personalizado[]>([]);
  rowsRef.current = rows;
  /** Cambios hechos aquí que la hoja aún puede no reflejar (evita que "regresen") */
  const pendientes = useRef<Map<string, { cambios: Partial<Personalizado>; t: number }>>(new Map());
  /** Encargos eliminados aquí: no reaparecen si una lectura vieja llega tarde */
  const eliminados = useRef<Set<string>>(new Set());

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
      n === 1 ? `${p.cliente}${que}\n${resumenDe(p).slice(0, 90)}` : texto,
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
      const todos = (await r.json()) as Personalizado[];

      // Lo eliminado aquí no reaparece si una lectura vieja llega tarde
      const idsHoja = new Set(todos.map((p) => p.id));
      for (const id of [...eliminados.current]) if (!idsHoja.has(id)) eliminados.current.delete(id);
      const crudo = todos.filter((p) => !eliminados.current.has(p.id));

      // Mantener los cambios recientes hasta que la hoja los refleje
      const ahora = Date.now();
      let vencido = false;
      const data = crudo.map((p) => {
        const pe = pendientes.current.get(p.id);
        if (!pe) return p;
        const igual = Object.entries(pe.cambios).every(([k, v]) => p[k as keyof Personalizado] === v);
        if (igual || ahora - pe.t > PROTEGER_MS) {
          pendientes.current.delete(p.id);
          if (!igual) vencido = true;
          return p;
        }
        return { ...p, ...pe.cambios };
      });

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
      setError(vencido ? 'La hoja de cálculo no reflejó un cambio. Revisa la pestaña "Personalizados".' : '');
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

  const aplicarLocal = (id: string, cambios: Partial<Personalizado>) =>
    setRows((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));

  const marcarOcupado = (id: string, on: boolean) =>
    setOcupados((prev) => {
      const n = new Set(prev);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  /** Cambios de gestión (estado, pago, precio, anticipo, entrega, nota): se ven al instante y se revierten si falla */
  async function guardar(id: string, cambios: Partial<Personalizado>): Promise<boolean> {
    const previo = rowsRef.current.find((p) => p.id === id);
    marcarOcupado(id, true);
    setError('');
    pendientes.current.set(id, { cambios, t: Date.now() });
    aplicarLocal(id, cambios);
    try {
      const r = await fetch('/api/personalizados', {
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
        } catch {
          /* respuesta sin JSON */
        }
        throw new Error(msg);
      }
      marcarVisto(id);
      return true;
    } catch (e) {
      pendientes.current.delete(id);
      if (previo) {
        const volver: Partial<Personalizado> = {};
        for (const k of Object.keys(cambios) as (keyof Personalizado)[]) volver[k] = previo[k];
        aplicarLocal(id, volver);
      }
      setError(e instanceof Error ? e.message : 'No se pudo guardar el cambio.');
      return false;
    } finally {
      marcarOcupado(id, false);
    }
  }

  /** Edición de datos: espera la respuesta del servidor. Devuelve '' si salió bien o el mensaje de error. */
  async function editar(id: string, body: Record<string, unknown>): Promise<string> {
    marcarOcupado(id, true);
    try {
      const r = await fetch('/api/personalizados', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, accion: 'editar', ...body }),
      });
      if (r.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
      const j = (await r.json().catch(() => ({}))) as { personalizado?: Personalizado; error?: string; detalle?: string };
      if (!r.ok) return j.error ? (j.detalle ? `${j.error} (${j.detalle})` : j.error) : 'No se pudo guardar.';
      if (j.personalizado) {
        pendientes.current.set(id, { cambios: j.personalizado, t: Date.now() });
        aplicarLocal(id, j.personalizado);
      }
      marcarVisto(id);
      setModal(null);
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
      const r = await fetch(`/api/personalizados?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (r.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string; detalle?: string };
        return j.error ? (j.detalle ? `${j.error} (${j.detalle})` : j.error) : 'No se pudo eliminar.';
      }
      eliminados.current.add(id);
      pendientes.current.delete(id);
      conocidos.current?.delete(id);
      setRows((prev) => prev.filter((p) => p.id !== id));
      setMarcadas((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
      setModal(null);
      return '';
    } catch {
      return 'No se pudo conectar. Intenta de nuevo.';
    } finally {
      marcarOcupado(id, false);
    }
  }

  const abrir = (p: Personalizado, tipo: TipoModal) => {
    marcarVisto(p.id);
    if (tipo === 'mensaje') marcarLeido(p.id);
    setModal({ tipo, id: p.id });
  };

  const alternarAbierta = (id: string) => {
    marcarVisto(id);
    setAbiertas((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const cuenta = (e: string) => rows.filter((r) => r.estado === e).length;
  const cuentaClase = (c: string) => rows.filter((r) => (r.clase || 'personalizado') === c).length;
  const enProceso = rows.filter((r) => EN_PROCESO.includes(r.estado)).length;

  const hayFiltros = filtro !== 'todos' || clase !== 'todas' || busca.trim() !== '';
  const limpiarFiltros = () => {
    setFiltro('todos');
    setClase('todas');
    setBusca('');
  };

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return rows.filter((p) => {
      if (filtro === 'en_proceso') {
        if (!EN_PROCESO.includes(p.estado)) return false;
      } else if (filtro !== 'todos' && p.estado !== filtro) return false;
      if (clase !== 'todas' && (p.clase || 'personalizado') !== clase) return false;
      if (!q) return true;
      return [p.cliente, p.idea, p.tipo, p.telefono, p.id, p.correo].some((x) => (x ?? '').toLowerCase().includes(q));
    });
  }, [rows, filtro, clase, busca]);

  /* Paginación */
  useEffect(() => { setPag(1); }, [filtro, clase, busca, porPag]);
  const totalPag = Math.max(1, Math.ceil(lista.length / porPag));
  const pagina = Math.min(pag, totalPag);
  const desde = lista.length ? (pagina - 1) * porPag + 1 : 0;
  const hasta = Math.min(pagina * porPag, lista.length);
  const visibles = useMemo(() => lista.slice((pagina - 1) * porPag, pagina * porPag), [lista, pagina, porPag]);

  /* Selección múltiple */
  const alternarMarca = (id: string) =>
    setMarcadas((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const todasPaginaMarcadas = visibles.length > 0 && visibles.every((p) => marcadas.has(p.id));
  const marcarPagina = () =>
    setMarcadas((prev) => {
      const n = new Set(prev);
      if (todasPaginaMarcadas) visibles.forEach((p) => n.delete(p.id));
      else visibles.forEach((p) => n.add(p.id));
      return n;
    });

  const seleccionadas = rows.filter((r) => marcadas.has(r.id));
  /** Estados válidos para TODAS las piezas marcadas (si mezclas taller y joyas, solo los comunes) */
  const opcionesLote = useMemo(() => {
    if (!seleccionadas.length) return [] as Est[];
    return TODOS_ESTADOS.filter((e) => seleccionadas.every((p) => flujo(p).some((f) => f.v === e.v)));
  }, [seleccionadas]);

  async function aplicarLote() {
    if (!estadoLote) return;
    const ids = [...marcadas];
    for (const id of ids) await guardar(id, { estado: estadoLote }); // uno por uno: no satura la cuota de Google
    setMarcadas(new Set());
    setEstadoLote('');
  }

  const hayLote = marcadas.size > 0;

  /* Encargo del popup abierto (siempre el dato más reciente) */
  const actual = modal ? rows.find((p) => p.id === modal.id) ?? null : null;
  useEffect(() => { if (modal && !cargando && !actual) setModal(null); }, [modal, cargando, actual]);

  /** Acciones de una fila: texto solo en "Ver detalles"; el resto, solo iconos */
  const Acciones = ({ p, completo = false }: { p: Personalizado; completo?: boolean }) => (
    <div className={`pzd-acc${completo ? ' full' : ''}`}>
      <button type="button" onClick={() => abrir(p, 'detalle')}>Ver detalles</button>
      {p.telefono && (
        <a className="pzd-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Cotizar por WhatsApp"
          aria-label={`Escribir por WhatsApp a ${p.cliente}`} onClick={() => marcarVisto(p.id)}><IcWhatsApp /></a>
      )}
      <button type="button" className="pzd-ic" title="Editar" aria-label={`Editar encargo de ${p.cliente}`} onClick={() => abrir(p, 'editar')}><IcEditar /></button>
      <button type="button" className="pzd-ic peligro" title="Eliminar" aria-label={`Eliminar encargo de ${p.cliente}`} onClick={() => abrir(p, 'eliminar')}><IcBorrar /></button>
    </div>
  );

  /** Solo el botón: el texto se ve dentro del popup. Círculo "1" mientras el mensaje no se haya abierto. */
  const Resumen = ({ p }: { p: Personalizado }) => {
    const tiene = !!parsearIdea(p.idea).texto;
    const sinLeer = tiene && !leidos.has(p.id);
    return (
      <button type="button" className={`pzd-vermsg${tiene ? '' : ' vacio'}`} onClick={() => abrir(p, 'mensaje')}
        aria-label={sinLeer ? `Ver mensaje de ${p.cliente}, 1 sin leer` : `Ver mensaje de ${p.cliente}`}>
        <IcMensaje /> {tiene ? 'Ver mensaje' : 'Sin mensaje'}
        {sinLeer && <span className="pzd-msg-n" aria-hidden>1</span>}
      </button>
    );
  };

  /** Bloque de cobro: precio, estado de pago, anticipo y saldo */
  const Cobro = ({ p }: { p: Personalizado }) => (
    <div className="pzd-cobro">
      <b className={num(p.precio) > 0 ? '' : 'sin'}>{num(p.precio) > 0 ? copN(num(p.precio)) : 'Sin precio'}</b>
      <ChipPago p={p} />
      {num(p.precio) > 0 && num(p.anticipo) > 0 && <small>Anticipo {cop(p.anticipo)}</small>}
      {num(p.precio) > 0 && <small>Saldo {copN(saldoDe(p))}</small>}
      {!(num(p.precio) > 0) && num(p.anticipo) > 0 && <small>Anticipo {cop(p.anticipo)}</small>}
    </div>
  );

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

      {/* ───── Resumen: cada tarjeta filtra por su estado (clic de nuevo para quitar) ───── */}
      <div className="pzd-kpis" role="group" aria-label="Resumen por estado">
        {KPIS.map((k) => {
          const n = k.v === 'en_proceso' ? enProceso : cuenta(k.v);
          const on = filtro === k.v;
          return (
            <button key={k.v} type="button" className={`pzd-kpi${on ? ' on' : ''}`} aria-pressed={on}
              onClick={() => setFiltro(on ? 'todos' : k.v)}>
              <small>{k.l}</small>
              <b>{n}</b>
              <span>{on ? 'Filtrando · quitar' : 'Ver solo estos'}</span>
            </button>
          );
        })}
      </div>

      {/* ───── Barra de filtros ───── */}
      <section className="pzd-tool" aria-label="Filtros de solicitudes">
        <div className="pzd-tool-cab">
          <div className="pzd-tool-tit">
            <b>{lista.length} {lista.length === 1 ? 'solicitud' : 'solicitudes'}</b>
            <span className="pzd-sync-tx">
              <span className={`pzd-punto ${sesionVencida ? 'off' : ''}`} aria-hidden />
              {sesionVencida
                ? 'Actualización detenida'
                : ultima
                  ? `Actualizado ${horaCorta(ultima)}`
                  : 'Conectando…'}
            </span>
          </div>
          <div className="pzd-tool-acc">
            <button type="button" className="pzd-ib" onClick={() => cargar()} disabled={actualizando}
              title={`Actualizar ahora (se refresca solo cada ${INTERVALO_MS / 1000} s)`} aria-label="Actualizar ahora">
              <span className={actualizando ? 'gira' : ''}><IcRefrescar /></span>
            </button>
            <button type="button" className="pzd-ib" onClick={() => { desbloquearAudio(); sonarCampana(); }}
              title="Probar sonido" aria-label="Probar sonido"><IcSonido /></button>
            {permiso === 'default' && (
              <button type="button" className="pzd-avisos" onClick={activarAvisos}><IcCampana /> Activar avisos</button>
            )}
            {permiso === 'granted' && <span className="pzd-avisos-est ok"><IcCampana /> Avisos activos</span>}
            {permiso === 'denied' && (
              <span className="pzd-avisos-est off" title="Actívalos en el candado de la barra de direcciones"><IcCampana /> Avisos bloqueados</span>
            )}
          </div>
        </div>

        <div className="pzd-tabs" role="tablist" aria-label="Tipo de solicitud">
          {[{ v: 'todas', l: 'Todas', n: rows.length }, ...CLASES.map((c) => ({ v: c.v, l: c.l, n: cuentaClase(c.v) }))].map((t) => (
            <button key={t.v} type="button" role="tab" aria-selected={clase === t.v} className={clase === t.v ? 'on' : ''}
              onClick={() => setClase(t.v)}>
              {t.l}
              <span className={`pzd-cnt${t.n ? '' : ' cero'}`}>{t.n}</span>
            </button>
          ))}
        </div>

        <div className="pzd-tool-fila">
          <label className="pzd-busca">
            <IcBuscar />
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por cliente, teléfono, pieza o TAL-…" aria-label="Buscar encargos" />
          </label>
          <label className="pzd-estado-sel">
            <span>Estado</span>
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por estado">
              <option value="todos">Todos ({rows.length})</option>
              <option value="en_proceso">En proceso ({enProceso})</option>
              {TODOS_ESTADOS.map((e) => (
                <option key={e.v} value={e.v}>{e.l} ({cuenta(e.v)})</option>
              ))}
            </select>
          </label>
          {hayFiltros && (
            <button type="button" className="pzd-limpiar" onClick={limpiarFiltros}>Limpiar filtros</button>
          )}
        </div>
      </section>

      {error && <p className="pzd-error" role="alert">{error}</p>}

      {hayLote && (
        <div className="pzd-lote" role="region" aria-label="Cambio de estado en lote">
          <b>{marcadas.size} {marcadas.size === 1 ? 'pieza marcada' : 'piezas marcadas'}</b>
          {opcionesLote.length ? (
            <>
              <select value={estadoLote} onChange={(e) => setEstadoLote(e.target.value)} aria-label="Nuevo estado para las piezas marcadas">
                <option value="">Cambiar estado a…</option>
                {opcionesLote.map((e) => <option key={e.v} value={e.v}>{e.l}</option>)}
              </select>
              <button type="button" className="pri" disabled={!estadoLote || ocupados.size > 0} onClick={aplicarLote}>
                {ocupados.size > 0 ? 'Aplicando…' : 'Aplicar'}
              </button>
            </>
          ) : (
            <span className="pzd-off">Las piezas marcadas no comparten ningún estado.</span>
          )}
          <button type="button" onClick={() => setMarcadas(new Set())}>Quitar selección</button>
        </div>
      )}

      {/* ───── Vista escritorio: tabla ───── */}
      <div className="pzd-wrap pzd-tabla">
        <table>
          <thead>
            <tr>
              <th className="pzd-chk">
                <input type="checkbox" checked={todasPaginaMarcadas} onChange={marcarPagina} aria-label="Marcar todas las de esta página" />
              </th>
              <th>Foto</th>
              <th>Cliente</th>
              <th>Solicitud</th>
              <th>Quilataje</th>
              <th>Precio y pago</th>
              <th>Entrega estimada</th>
              <th>Estado y avance</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={9} className="pzd-vacio">Cargando encargos…</td></tr>
            )}
            {!cargando && !lista.length && (
              <tr><td colSpan={9} className="pzd-vacio">{rows.length ? 'Ningún encargo coincide con el filtro.' : 'Aún no hay encargos. Aparecerán aquí cuando un cliente use el formulario, el taller o el botón de cotizar de la web.'}</td></tr>
            )}
            {visibles.map((p) => (
              <tr key={p.id} className={nuevos.has(p.id) ? 'pzd-nueva' : ''}>
                <td className="pzd-chk">
                  <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => alternarMarca(p.id)} aria-label={`Marcar ${p.cliente}`} />
                </td>
                <td>
                  {p.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-foto" onClick={() => abrir(p, 'mensaje')} />
                  ) : (
                    <span className="pzd-nofoto" aria-label="Sin foto">—</span>
                  )}
                </td>
                <td className="pzd-cli">
                  <b>{p.cliente}</b>
                  {nuevos.has(p.id) && <span className="pzd-badge">Nueva</span>}
                  <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>
                    {etiquetaClase(p.clase)}{p.clase === 'taller' ? ` · ${p.id.toUpperCase()}` : ''}
                  </span>
                  <small>{fechaCorta(p.fecha)}{p.tipo ? ` · ${sinPrefijo(p.tipo)}` : ''}</small>
                  {p.telefono && <small>{p.telefono}</small>}
                </td>
                <td className="pzd-desc"><Resumen p={p} /></td>
                <td>{p.quilate || '—'}</td>
                <td><Cobro p={p} /></td>
                <td>{p.entrega || '—'}</td>
                <td className="pzd-est">
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(estado) => guardar(p.id, { estado })} />
                  <Progreso p={p} />
                </td>
                <td><Acciones p={p} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ───── Vista móvil: tarjetas colapsables ───── */}
      <div className="pzd-cards">
        {cargando && <p className="pzd-vacio">Cargando encargos…</p>}
        {!cargando && !lista.length && (
          <p className="pzd-vacio">{rows.length ? 'Ningún encargo coincide con el filtro.' : 'Aún no hay encargos.'}</p>
        )}
        {visibles.map((p) => {
          const abierta = abiertas.has(p.id);
          return (
            <article key={p.id} className={`pzd-m ${nuevos.has(p.id) ? 'pzd-nueva' : ''} ${abierta ? 'abierta' : ''}`}>
              <div className="pzd-m-top">
                <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => alternarMarca(p.id)} aria-label={`Marcar ${p.cliente}`} />
                <button type="button" className="pzd-m-cab" onClick={() => alternarAbierta(p.id)} aria-expanded={abierta}>
                  {p.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.foto} alt="" className="pzd-foto sm" />
                  ) : (
                    <span className="pzd-foto sm vacio" aria-hidden>—</span>
                  )}
                  <span className="pzd-m-tit">
                    <b>
                      {p.cliente}
                      {nuevos.has(p.id) && <span className="pzd-badge">Nueva</span>}
                    </b>
                    <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>
                      {etiquetaClase(p.clase)}{p.clase === 'taller' ? ` · ${p.id.toUpperCase()}` : ''}
                    </span>
                    <small>{fechaCorta(p.fecha)}{p.tipo ? ` · ${sinPrefijo(p.tipo)}` : ''}</small>
                  </span>
                  <span className="pzd-chev" aria-hidden>{abierta ? '▴' : '▾'}</span>
                </button>
              </div>
              <div className="pzd-m-est">
                <span className="pzd-estado-chip">{etiqueta(p.estado)}</span>
                <ChipPago p={p} />
                <Progreso p={p} />
              </div>

              {abierta && (
                <div className="pzd-m-body">
                  <Resumen p={p} />
                  <dl className="pzd-campos fila">
                    <div><dt>Quilataje</dt><dd>{p.quilate || '—'}</dd></div>
                    <div><dt>Precio</dt><dd>{num(p.precio) > 0 ? copN(num(p.precio)) : '—'}</dd></div>
                    <div><dt>Anticipo</dt><dd>{cop(p.anticipo)}</dd></div>
                    <div><dt>Saldo</dt><dd>{num(p.precio) > 0 ? copN(saldoDe(p)) : '—'}</dd></div>
                    <div><dt>Entrega estimada</dt><dd>{p.entrega || '—'}</dd></div>
                    {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
                  </dl>
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(estado) => guardar(p.id, { estado })} />
                  <Acciones p={p} completo />
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* ───── Paginación ───── */}
      {lista.length > 0 && (
        <nav className="pzd-pag" aria-label="Paginación">
          <span className="pzd-pag-info">Mostrando {desde}–{hasta} de {lista.length}</span>
          <div className="pzd-pag-ctl">
            <button type="button" onClick={() => setPag(1)} disabled={pagina === 1} aria-label="Primera página">«</button>
            <button type="button" onClick={() => setPag(pagina - 1)} disabled={pagina === 1}>Anterior</button>
            <span className="pzd-pag-n">Página {pagina} de {totalPag}</span>
            <button type="button" onClick={() => setPag(pagina + 1)} disabled={pagina === totalPag}>Siguiente</button>
            <button type="button" onClick={() => setPag(totalPag)} disabled={pagina === totalPag} aria-label="Última página">»</button>
          </div>
          <label className="pzd-pag-tam">
            Por página
            <select value={porPag} onChange={(e) => setPorPag(Number(e.target.value))}>
              {TAMANOS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </nav>
      )}

      {actual && modal?.tipo === 'mensaje' && (
        <Mensaje key={`m-${actual.id}`} p={actual} onCerrar={() => setModal(null)} onGestionar={() => abrir(actual, 'detalle')} />
      )}
      {actual && modal?.tipo === 'detalle' && (
        <Detalle key={`d-${actual.id}`} p={actual} guardando={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onGuardar={(c) => guardar(actual.id, c)} onMensaje={() => abrir(actual, 'mensaje')} />
      )}
      {actual && modal?.tipo === 'editar' && (
        <Editar key={`e-${actual.id}`} p={actual} ocupado={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onGuardar={(b) => editar(actual.id, b)} />
      )}
      {actual && modal?.tipo === 'eliminar' && (
        <Eliminar key={`x-${actual.id}`} p={actual} ocupado={ocupados.has(actual.id)} onCerrar={() => setModal(null)}
          onEliminar={() => eliminar(actual.id)} />
      )}
    </div>
  );
}

/* ───────────────────────── Cabecera común de los popups ───────────────────────── */
function CabModal({ p, onCerrar, sub }: { p: Personalizado; onCerrar: () => void; sub?: ReactNode }) {
  return (
    <>
      <div className="pzd-asa" aria-hidden />
      <button type="button" className="pzd-x" onClick={onCerrar} aria-label="Cerrar">×</button>
      <header className="pzd-cab">
        <h3>{p.cliente}</h3>
        <span className="pzd-ref">#{p.id.toUpperCase()}</span>
        <div className="pzd-cab-meta">
          <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>{etiquetaClase(p.clase)}</span>
          {sub ?? <small>Recibido {fechaLarga(p.fecha)}</small>}
        </div>
      </header>
    </>
  );
}

/* ───────────────────────── Ver mensaje (la solicitud, bien ordenada) ───────────────────────── */
function Mensaje({ p, onCerrar, onGestionar }: { p: Personalizado; onCerrar: () => void; onGestionar: () => void }) {
  useEscape(onCerrar);
  const { texto, campos } = useMemo(() => parsearIdea(p.idea), [p.idea]);
  const esTaller = esClaseTaller(p.clase);

  const datos: { k: string; v: string }[] = [
    ...(p.tipo ? [{ k: esTaller ? 'Servicio' : 'Joya', v: sinPrefijo(p.tipo) || p.tipo }] : []),
    ...(p.quilate ? [{ k: 'Oro', v: p.quilate }] : []),
    ...(p.presupuesto ? [{ k: 'Presupuesto', v: p.presupuesto }] : []),
    ...campos.map((c) => ({ k: c.k, v: c.v || '—' })),
  ];
  const contacto: { k: string; v: string }[] = [
    ...(p.telefono ? [{ k: 'WhatsApp', v: p.telefono }] : []),
    ...(p.correo ? [{ k: 'Correo', v: p.correo }] : []),
    ...(p.modo_entrega ? [{ k: 'Entrega de la pieza', v: MODOS[p.modo_entrega] ?? p.modo_entrega }] : []),
    ...(p.direccion ? [{ k: 'Dirección', v: p.direccion }] : []),
  ];

  return (
    <div className="pzd-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Solicitud de ${p.cliente}`}>
      <div className="pzd-card" onClick={(e) => e.stopPropagation()}>
        <CabModal p={p} onCerrar={onCerrar} />

        {p.foto && (
          <a href={p.foto} target="_blank" rel="noopener noreferrer" title="Abrir la foto completa">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-big" />
          </a>
        )}

        <section className="pzd-msg">
          <small>{esTaller ? 'Lo que necesita arreglar' : 'Lo que pide el cliente'}</small>
          <blockquote>{texto || 'Sin descripción.'}</blockquote>
        </section>

        {datos.length > 0 && (
          <section className="pzd-datos">
            <small>Detalles de la solicitud</small>
            <div className="pzd-grid">
              {datos.map((d, i) => (
                <div key={i} className="pzd-dato"><span>{d.k}</span><b>{d.v}</b></div>
              ))}
            </div>
          </section>
        )}

        {contacto.length > 0 && (
          <section className="pzd-datos">
            <small>Contacto y entrega</small>
            <div className="pzd-grid">
              {contacto.map((d, i) => (
                <div key={i} className="pzd-dato"><span>{d.k}</span><b>{d.v}</b></div>
              ))}
            </div>
          </section>
        )}

        <div className="pzd-btns">
          <button type="button" className="pri" onClick={onGestionar}>Gestionar pedido</button>
          {p.telefono && (
            <a className="pzd-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Cotizar por WhatsApp" aria-label="Cotizar por WhatsApp"><IcWhatsApp /></a>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Detalle (gestión del pedido) ───────────────────────── */
function Detalle({
  p,
  guardando,
  onCerrar,
  onGuardar,
  onMensaje,
}: {
  p: Personalizado;
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (c: Partial<Personalizado>) => Promise<boolean> | void;
  onMensaje: () => void;
}) {
  const [nota, setNota] = useState(p.nota);
  const [anticipo, setAnticipo] = useState(p.anticipo);
  const [entrega, setEntrega] = useState(p.entrega);
  const [precio, setPrecio] = useState(p.precio);
  const [pago, setPago] = useState(pagoDe(p));
  useEscape(onCerrar);

  const sinCambios =
    nota === p.nota && anticipo === p.anticipo && entrega === p.entrega && precio === p.precio && pago === pagoDe(p);
  const esTaller = esClaseTaller(p.clase);
  const saldo = Math.max(0, num(precio) - num(anticipo));

  const marcarPagado = () => {
    setPago('pagado');
    if (num(precio) > 0) setAnticipo(precio);
  };

  return (
    <div className="pzd-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Encargo de ${p.cliente}`}>
      <div className="pzd-card" onClick={(e) => e.stopPropagation()}>
        <CabModal p={p} onCerrar={onCerrar} />

        <div className="pzd-estado-box">
          <SelectorEstado p={p} ocupado={guardando} onCambiar={(estado) => onGuardar({ estado })} />
          <Progreso p={p} />
        </div>

        <Seccion titulo={esTaller ? 'Pieza y daño' : 'Lo que pide el cliente'}>
          {p.foto && (
            <a href={p.foto} target="_blank" rel="noopener noreferrer" title="Abrir la foto completa">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-big" />
            </a>
          )}
          <button type="button" className="pzd-vermsg" onClick={onMensaje}><IcMensaje /> Ver mensaje completo</button>
        </Seccion>

        <Seccion titulo="Precio y pago">
          <div className="pzd-fila">
            <label>
              Precio acordado (COP)
              <input value={precio} onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ej: 350000" autoComplete="off" />
            </label>
            <label>
              Estado de pago
              <select value={pago} onChange={(e) => setPago(e.target.value)}>
                {PAGOS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}
              </select>
            </label>
          </div>
          <div className="pzd-fila">
            <label>
              Anticipo recibido (COP)
              <input value={anticipo} onChange={(e) => setAnticipo(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ej: 150000" autoComplete="off" />
            </label>
            <div className="pzd-saldo">
              <span>Saldo por cobrar</span>
              <b>{num(precio) > 0 ? copN(saldo) : '—'}</b>
            </div>
          </div>
          {num(precio) > 0 && pago !== 'pagado' && (
            <button type="button" className="pzd-link" onClick={marcarPagado}>Marcar como pagado completo ({copN(num(precio))})</button>
          )}
          {p.presupuesto && <small className="pzd-hint">El cliente indicó un presupuesto de {p.presupuesto}.</small>}
        </Seccion>

        <Seccion titulo="Gestión interna">
          <label>
            Nota interna
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={1000}
              placeholder={esTaller ? 'Diagnóstico, observaciones…' : 'Medidas, acuerdos, detalles de fabricación…'} />
          </label>
          <label>
            Entrega estimada
            <input type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />
          </label>
        </Seccion>

        <div className="pzd-btns">
          <button type="button" className="pri" disabled={guardando || sinCambios}
            onClick={() => onGuardar({ nota, anticipo, entrega, precio, pago })}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          {p.telefono && (
            <a className="pzd-wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" title="Cotizar por WhatsApp" aria-label="Cotizar por WhatsApp"><IcWhatsApp /></a>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Editar datos ───────────────────────── */
function Editar({
  p,
  ocupado,
  onCerrar,
  onGuardar,
}: {
  p: Personalizado;
  ocupado: boolean;
  onCerrar: () => void;
  onGuardar: (b: Record<string, unknown>) => Promise<string>;
}) {
  const [f, setF] = useState({
    cliente: p.cliente,
    telefono: p.telefono,
    correo: p.correo,
    tipo: sinPrefijo(p.tipo),
    quilate: p.quilate,
    idea: ideaLimpia(p.idea),
    modo_entrega: p.modo_entrega,
    direccion: p.direccion,
  });
  const [error, setError] = useState('');
  useEscape(onCerrar);
  const poner = (k: keyof typeof f, v: string) => setF((prev) => ({ ...prev, [k]: v }));

  const guardarCambios = async () => {
    setError('');
    const e = await onGuardar(f);
    if (e) setError(e);
  };

  return (
    <div className="pzd-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Editar encargo de ${p.cliente}`}>
      <div className="pzd-card" onClick={(e) => e.stopPropagation()}>
        <div className="pzd-asa" aria-hidden />
        <button type="button" className="pzd-x" onClick={onCerrar} aria-label="Cerrar">×</button>
        <header className="pzd-cab">
          <h3>Editar encargo</h3>
          <span className="pzd-ref">#{p.id.toUpperCase()}</span>
        </header>

        <Seccion titulo="Cliente">
          <label>Nombre<input value={f.cliente} onChange={(e) => poner('cliente', e.target.value)} maxLength={80} autoComplete="off" /></label>
          <div className="pzd-fila">
            <label>WhatsApp<input value={f.telefono} onChange={(e) => poner('telefono', e.target.value.replace(/\D/g, ''))} inputMode="tel" maxLength={12} autoComplete="off" /></label>
            <label>Correo<input type="email" value={f.correo} onChange={(e) => poner('correo', e.target.value)} autoComplete="off" /></label>
          </div>
        </Seccion>

        <Seccion titulo="Solicitud">
          <div className="pzd-fila">
            <label>{esClaseTaller(p.clase) ? 'Servicio' : 'Joya'}<input value={f.tipo} onChange={(e) => poner('tipo', e.target.value)} maxLength={120} autoComplete="off" /></label>
            <label>Quilataje<input value={f.quilate} onChange={(e) => poner('quilate', e.target.value)} maxLength={10} autoComplete="off" /></label>
          </div>
          <label>
            Descripción
            <textarea value={f.idea} onChange={(e) => poner('idea', e.target.value)} rows={5} maxLength={1200} />
          </label>
          <div className="pzd-fila">
            <label>
              Entrega de la pieza
              <select value={f.modo_entrega} onChange={(e) => poner('modo_entrega', e.target.value)}>
                <option value="">Sin definir</option>
                {Object.entries(MODOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            {f.modo_entrega && f.modo_entrega !== 'tienda' && (
              <label>Dirección<input value={f.direccion} onChange={(e) => poner('direccion', e.target.value)} maxLength={160} autoComplete="off" /></label>
            )}
          </div>
        </Seccion>

        {error && <p className="pzd-err-box" role="alert">{error}</p>}
        <div className="pzd-btns">
          <button type="button" className="pri" disabled={ocupado} onClick={guardarCambios}>{ocupado ? 'Guardando…' : 'Guardar cambios'}</button>
          <button type="button" onClick={onCerrar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Eliminar ───────────────────────── */
function Eliminar({
  p,
  ocupado,
  onCerrar,
  onEliminar,
}: {
  p: Personalizado;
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
    <div className="pzd-modal" onClick={onCerrar} role="alertdialog" aria-modal="true" aria-label="Eliminar encargo">
      <div className="pzd-card chico" onClick={(e) => e.stopPropagation()}>
        <div className="pzd-asa" aria-hidden />
        <div className="pzd-elim">
          <span className="pzd-elim-ico" aria-hidden><IcBorrar /></span>
          <h3>¿Eliminar este encargo?</h3>
          <p>
            Se borrará el encargo de <b>{p.cliente}</b> (#{p.id.toUpperCase()}) de la hoja de cálculo.
            Esta acción no se puede deshacer.
          </p>
          {error && <p className="pzd-err-box" role="alert">{error}</p>}
          <div className="pzd-btns">
            <button type="button" className="rojo" disabled={ocupado} onClick={confirmar}>{ocupado ? 'Eliminando…' : 'Sí, eliminar'}</button>
            <button type="button" onClick={onCerrar}>Cancelar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.pzd { display: grid; gap: 16px; }
.pzd-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.pzd-kpi { display: grid; gap: 2px; justify-items: start; text-align: left; padding: 14px 16px; border-radius: 14px; border: 1px solid rgba(224,183,63,.3);
  background: rgba(15,95,59,.22); color: inherit; font: inherit; cursor: pointer; transition: transform .15s, border-color .15s, box-shadow .15s, background .15s; }
.pzd-kpi:hover { border-color: #e0b73f; transform: translateY(-1px); }
.pzd-kpi.on { border-color: #e0b73f; background: rgba(224,183,63,.2); box-shadow: inset 0 0 0 1px #e0b73f, 0 8px 18px rgba(176,141,60,.18); }
.pzd-kpi small { font-size: 11.5px; letter-spacing: .06em; opacity: .75; }
.pzd-kpi b { font-size: 28px; font-weight: 600; line-height: 1.15; }
.pzd-kpi span { font-size: 11px; opacity: .55; }
.pzd-kpi.on span { opacity: 1; color: #8a6d1f; font-weight: 700; }

/* Barra de filtros */
.pzd-tool { border: 1px solid rgba(224,183,63,.3); border-radius: 16px; background: rgba(255,253,248,.65); overflow: hidden; }
.pzd-tool-cab { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border-bottom: 1px solid rgba(224,183,63,.2); }
.pzd-tool-tit { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.pzd-tool-tit b { font-size: 14.5px; }
.pzd-sync-tx { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; opacity: .7; }
.pzd-tool-acc { display: flex; align-items: center; gap: 8px; }
.pzd .pzd-ib { width: 34px; height: 34px; display: inline-grid; place-items: center; padding: 0; border-radius: 50%; border: 1px solid rgba(176,141,60,.5); background: none; color: inherit; cursor: pointer; transition: background .15s; }
.pzd .pzd-ib:hover { background: rgba(224,183,63,.18); }
.pzd .pzd-ib:disabled { opacity: .55; cursor: progress; }
.pzd-ib .gira { display: inline-grid; animation: pzd-giro .8s linear infinite; }
.pzd-avisos { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 99px; border: 0; background: #e0b73f; color: #1c1608; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.pzd-avisos:hover { filter: brightness(.95); }
.pzd-avisos-est { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 99px; font-size: 12px; font-weight: 600; }
.pzd-avisos-est.ok { color: #1f6d41; background: rgba(46,158,94,.12); }
.pzd-avisos-est.off { color: #a3261c; background: rgba(163,38,28,.1); cursor: help; }

.pzd-tabs { display: flex; gap: 2px; padding: 0 10px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid rgba(224,183,63,.2); }
.pzd-tabs::-webkit-scrollbar { display: none; }
.pzd-tabs button { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 8px; padding: 12px 12px 10px; border: 0; border-bottom: 2px solid transparent;
  background: none; color: inherit; font: inherit; font-size: 13px; opacity: .65; cursor: pointer; white-space: nowrap; transition: opacity .15s, border-color .15s; }
.pzd-tabs button:hover { opacity: 1; }
.pzd-tabs button.on { opacity: 1; font-weight: 700; border-bottom-color: #b08d3c; }
.pzd-cnt { min-width: 22px; height: 20px; padding: 0 7px; box-sizing: border-box; display: inline-grid; place-items: center; border-radius: 99px; font-size: 11px; font-weight: 700; background: rgba(224,183,63,.2); }
.pzd-tabs button.on .pzd-cnt { background: #e0b73f; color: #1c1608; }
.pzd-cnt.cero { opacity: .5; }

.pzd-tool-fila { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; }
.pzd-busca { flex: 1 1 280px; position: relative; display: flex; align-items: center; }
.pzd-busca svg { position: absolute; left: 14px; color: #6b7a72; pointer-events: none; }
.pzd .pzd-busca input { width: 100%; box-sizing: border-box; padding: 10px 14px 10px 40px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font-size: 16px; }
.pzd-estado-sel { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; }
.pzd-estado-sel > span { opacity: .7; }
.pzd .pzd-estado-sel select { min-width: 210px; padding: 10px 12px; border-radius: 12px; font-size: 14px; cursor: pointer; }
.pzd-limpiar { border: 0; background: none; padding: 4px 2px; color: #a3261c; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }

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
@keyframes pzd-giro { to { transform: rotate(360deg); } }

/* Estado de sincronización */
.pzd-off { color: #a3261c; font-size: 12px; }
.pzd-punto { flex: 0 0 8px; width: 8px; height: 8px; border-radius: 50%; background: #2ecc71; box-shadow: 0 0 0 0 rgba(46,204,113,.6); animation: pzd-pulso 2s infinite; }
.pzd-punto.off { background: #a3261c; animation: none; }
@keyframes pzd-pulso { 0% { box-shadow: 0 0 0 0 rgba(46,204,113,.55); } 70% { box-shadow: 0 0 0 8px rgba(46,204,113,0); } 100% { box-shadow: 0 0 0 0 rgba(46,204,113,0); } }

.pzd-error { margin: 0; padding: 10px 14px; border-radius: 10px; background: rgba(163,38,28,.12); color: #a3261c; font-size: 13px; font-weight: 600; }

/* Lote */
.pzd-lote { position: sticky; bottom: 12px; z-index: 25; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 14px; border-radius: 16px;
  background: #0b4a2e; color: #f4efdc; border: 1px solid #e0b73f; box-shadow: 0 14px 34px rgba(0,0,0,.35); }
.pzd-lote b { color: #f0d680; font-size: 13.5px; }
.pzd-lote button { padding: 8px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.6); background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; }
.pzd-lote button.pri { background: #e0b73f; border-color: #e0b73f; color: #1c1608; font-weight: 700; }
.pzd-lote button:disabled { opacity: .5; cursor: not-allowed; }

/* Tabla (escritorio) */
.pzd-wrap { overflow-x: auto; border-radius: 14px; border: 1px solid rgba(224,183,63,.25); }
.pzd table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pzd th { text-align: left; padding: 12px; font-size: 11.5px; font-weight: 600; letter-spacing: .04em; opacity: .75; white-space: nowrap; }
.pzd td { padding: 12px; border-top: 1px solid rgba(224,183,63,.15); vertical-align: middle; }
.pzd td small { display: block; opacity: .65; font-size: 11.5px; }
.pzd .pzd-chk { width: 34px; padding-right: 0; }
.pzd input[type="checkbox"] { width: 17px; height: 17px; padding: 0; accent-color: #b08d3c; cursor: pointer; }
.pzd .pzd-cli { min-width: 170px; }
.pzd .pzd-desc { white-space: nowrap; }
.pzd .pzd-est { min-width: 190px; display: table-cell; }
.pzd .pzd-est > * { margin-bottom: 8px; }
.pzd .pzd-est > *:last-child { margin-bottom: 0; }
.pzd-foto { display: block; width: 56px; height: 56px; object-fit: cover; border-radius: 10px; cursor: pointer; border: 1px solid rgba(224,183,63,.4); }
.pzd-foto.sm { width: 52px; height: 52px; flex: 0 0 52px; }
.pzd-foto.vacio { display: grid; place-items: center; opacity: .4; cursor: default; }
.pzd-nofoto { opacity: .4; }
.pzd-vacio { text-align: center; padding: 32px !important; opacity: .65; margin: 0; }

/* Botón "Ver mensaje" */
.pzd .pzd-vermsg { display: inline-flex; align-items: center; gap: 6px; width: fit-content; padding: 6px 13px; border-radius: 99px; border: 1px solid rgba(176,141,60,.6); background: rgba(224,183,63,.12); color: inherit; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: background .15s; }
.pzd .pzd-vermsg:hover { background: rgba(224,183,63,.28); }
.pzd .pzd-vermsg.vacio { opacity: .55; background: none; }
.pzd-msg-n { min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box; display: inline-grid; place-items: center; margin-left: 2px;
  border-radius: 99px; background: #a3261c; color: #fff; font-size: 10.5px; font-weight: 800; line-height: 1; animation: pzd-pop .3s ease both; }
@keyframes pzd-pop { from { transform: scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
.pzd-card .pzd-vermsg { color: #6b520f; }

/* Cobro */
.pzd-cobro { display: grid; gap: 3px; justify-items: start; min-width: 120px; }
.pzd-cobro b { font-size: 14px; }
.pzd-cobro b.sin { font-weight: 500; opacity: .55; font-size: 12.5px; }
.pzd-cobro small { opacity: .75; }
.pzd-pago { display: inline-block; width: fit-content; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; }
.pzd-pago.p-sin_pago { color: #a3261c; background: rgba(163,38,28,.12); }
.pzd-pago.p-anticipo { color: #8a5a00; background: rgba(224,160,40,.22); }
.pzd-pago.p-pagado { color: #1f6d41; background: rgba(46,158,94,.18); }

/* Campos etiquetados */
.pzd-campos { margin: 0; display: grid; gap: 6px; }
.pzd-campos > div { display: grid; grid-template-columns: 118px 1fr; gap: 8px; align-items: baseline; padding: 6px 10px; border-radius: 10px; background: rgba(224,183,63,.1); }
.pzd-campos dt { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; opacity: .65; }
.pzd-campos dd { margin: 0; font-size: 13px; line-height: 1.35; word-break: break-word; }
.pzd-campos.fila { grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
.pzd-campos.fila > div { grid-template-columns: 1fr; gap: 2px; }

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

/* Selector de estado + spinner */
.pzd-sel { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pzd-sel select { min-width: 150px; }
.pzd-sel small { opacity: .75; font-size: 11.5px; }
.pzd-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(224,183,63,.3); border-top-color: #e0b73f; animation: pzd-giro .7s linear infinite; flex: 0 0 16px; }

/* Barra de progreso */
.pzd-prog { display: flex; align-items: center; gap: 8px; min-width: 120px; }
.pzd-prog-bar { flex: 1; height: 7px; border-radius: 99px; background: rgba(224,183,63,.2); overflow: hidden; }
.pzd-prog-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #f0d680, #e0b73f); transition: width .5s ease; }
.pzd-prog-bar i.full { background: linear-gradient(90deg, #2e9e5e, #2ecc71); }
.pzd-prog span { font-size: 11.5px; font-weight: 700; opacity: .8; min-width: 34px; text-align: right; }

/* Acciones: texto solo en "Ver detalles"; el resto, iconos */
.pzd-acc { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.pzd-acc.full { flex-wrap: wrap; white-space: normal; }
.pzd-acc button, .pzd-btns button { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; text-decoration: none; line-height: 1.2; text-align: center; }
.pzd a.pzd-wa { display: inline-grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; padding: 0; border-radius: 50%; background: #25d366; border: 1px solid #25d366; color: #07240f; text-decoration: none; transition: filter .15s; }
.pzd a.pzd-wa:hover { filter: brightness(.92); }
.pzd .pzd-ic { display: inline-grid; place-items: center; width: 34px; height: 34px; padding: 0; flex: 0 0 34px; border-radius: 50%; border: 1px solid #b08d3c; background: none; color: inherit; cursor: pointer; transition: background .15s, color .15s; }
.pzd .pzd-acc button.pzd-ic { padding: 0; }
.pzd .pzd-ic:hover { background: rgba(224,183,63,.2); }
.pzd .pzd-ic.peligro { color: #a3261c; border-color: rgba(163,38,28,.55); }
.pzd .pzd-ic.peligro:hover { background: #a3261c; color: #fff; }
.pzd-btns { align-items: center; }
.pzd-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; }
.pzd-btns .rojo { background: #a3261c; border-color: #a3261c; color: #fff; font-weight: 700; }
.pzd-btns button:disabled { opacity: .5; cursor: not-allowed; }
.pzd button:focus-visible, .pzd a:focus-visible, .pzd select:focus-visible, .pzd input:focus-visible, .pzd textarea:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

/* Paginación */
.pzd-pag { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 12.5px; }
.pzd-pag-info { opacity: .75; }
.pzd-pag-ctl { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pzd-pag-ctl button { padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; }
.pzd-pag-ctl button:disabled { opacity: .35; cursor: not-allowed; }
.pzd-pag-n { padding: 0 8px; font-weight: 600; }
.pzd-pag-tam { display: flex; align-items: center; gap: 8px; opacity: .85; }

/* Tarjetas móviles */
.pzd-cards { display: none; gap: 12px; }
.pzd-m { border-radius: 16px; border: 1px solid rgba(224,183,63,.3); background: rgba(15,95,59,.12); overflow: hidden; }
.pzd-m.pzd-nueva { border-color: #e0b73f; box-shadow: inset 4px 0 0 #e0b73f; }
.pzd-m-top { display: flex; align-items: center; gap: 10px; padding: 12px 12px 0; }
.pzd-m-cab { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.pzd-m-tit { flex: 1; min-width: 0; display: grid; gap: 2px; }
.pzd-m-tit b { font-size: 15px; }
.pzd-m-tit small { opacity: .65; font-size: 11.5px; }
.pzd-chev { font-size: 16px; opacity: .7; padding: 0 4px; }
.pzd-m-est { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px 12px; }
.pzd-m-est .pzd-prog { flex: 1 1 100%; }
.pzd-estado-chip { width: fit-content; padding: 3px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 700; color: #1c1608; background: #e0b73f; }
.pzd-m-body { display: grid; gap: 12px; padding: 12px; border-top: 1px dashed rgba(224,183,63,.35); animation: pzd-in .25s ease both; }
.pzd-m-body .pzd-sel select { flex: 1; }

/* Popups */
.pzd-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.pzd-card { position: relative; width: min(600px, 100%); max-height: 92vh; overflow: auto; padding: 22px; border-radius: 20px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: pzd-in .25s ease both; }
.pzd-card.chico { width: min(420px, 100%); }
.pzd-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: -6px auto 2px; }
.pzd-cab { display: grid; gap: 4px; padding-right: 34px; }
.pzd-cab h3 { margin: 0; font-size: 21px; line-height: 1.15; }
.pzd-ref { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: #8a6d1f; }
.pzd-cab-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.pzd-cab-meta small { color: #6b7a72; font-size: 12px; }
.pzd-estado-box { display: grid; gap: 10px; padding: 12px; border-radius: 14px; background: #f6f2e4; }
.pzd-sec { border: 1px solid #ece4cc; border-radius: 14px; background: #fff; }
.pzd-sec > summary { cursor: pointer; list-style: none; padding: 12px 14px; font-size: 13px; font-weight: 700; color: #4f6159; display: flex; justify-content: space-between; align-items: center; }
.pzd-sec > summary::-webkit-details-marker { display: none; }
.pzd-sec > summary::after { content: '▾'; font-size: 14px; transition: transform .2s; }
.pzd-sec[open] > summary::after { transform: rotate(180deg); }
.pzd-sec-body { display: grid; gap: 10px; padding: 0 14px 14px; }
.pzd-big { display: block; width: 100%; max-height: 300px; object-fit: contain; border-radius: 12px; background: #f3eedb; }
.pzd-card label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; color: #4f6159; }
.pzd-card label input, .pzd-card label textarea, .pzd-card label select { width: 100%; font-weight: 400; font-size: 16px; box-sizing: border-box; }
.pzd-fila { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end; }
.pzd-btns { display: flex; gap: 10px; flex-wrap: wrap; }
.pzd-x { position: absolute; top: 10px; right: 12px; width: 36px; height: 36px; border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #4f6159; }
.pzd-err-box { margin: 0; padding: 9px 12px; border-radius: 10px; font-size: 12.5px; color: #b3372f; background: #fbeceb; border: 1px solid #efc2bd; }
.pzd-link { width: fit-content; border: 0; background: none; padding: 0; color: #0b4a2e; font: inherit; font-size: 12.5px; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.pzd-hint { color: #6b7a72; font-size: 12px; }
.pzd-saldo { display: grid; gap: 4px; padding: 9px 12px; border-radius: 12px; background: #f6f2e4; }
.pzd-saldo span { font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6b7a72; }
.pzd-saldo b { font-size: 17px; color: #14201a; }

/* Ver mensaje */
.pzd-msg, .pzd-datos { display: grid; gap: 8px; }
.pzd-msg > small, .pzd-datos > small { font-size: 10.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #8a6d1f; }
.pzd-msg blockquote { margin: 0; padding: 14px 16px; border-radius: 14px; border-left: 4px solid #e0b73f; background: #f6f2e4; font-size: 15.5px; line-height: 1.55; white-space: pre-line; color: #14201a; }
.pzd-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.pzd-dato { display: grid; gap: 3px; padding: 10px 12px; border-radius: 12px; border: 1px solid #ece4cc; background: #fff; min-width: 0; }
.pzd-dato span { font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6b7a72; }
.pzd-dato b { font-size: 14px; font-weight: 600; color: #14201a; overflow-wrap: anywhere; }

/* Eliminar */
.pzd-elim { display: grid; gap: 10px; text-align: center; justify-items: center; padding: 4px 4px 2px; }
.pzd-elim h3 { margin: 0; font-size: 19px; }
.pzd-elim p { margin: 0; font-size: 13.5px; line-height: 1.5; color: #4f6159; }
.pzd-elim .pzd-btns { justify-content: center; }
.pzd-elim-ico { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; color: #a3261c; background: rgba(163,38,28,.12); }
.pzd-elim-ico svg { width: 24px; height: 24px; }

@media (max-width: 900px) {
  .pzd-kpis { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 760px) {
  .pzd-tabla { display: none; }
  .pzd-cards { display: grid; }
  .pzd-pag { justify-content: center; }
  .pzd-pag-info, .pzd-pag-tam { width: 100%; justify-content: center; text-align: center; }
  .pzd-tool-cab, .pzd-tool-fila { padding: 12px; }
  .pzd-tabs { padding: 0 4px; }
  .pzd-lote { bottom: 8px; }
  .pzd-modal { align-items: end; padding: 0; }
  .pzd-card, .pzd-card.chico { width: 100%; max-height: 92vh; border-radius: 22px 22px 0 0; padding: 14px 16px 22px; animation: pzd-sube .3s cubic-bezier(.2,.7,.2,1) both; }
  .pzd-asa { display: block; }
  .pzd-campos > div { grid-template-columns: 1fr; gap: 2px; }
}
@keyframes pzd-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 700px) {
  .pzd-fila { grid-template-columns: 1fr; }
  .pzd-busca { flex-basis: 100%; }
  .pzd-estado-sel { flex: 1 1 100%; }
  .pzd .pzd-estado-sel select { flex: 1; min-width: 0; }
  .pzd-tool-acc { width: 100%; }
  .pzd-tool-acc .pzd-avisos, .pzd-tool-acc .pzd-avisos-est { margin-left: auto; }
  .pzd-kpi b { font-size: 24px; }
  .pzd-aviso { top: 8px; }
}
@media (prefers-reduced-motion: reduce) { .pzd-aviso, .pzd-aviso-ico, .pzd-punto, .pzd tr.pzd-nueva td, .pzd-spin, .pzd-card, .pzd-m-body { animation: none; } }
`;