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
const INTERVALO_MS = 25_000;
/** Tiempo que se protege un cambio de estado local mientras la hoja lo refleja */
const PROTEGER_MS = 90_000;

type Est = { v: string; l: string };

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

/**
 * Ordena el texto libre de la solicitud:
 * "descripción\n\nNotas del cliente: x\nValor de referencia: y\n\nEntrega: z"
 * → { texto, campos: [{k:'Notas del cliente', v:'x'}, ...] }
 */
function parsearIdea(idea: string): { texto: string; campos: { k: string; v: string }[] } {
  const texto: string[] = [];
  const campos: { k: string; v: string }[] = [];
  for (const crudo of (idea || '').split('\n')) {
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
  const msg = [
    `Hola ${p.cliente} 👋`,
    `Te escribimos por tu solicitud de *${que}* (ref. ${p.id.toUpperCase()}).`,
    p.clase === 'taller' || p.clase === 'reparacion'
      ? 'Ya revisamos tu pieza y te compartimos el diagnóstico y la cotización:'
      : 'Ya revisamos tu pedido y te compartimos la cotización:',
  ].join('\n');
  return `https://wa.me/${t}?text=${encodeURIComponent(msg)}`;
}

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

/** Texto de la solicitud ordenado: descripción + campos etiquetados */
function Solicitud({ p, compacto = false }: { p: Personalizado; compacto?: boolean }) {
  const { texto, campos } = useMemo(() => parsearIdea(p.idea), [p.idea]);
  return (
    <div className={`pzd-sol ${compacto ? 'compacto' : ''}`}>
      {texto && <p className="pzd-sol-tx">{texto}</p>}
      {campos.length > 0 && (
        <dl className="pzd-campos">
          {campos.map((c, i) => (
            <div key={i}>
              <dt>{c.k}</dt>
              <dd>{c.v || '—'}</dd>
            </div>
          ))}
        </dl>
      )}
      {p.nota && (
        <p className="pzd-nota">
          <b>Nota interna:</b> {p.nota}
        </p>
      )}
    </div>
  );
}

function Seccion({ titulo, abierto = true, children }: { titulo: string; abierto?: boolean; children: ReactNode }) {
  return (
    <details className="pzd-sec" open={abierto}>
      <summary>{titulo}</summary>
      <div className="pzd-sec-body">{children}</div>
    </details>
  );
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
  const [sel, setSel] = useState<Personalizado | null>(null);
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

  const conocidos = useRef<Set<string> | null>(null); // ids ya vistos (null = primera carga)
  const enCurso = useRef(false);
  const ocupado = useRef(false);
  ocupado.current = ocupados.size > 0;
  const rowsRef = useRef<Personalizado[]>([]);
  rowsRef.current = rows;
  /** Cambios de estado hechos aquí que la hoja aún puede no reflejar (evita que "regresen") */
  const pendientes = useRef<Map<string, { estado: string; t: number }>>(new Map());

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
      const crudo = (await r.json()) as Personalizado[];

      // Mantener los cambios de estado recientes hasta que la hoja los refleje
      const ahora = Date.now();
      let vencido = false;
      const data = crudo.map((p) => {
        const pe = pendientes.current.get(p.id);
        if (!pe) return p;
        if (p.estado === pe.estado) {
          pendientes.current.delete(p.id);
          return p;
        }
        if (ahora - pe.t > PROTEGER_MS) {
          pendientes.current.delete(p.id);
          vencido = true;
          return p;
        }
        return { ...p, estado: pe.estado };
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
      setSel((s) => (s ? data.find((p) => p.id === s.id) ?? s : s));
      setUltima(new Date());
      setError(
        vencido
          ? 'La hoja de cálculo no reflejó un cambio de estado. Revisa que la columna de estado de la hoja permita ese valor.'
          : '',
      );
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

  const aplicarLocal = (id: string, cambios: Partial<Personalizado>) => {
    setRows((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
    setSel((s) => (s && s.id === id ? { ...s, ...cambios } : s));
  };

  /** Guarda en la hoja. Cambia el estado al instante en pantalla y lo revierte solo si falla. */
  async function guardar(id: string, cambios: Partial<Personalizado>): Promise<boolean> {
    const previo = rowsRef.current.find((p) => p.id === id);
    setOcupados((prev) => new Set(prev).add(id));
    setError('');
    if (cambios.estado) {
      pendientes.current.set(id, { estado: cambios.estado, t: Date.now() });
      aplicarLocal(id, cambios);
    }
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
      aplicarLocal(id, cambios);
      marcarVisto(id);
      return true;
    } catch (e) {
      pendientes.current.delete(id);
      if (cambios.estado && previo) aplicarLocal(id, { estado: previo.estado });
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

  const abrir = (p: Personalizado) => {
    marcarVisto(p.id);
    setSel(p);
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
  const enProceso = rows.filter((r) => ['en_diseno', 'en_fabricacion', 'en_reparacion'].includes(r.estado)).length;

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return rows.filter((p) => {
      if (filtro !== 'todos' && p.estado !== filtro) return false;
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
    await Promise.all(ids.map((id) => guardar(id, { estado: estadoLote })));
    setMarcadas(new Set());
    setEstadoLote('');
  }

  const hayLote = marcadas.size > 0;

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
        <div><small>Cotizados</small><b>{cuenta('cotizado')}</b></div>
        <div><small>En proceso</small><b>{enProceso}</b></div>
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

      <div className="pzd-filtros pzd-filtros-estado" role="group" aria-label="Filtrar por estado">
        <button className={filtro === 'todos' ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos los estados</button>
        {TODOS_ESTADOS.map((e) => (
          <button key={e.v} className={filtro === e.v ? 'on' : ''} onClick={() => setFiltro(e.v)}>
            {e.l} ({cuenta(e.v)})
          </button>
        ))}
      </div>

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
              <th>Anticipo</th>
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
                    <img src={p.foto} alt={`Referencia de ${p.cliente}`} className="pzd-foto" onClick={() => abrir(p)} />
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
                <td className="pzd-desc">
                  <Solicitud p={p} compacto />
                </td>
                <td>{p.quilate || '—'}</td>
                <td>{cop(p.anticipo)}</td>
                <td>{p.entrega || '—'}</td>
                <td className="pzd-est">
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(estado) => guardar(p.id, { estado })} />
                  <Progreso p={p} />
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
                <Progreso p={p} />
              </div>

              {abierta && (
                <div className="pzd-m-body">
                  <Solicitud p={p} />
                  <dl className="pzd-campos fila">
                    <div><dt>Quilataje</dt><dd>{p.quilate || '—'}</dd></div>
                    <div><dt>Anticipo</dt><dd>{cop(p.anticipo)}</dd></div>
                    <div><dt>Entrega estimada</dt><dd>{p.entrega || '—'}</dd></div>
                    {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
                  </dl>
                  <SelectorEstado p={p} ocupado={ocupados.has(p.id)} onCambiar={(estado) => guardar(p.id, { estado })} />
                  <div className="pzd-acc full">
                    <button type="button" onClick={() => abrir(p)}>Ver detalles</button>
                    {p.telefono && (
                      <a className="wa" href={waCliente(p)} target="_blank" rel="noopener noreferrer" onClick={() => marcarVisto(p.id)}>WhatsApp</a>
                    )}
                  </div>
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

      {sel && (
        <Detalle
          key={sel.id}
          p={sel}
          guardando={ocupados.has(sel.id)}
          onCerrar={() => setSel(null)}
          onGuardar={(c) => guardar(sel.id, c)}
        />
      )}
    </div>
  );
}

/* ───────────────────────── Detalle (modal / hoja inferior en móvil) ───────────────────────── */
function Detalle({
  p,
  guardando,
  onCerrar,
  onGuardar,
}: {
  p: Personalizado;
  guardando: boolean;
  onCerrar: () => void;
  onGuardar: (c: Partial<Personalizado>) => Promise<boolean> | void;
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
  const esTaller = esClaseTaller(p.clase);

  return (
    <div className="pzd-modal" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Encargo de ${p.cliente}`}>
      <div className="pzd-card" onClick={(e) => e.stopPropagation()}>
        <div className="pzd-asa" aria-hidden />
        <button type="button" className="pzd-x" onClick={onCerrar} aria-label="Cerrar">×</button>

        <header className="pzd-cab">
          <h3>{p.cliente}</h3>
          <span className="pzd-ref">#{p.id.toUpperCase()}</span>
          <div className="pzd-cab-meta">
            <span className={`pzd-tag c-${p.clase || 'personalizado'}`}>{etiquetaClase(p.clase)}</span>
            <small>Recibido {fechaLarga(p.fecha)}</small>
          </div>
        </header>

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
          <Solicitud p={{ ...p, nota: '' }} />
          <dl className="pzd-campos fila">
            {p.tipo && <div><dt>Servicio</dt><dd>{sinPrefijo(p.tipo)}</dd></div>}
            {p.quilate && <div><dt>Oro</dt><dd>{p.quilate}</dd></div>}
            {p.presupuesto && <div><dt>Presupuesto</dt><dd>{p.presupuesto}</dd></div>}
          </dl>
        </Seccion>

        <Seccion titulo="Contacto y entrega" abierto={false}>
          <dl className="pzd-campos fila">
            {p.telefono && <div><dt>WhatsApp</dt><dd>{p.telefono}</dd></div>}
            {p.correo && <div><dt>Correo</dt><dd>{p.correo}</dd></div>}
            {p.modo_entrega && <div><dt>Entrega de la pieza</dt><dd>{MODOS[p.modo_entrega] ?? p.modo_entrega}</dd></div>}
            {p.direccion && <div><dt>Dirección</dt><dd>{p.direccion}</dd></div>}
            {!p.telefono && !p.correo && !p.modo_entrega && !p.direccion && <div><dt>Sin datos</dt><dd>—</dd></div>}
          </dl>
        </Seccion>

        <Seccion titulo="Gestión interna">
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
        </Seccion>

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
@keyframes pzd-giro { to { transform: rotate(360deg); } }

/* Estado de sincronización */
.pzd-sync { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.pzd-sync > span:not(.pzd-punto) { opacity: .85; }
.pzd-sync button { padding: 6px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.5); background: none; color: inherit; font: inherit; font-size: 12px; cursor: pointer; }
.pzd-sync button:disabled { opacity: .5; cursor: progress; }
.pzd-sync .pzd-activar { background: #e0b73f; border-color: #e0b73f; color: #1c1608; font-weight: 700; }
.pzd-sync .pzd-ok { color: #2e9e5e; font-weight: 600; }
.pzd-sync .pzd-off, .pzd-off { color: #a3261c; font-size: 12px; }
.pzd-punto { width: 8px; height: 8px; border-radius: 50%; background: #2ecc71; box-shadow: 0 0 0 0 rgba(46,204,113,.6); animation: pzd-pulso 2s infinite; }
.pzd-punto.off { background: #a3261c; animation: none; }
@keyframes pzd-pulso { 0% { box-shadow: 0 0 0 0 rgba(46,204,113,.55); } 70% { box-shadow: 0 0 0 8px rgba(46,204,113,0); } 100% { box-shadow: 0 0 0 0 rgba(46,204,113,0); } }

.pzd-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.pzd-filtros { display: flex; flex-wrap: wrap; gap: 8px; }
.pzd-filtros button { padding: 7px 14px; border-radius: 99px; border: 1px solid rgba(224,183,63,.4); background: none; color: inherit; cursor: pointer; font: inherit; font-size: 12.5px; }
.pzd-filtros button.on { background: #e0b73f; color: #1c1608; border-color: #e0b73f; font-weight: 600; }
.pzd-busca { min-width: 240px; padding: 9px 14px; border-radius: 99px; border: 1px solid #ddd5bd; background: #fff; color: #14201a; font: inherit; font-size: 16px; }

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
.pzd .pzd-desc { min-width: 260px; max-width: 340px; }
.pzd .pzd-est { min-width: 190px; display: table-cell; }
.pzd .pzd-est > * { margin-bottom: 8px; }
.pzd .pzd-est > *:last-child { margin-bottom: 0; }
.pzd-foto { display: block; width: 56px; height: 56px; object-fit: cover; border-radius: 10px; cursor: pointer; border: 1px solid rgba(224,183,63,.4); }
.pzd-foto.sm { width: 52px; height: 52px; flex: 0 0 52px; }
.pzd-foto.vacio { display: grid; place-items: center; opacity: .4; cursor: default; }
.pzd-nofoto { opacity: .4; }
.pzd-vacio { text-align: center; padding: 32px !important; opacity: .65; margin: 0; }

/* Solicitud ordenada */
.pzd-sol { display: grid; gap: 8px; }
.pzd-sol-tx { margin: 0; font-size: 13.5px; line-height: 1.45; white-space: pre-line; font-weight: 500; }
.pzd-sol.compacto .pzd-sol-tx { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.pzd-campos { margin: 0; display: grid; gap: 6px; }
.pzd-campos > div { display: grid; grid-template-columns: 118px 1fr; gap: 8px; align-items: baseline; padding: 6px 10px; border-radius: 10px; background: rgba(224,183,63,.1); }
.pzd-campos dt { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; opacity: .65; }
.pzd-campos dd { margin: 0; font-size: 13px; line-height: 1.35; word-break: break-word; }
.pzd-campos.fila { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.pzd-campos.fila > div { grid-template-columns: 1fr; gap: 2px; }
.pzd-nota { margin: 0; font-size: 12px; font-style: italic; opacity: .75; }
.pzd-nota b { font-style: normal; }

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

.pzd-acc { display: flex; gap: 8px; white-space: nowrap; }
.pzd-acc.full { flex-wrap: wrap; white-space: normal; }
.pzd-acc button, .pzd-btns button, .pzd a.wa { padding: 8px 14px; border-radius: 99px; border: 1px solid #b08d3c; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; text-decoration: none; line-height: 1.2; text-align: center; }
.pzd a.wa { background: #25d366; border-color: #25d366; color: #07240f; font-weight: 700; }
.pzd-btns .pri { background: #0b4a2e; border-color: #0b4a2e; color: #f3e2a6; }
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
.pzd-m-est { display: grid; gap: 8px; padding: 10px 12px 12px; }
.pzd-estado-chip { width: fit-content; padding: 3px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 700; color: #1c1608; background: #e0b73f; }
.pzd-m-body { display: grid; gap: 12px; padding: 12px; border-top: 1px dashed rgba(224,183,63,.35); animation: pzd-in .25s ease both; }
.pzd-m-body .pzd-sel select { flex: 1; }

/* Modal */
.pzd-modal { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: grid; place-items: center; padding: 16px; }
.pzd-card { position: relative; width: min(600px, 100%); max-height: 92vh; overflow: auto; padding: 22px; border-radius: 20px; background: #fffdf8; color: #14201a; display: grid; gap: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.45); animation: pzd-in .25s ease both; }
.pzd-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: -6px auto 2px; }
.pzd-cab { display: grid; gap: 4px; padding-right: 34px; }
.pzd-cab h3 { margin: 0; font-size: 21px; line-height: 1.15; }
.pzd-ref { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: #8a6d1f; }
.pzd-cab-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.pzd-cab-meta small { color: #6b7a72; font-size: 12px; }
.pzd-estado-box { display: grid; gap: 10px; padding: 12px; border-radius: 14px; background: #f6f2e4; }
.pzd-card .pzd-campos > div { background: #f6f2e4; }
.pzd-card .pzd-sol-tx { font-size: 14.5px; }
.pzd-sec { border: 1px solid #ece4cc; border-radius: 14px; background: #fff; }
.pzd-sec > summary { cursor: pointer; list-style: none; padding: 12px 14px; font-size: 13px; font-weight: 700; color: #4f6159; display: flex; justify-content: space-between; align-items: center; }
.pzd-sec > summary::-webkit-details-marker { display: none; }
.pzd-sec > summary::after { content: '▾'; font-size: 14px; transition: transform .2s; }
.pzd-sec[open] > summary::after { transform: rotate(180deg); }
.pzd-sec-body { display: grid; gap: 10px; padding: 0 14px 14px; }
.pzd-big { display: block; width: 100%; max-height: 300px; object-fit: contain; border-radius: 12px; background: #f3eedb; }
.pzd-card label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; color: #4f6159; }
.pzd-card label input, .pzd-card label textarea { width: 100%; font-weight: 400; font-size: 16px; box-sizing: border-box; }
.pzd-fila { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pzd-btns { display: flex; gap: 10px; flex-wrap: wrap; }
.pzd-x { position: absolute; top: 10px; right: 12px; width: 36px; height: 36px; border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #4f6159; }

@media (max-width: 900px) {
  .pzd-kpis { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 760px) {
  .pzd-tabla { display: none; }
  .pzd-cards { display: grid; }
  .pzd-pag { justify-content: center; }
  .pzd-pag-info, .pzd-pag-tam { width: 100%; justify-content: center; text-align: center; }
  .pzd-filtros-estado { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; }
  .pzd-filtros-estado button { white-space: nowrap; flex: 0 0 auto; }
  .pzd-lote { bottom: 8px; }
  .pzd-modal { align-items: end; padding: 0; }
  .pzd-card { width: 100%; max-height: 92vh; border-radius: 22px 22px 0 0; padding: 14px 16px 22px; animation: pzd-sube .3s cubic-bezier(.2,.7,.2,1) both; }
  .pzd-asa { display: block; }
  .pzd-campos > div { grid-template-columns: 1fr; gap: 2px; }
}
@keyframes pzd-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 700px) {
  .pzd-fila { grid-template-columns: 1fr; }
  .pzd-busca { width: 100%; min-width: 0; }
  .pzd-aviso { top: 8px; }
}
@media (prefers-reduced-motion: reduce) { .pzd-aviso, .pzd-aviso-ico, .pzd-punto, .pzd tr.pzd-nueva td, .pzd-spin, .pzd-card, .pzd-m-body { animation: none; } }
`;