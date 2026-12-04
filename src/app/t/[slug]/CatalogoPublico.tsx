// 📁 RUTA: src/app/t/[slug]/CatalogoPublico.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Catálogo en ANILLO 3D: tarjetas de vidrio que giran sin parar (web y móvil), fondo terciopelo.webp
// e iconos lucide-react. Fotos en WebP/AVIF (optimizador de Next) y el diseñador "Arma tu manilla"
// se descarga solo cuando el cliente abre esa pestaña.
// 🖼️ IMAGEN: coloca terciopelo2.webp en  /public/terciopelo2.webp  (si está en otra ruta, cambia FONDO_CATALOGO).
'use client';

import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ShoppingCart, Heart as HeartIcon, Check as CheckIcon, X, ChevronLeft, ChevronRight, Bookmark as BookmarkIcon } from 'lucide-react';
import { rutaFoto } from '@/lib/foto-url';
import dynamic from 'next/dynamic';
import type { DatosMalla } from './SeccionesTaller';


/** El diseñador de manilla (con su vista 3D) es pesado: se descarga solo al abrir su pestaña */
const cargarTaller = () => import('./SeccionesTaller');
const ArmaMalla = dynamic(() => cargarTaller().then((m) => m.ArmaMalla), {
  ssr: false,
  loading: () => <p className="rd-malla-carga">Cargando el diseñador de manillas…</p>,
});
import AnalyticsTracker, { track } from '@/components/analitica/AnalyticsTracker';   // ⟵ ANALÍTICA: recolector de visitas y clics

export type VarianteP = { tamano: string; peso: string; stock: number; precio: number; fotos: string[] };
export type PrendaP = {
  id: string; codigo: string; nombre: string; categoria: string;
  quilate: string; descripcion: string; variantes: VarianteP[];
};

type Item = { key: string; id: string; nombre: string; tamano: string; precio: number; qty: number; max: number; foto: string };
type Vista = 'catalogo' | 'malla';

const LS_CARRITO = 'mw-carrito';
const LS_LIKES = 'mw-likes';
const EV_CARRITO = 'mw-carrito';
const EV_ABRIR = 'mw-abrir-carrito';
/** Para cambiar de sección desde fuera: window.dispatchEvent(new CustomEvent('mw-vista', { detail: 'malla' }))
 *  'taller' ya no es pestaña: baja hasta la sección del taller. */
const EV_VISTA = 'mw-vista';
const LS_CUPON = 'mw-cupon';
const LS_ENVIO = 'mw-envio';
const ID_MALLA = 'malla-personalizada';

/** Imagen de fondo del catálogo (archivo en /public) */
const FONDO_CATALOGO = '/terciopelo2.webp';

/** Apartado ("Separar"): la pieza queda reservada entre 20 y 30 días */
const DIAS_MIN = 20;
const DIAS_MAX = 30;

/** Anillo: cuánto tarda en pasar de una tarjeta a la siguiente y cuánto espera tras una interacción manual */
const AUTO_MS = 4500;
const PAUSA_MANUAL_MS = 8000;

/** Cupón aplicado desde la sección de Promociones */
type Cupon = { codigo: string; nombre: string; tipo: 'porcentaje' | 'monto'; valor: number; hasta: string };

/** Datos de entrega del cliente (se recuerdan en el navegador) */
type Envio = {
  entrega: 'domicilio' | 'recoger';
  nombre: string; telefono: string; correo: string;
  zona: string; barrio: string; direccion: string; complemento: string; indicaciones: string;
};
const ENVIO_VACIO: Envio = {
  entrega: 'domicilio', nombre: '', telefono: '', correo: '',
  zona: '', barrio: '', direccion: '', complemento: '', indicaciones: '',
};
const mismaZona = (a: string, b: string) => {
  const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  return !!a && !!b && n(a) === n(b);
};
const PASOS = ['Carrito', 'Envío', 'Confirmar'];

const soloCelular = (t: string) => {
  let d = t.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  return d;
};

function validarEnvio(e: Envio, zonas: string[]): Partial<Record<keyof Envio, string>> {
  const r: Partial<Record<keyof Envio, string>> = {};
  const nombre = e.nombre.trim();
  if (nombre.length < 5 || nombre.split(/\s+/).length < 2) r.nombre = 'Escribe tu nombre y apellido';
  if (!/^3\d{9}$/.test(soloCelular(e.telefono))) r.telefono = 'Celular de 10 dígitos. Ej: 3001234567';
  if (e.correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.correo.trim())) r.correo = 'El correo no es válido';
  if (e.entrega === 'domicilio') {
    if (zonas.length ? !zonas.some((z) => mismaZona(z, e.zona)) : e.zona.trim().length < 2)
      r.zona = zonas.length ? 'Elige tu zona de entrega' : 'Indica la zona de entrega';
    if (e.barrio.trim().length < 2) r.barrio = 'Indica el barrio';
    if (e.direccion.trim().length < 5) r.direccion = 'Escribe la dirección completa';
  }
  return r;
}

/** URL a mostrar; si rutaFoto falla o no aplica, se usa el valor tal cual */
const srcFoto = (f?: string) => {
  if (!f) return '';
  if (/^(data:|blob:)/.test(f)) return f;
  try { return rutaFoto(f) || f; } catch { return f; }
};

/** Foto optimizada por Next: WebP/AVIF según el navegador y al ancho pedido (pesa 5–20 veces menos que el original).
    Anchos válidos por defecto en Next: 256, 384, 640, 750, 828, 1080, 1200. */
const srcOpt = (f: string, w: number) => {
  const u = srcFoto(f);
  if (!u || /^(data:|blob:)/.test(u) || /\.svg(\?|$)/i.test(u)) return u;
  return `/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=75`;
};

/** Orden preferido de las categorías (las demás van después, en el orden en que aparecen) */
const ORDEN_CAT = ['collares', 'cadenas', 'anillos', 'aretes', 'pulseras', 'dijes'];
const slugCat = (k: string) => k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Clave estable de una categoría: ignora mayúsculas, tildes y espacios ("collares " = "Collares") */
const CLAVE_OTRAS = 'otras-piezas';
const claveCat = (k: string) => slugCat(k || '') || CLAVE_OTRAS;

/** Texto a mostrar: "collares" → "Collares" */
const etiquetaCat = (k: string) => {
  const t = (k || '').trim().replace(/\s+/g, ' ');
  if (!t) return 'Otras piezas';
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
};

/** ⟵ ANALÍTICA: datos de una pieza para los reportes */
const datosPieza = (p: PrendaP) => ({ id: p.id, nombre: p.nombre, cat: etiquetaCat(p.categoria) });

const rangoCat = (clave: string) => {
  const i = ORDEN_CAT.indexOf(clave);
  return i < 0 ? 99 : i;
};

const cop = (n: number) => (n > 0 ? `$${n.toLocaleString('es-CO')}` : 'Consultar');

function leer<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
}
function guardar(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio o modo privado */ }
}

/** Fecha de vencimiento de un apartado de N días (hora de Colombia) */
const fechaApartado = (dias: number) => {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/* ---------- Iconos (lucide-react, con la misma API de antes) ---------- */
const Cart = ({ s = 18 }: { s?: number }) => <ShoppingCart size={s} strokeWidth={1.7} aria-hidden />;
const Heart = ({ on, s = 16 }: { on: boolean; s?: number }) => (
  <HeartIcon size={s} strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} aria-hidden />
);
const Check = ({ s = 18 }: { s?: number }) => <CheckIcon size={s} strokeWidth={2.2} aria-hidden />;
const Close = () => <X size={18} strokeWidth={1.8} aria-hidden />;
const Chev = ({ dir }: { dir: 'l' | 'r' }) => (dir === 'l'
  ? <ChevronLeft size={16} strokeWidth={2} aria-hidden />
  : <ChevronRight size={16} strokeWidth={2} aria-hidden />);
const Bookmark = ({ s = 16 }: { s?: number }) => <BookmarkIcon size={s} strokeWidth={1.8} aria-hidden />;

/* ---------- Icono del carrito para la cabecera (lo usa page.tsx). Es el ÚNICO botón del carrito. ---------- */
export function CarritoHeader() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const sync = () => setN(leer<Item[]>(LS_CARRITO, []).reduce((a, i) => a + i.qty, 0));
    sync();
    window.addEventListener(EV_CARRITO, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EV_CARRITO, sync); window.removeEventListener('storage', sync); };
  }, []);
  return (
    <button type="button" className="mc-hbtn" aria-label={`Abrir carrito (${n})`}
      onClick={() => window.dispatchEvent(new Event(EV_ABRIR))}>
      <Cart s={22} />
      {n > 0 && <span className="mc-badge">{n}</span>}
    </button>
  );
}

/** Estado de stock de una variante */
function estadoStock(stock: number) {
  if (stock <= 0) return { t: 'Agotado', c: 'ago' };
  if (stock === 1) return { t: 'Última unidad', c: 'ult' };
  return { t: `${stock} disponibles`, c: 'ok' };
}
const mod = (a: number, n: number) => ((a % n) + n) % n;
const varianteInicial = (p: PrendaP) => p.variantes.find((v) => v.stock > 0) ?? p.variantes[0];
const portada = (p: PrendaP) => varianteInicial(p)?.fotos[0] || p.variantes.find((v) => v.fotos.length)?.fotos[0] || '';
const sinMovimiento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** URL de cada foto: primero la optimizada (WebP/AVIF); si falla, la ruta normal; si también falla, el valor original */
function useFotos() {
  const [nivel, setNivel] = useState<Record<string, number>>({});
  return {
    url: (f: string, w = 640) => {
      const n = nivel[f] ?? 0;
      return n === 0 ? srcOpt(f, w) : n === 1 ? srcFoto(f) : f;
    },
    falla: (f: string) => setNivel((r) => {
      const n = r[f] ?? 0;
      if (n >= 2) return r;
      const sig = n === 0 && srcOpt(f, 640) === srcFoto(f) ? 2 : n + 1;   // si no había versión optimizada, salta al original
      return { ...r, [f]: sig };
    }),
  };
}

function useEsMovil() {
  const [movil, setMovil] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(max-width: 760px)');
    const f = () => setMovil(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return movil;
}

/* ═════════════ ANILLO 3D: tarjetas de vidrio que giran continuo ═════════════
   El anillo tiene M tarjetas fijas. Cada tarjeta muestra la pieza que le toca según cuál va al frente;
   las piezas se reciclan por detrás del anillo (ahí no se ven), así funciona con 3 o con 300 piezas.
   El giro se pinta directo en el DOM (sin re-renderizar React en cada cuadro). */
const M = 10;                 // tarjetas del anillo
const PASO = 360 / M;         // grados entre tarjetas
const ESPACIO = 1.12;         // separación entre tarjetas (1 = pegadas)
type Dim = { w: number; h: number; alto: number; persp: number; px: number };
const DIM_WEB: Dim = { w: 310, h: 440, alto: 530, persp: 1600, px: 0.25 };
const DIM_MOVIL: Dim = { w: 220, h: 320, alto: 390, persp: 1000, px: 0.4 };
const radioAnillo = (w: number) => (w / 2) / Math.tan(Math.PI / M) * ESPACIO;

/** Transformación y opacidad de la tarjeta j cuando el anillo está girado "rot" grados */
function estiloTarjeta(j: number, rot: number, r: number) {
  const rel = mod(j * PASO + rot + 180, 360) - 180;       // ángulo respecto al frente (−180…180)
  const a = Math.abs(rel);
   const op = a >= 100 ? 0 : 1 - Math.pow(a / 100, 2.4);
  const sc = 1 + 0.07 * Math.max(0, 1 - a / PASO);
  return { op, front: a < PASO / 2, transform: `rotateY(${j * PASO}deg) translateZ(${r}px) scale(${sc})` };
}

type Fotos = ReturnType<typeof useFotos>;
function Carta({ p, fotos }: { p: PrendaP; fotos: Fotos }) {
  const f = portada(p);
  const v = varianteInicial(p);
  return (
    <>
      {f
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={fotos.url(f, 640)} alt="" draggable={false} loading="lazy" decoding="async" onError={() => fotos.falla(f)} />
        : <svg className="rd-gema" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.6" aria-hidden>
            <path d="M6 4h12l4 5-10 11L2 9zM2 9h20M9 4l-2 5 5 11 5-11-2-5" />
          </svg>}
      <div className="rd-carta-txt">
        <small>{etiquetaCat(p.categoria)}</small>
        <b>{p.nombre}</b>
        <span>{v.stock <= 0 ? 'Agotado' : cop(v.precio)}</span>
      </div>
    </>
  );
}

type PropsRueda = {
  lista: PrendaP[]; categoria: string; quieto: boolean; disco: ReactNode;
  likes: string[]; conteos: Record<string, number>;
  onAbrir: (p: PrendaP) => void; onLike: (p: PrendaP) => void; onAdd: (p: PrendaP) => void;
};

function Rueda({ lista, categoria, quieto, disco, likes, conteos, onAbrir, onLike, onAdd }: PropsRueda) {
  const movil = useEsMovil();
  const d = movil ? DIM_MOVIL : DIM_WEB;
  const r = radioAnillo(d.w);
  const fotos = useFotos();
  const n = lista.length;
  const anillo = n >= 3;                         // con 1 o 2 piezas no hay anillo: se muestran en fila

  const [frontK, setFrontK] = useState(0);       // posición entera que está al frente
  const [fijo, setFijo] = useState(0);           // pieza elegida cuando no hay anillo

  const rot = useRef(0);                         // giro actual del anillo (grados)
  const meta = useRef<number | null>(null);      // giro al que se dirige (clic, flechas, soltar arrastre)
  const frontRef = useRef(0);
  const rRef = useRef(r);
  const quietoRef = useRef(quieto);
  const visibleRef = useRef(true);
  const caja = useRef<HTMLDivElement>(null);
  const aro = useRef<HTMLDivElement>(null);
  const cartas = useRef<(HTMLDivElement | null)[]>([]);
  const encima = useRef(false);
  const pausaHasta = useRef(0);
  const arrastre = useRef<{ x: number; rot: number; movio: boolean; t: number; v: number } | null>(null);
  const ignorarClic = useRef(false);

  useEffect(() => { quietoRef.current = quieto; }, [quieto]);

  /** Pinta el anillo y cada tarjeta directo en el DOM */
  const pintar = useCallback(() => {
    const rr = rRef.current;
    if (aro.current) aro.current.style.transform = `translateZ(${-rr}px) rotateY(${rot.current}deg)`;
    cartas.current.forEach((el, j) => {
      if (!el) return;
      const e = estiloTarjeta(j, rot.current, rr);
      el.style.transform = e.transform;
      el.style.opacity = String(e.op);
      el.style.pointerEvents = e.op < 0.08 ? 'none' : 'auto';
      el.dataset.f = e.front ? '1' : '';
    });
    const k = Math.round(-rot.current / PASO);
    if (k !== frontRef.current) { frontRef.current = k; setFrontK(k); }
  }, []);

  useEffect(() => { rRef.current = r; if (anillo) pintar(); }, [r, anillo, pintar]);

  /* Solo gira cuando la rueda está en pantalla */
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([en]) => { visibleRef.current = en.isIntersecting; });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Bucle de animación: giro continuo + ir hacia la meta con suavidad */
  useEffect(() => {
    if (!anillo) return;
    const reducido = sinMovimiento();
    let raf = 0;
    let ultimo = performance.now();
    let previo = NaN;
    const f = (t: number) => {
      const dt = Math.min(64, t - ultimo);
      ultimo = t;
      if (!arrastre.current) {
        if (meta.current !== null) {
          const dif = meta.current - rot.current;
          if (reducido || Math.abs(dif) < 0.04) { rot.current = meta.current; meta.current = null; }
          else rot.current += dif * (1 - Math.exp(-dt / 110));
        } else if (!movil && !reducido && !quietoRef.current && !encima.current && visibleRef.current && !document.hidden && Date.now() >= pausaHasta.current) {
          rot.current -= (dt * PASO) / AUTO_MS;            // giro continuo, una tarjeta cada AUTO_MS
        }
      }
      if (rot.current !== previo) { previo = rot.current; pintar(); }
      raf = requestAnimationFrame(f);
    };
    pintar();
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [anillo, movil, pintar]);

  /* En celular el anillo avanza una tarjeta cada AUTO_MS y descansa (girar sin parar ocupa el teléfono y atrasa los toques) */
  useEffect(() => {
    if (!anillo || !movil || sinMovimiento()) return;
    const t = window.setInterval(() => {
      if (quietoRef.current || arrastre.current || !visibleRef.current || document.hidden || Date.now() < pausaHasta.current) return;
      meta.current = -(Math.round(-rot.current / PASO) + 1) * PASO;
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [anillo, movil]);

  /* Precarga y decodifica las fotos del anillo apenas aparece, para que no se vean huecos al girar */
  const idsLista = lista.map((x) => x.id).join('|');
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      // la del frente y sus vecinas de ambos lados; las demás se bajan al girar
      [0, 1, 2, 3, -1, -2, -3].forEach((k) => {
        const f = portada(lista[mod(k, lista.length)]);
        if (!f) return;
        const im = new Image();
        im.decoding = 'async';
        im.src = fotos.url(f);
      });
    }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsLista]);

  const pausar = () => { pausaHasta.current = Date.now() + PAUSA_MANUAL_MS; };

  /** Gira d tarjetas (1 = siguiente, −1 = anterior) */
  const mover = (dir: number) => {
    if (!anillo) { setFijo((i) => mod(i + dir, n)); return; }
    pausar();
    const base = meta.current !== null ? meta.current : rot.current;
    meta.current = -(Math.round(-base / PASO) + dir) * PASO;
  };
  /** Lleva la tarjeta en la posición k al frente */
  const irA = (k: number) => { pausar(); meta.current = -k * PASO; };

  /* Arrastrar: con el dedo de lado a lado (arriba/abajo sigue desplazando la página) */
  const soltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || !a.movio) return;
    ignorarClic.current = true;
    window.setTimeout(() => { ignorarClic.current = false; }, 80);
    meta.current = Math.round((rot.current + a.v * 180) / PASO) * PASO;   // inercia corta y encaja en una tarjeta
  };

  const actual = anillo ? mod(frontK, n) : Math.min(fijo, n - 1);
  const pieza = lista[actual];
  const v = varianteInicial(pieza);

  const info = (
    <div className="rd-info" aria-live="off">
      <div className="rd-info-fila">
        <button type="button" className="rd-flecha" aria-label="Pieza anterior" onClick={() => mover(-1)} disabled={n < 2}><Chev dir="l" /></button>
        <div className="rd-info-txt" key={pieza.id}>
          <small>{categoria} · {actual + 1} de {n}</small>
          <h4>{pieza.nombre}</h4>
          <b>{cop(v.precio)}</b>
          <span>
            {[pieza.quilate && `Oro ${pieza.quilate}K`, v.peso && `${v.peso} g`,
              pieza.variantes.length > 1 && `${pieza.variantes.length} tamaños`].filter(Boolean).join(' · ')}
          </span>
          {v.stock <= 0 && <em>Agotado</em>}
        </div>
        <button type="button" className="rd-flecha" aria-label="Pieza siguiente" onClick={() => mover(1)} disabled={n < 2}><Chev dir="r" /></button>
      </div>
      <div className="rd-botones">
        <button type="button" className="rd-ver" onClick={() => onAbrir(pieza)}>Ver detalle</button>
        <button type="button" className="rd-icono" aria-label="Agregar al carrito" disabled={v.stock <= 0 || v.precio <= 0}
          onClick={() => (pieza.variantes.length > 1 ? onAbrir(pieza) : onAdd(pieza))}><Cart s={18} /></button>
        <button type="button" className={`rd-icono${likes.includes(pieza.id) ? ' on' : ''}`} aria-pressed={likes.includes(pieza.id)}
          aria-label="Me encanta" onClick={() => onLike(pieza)}>
          <Heart on={likes.includes(pieza.id)} s={18} />{(conteos[pieza.id] ?? 0) > 0 && <i>{conteos[pieza.id]}</i>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="rd" ref={caja}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
      onPointerLeave={() => { encima.current = false; }}>
      <div className="rd-escena">
        <div className="rd-disco">{disco}</div>

        {anillo ? (
          <div className="rd-stage" style={{ height: d.alto, perspective: d.persp }} role="group" tabIndex={0}
            aria-label={`Piezas de ${categoria}. Usa las flechas del teclado para girar.`}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
              if (e.key === 'Enter') onAbrir(pieza);
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              meta.current = null;
              pausar();
              arrastre.current = { x: e.clientX, rot: rot.current, movio: false, t: performance.now(), v: 0 };
            }}
            onPointerMove={(e) => {
              const a = arrastre.current;
              if (!a) return;
              const dx = e.clientX - a.x;
              if (!a.movio) {
                if (Math.abs(dx) < 8) return;
                a.movio = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }
              const antes = rot.current;
              rot.current = a.rot + dx * d.px;
              const ahora = performance.now();
              const dt = Math.max(1, ahora - a.t);
              a.v = a.v * 0.6 + ((rot.current - antes) / dt) * 0.4;   // velocidad suavizada (grados por ms)
              a.t = ahora;
            }}
            onPointerUp={soltar} onPointerCancel={soltar}
            onPointerLeave={() => { if (arrastre.current && !arrastre.current.movio) arrastre.current = null; }}>
            <span className="rd-base" aria-hidden />
            <div className="rd-aro3d" ref={aro}>
              {Array.from({ length: M }, (_, j) => {
                const k = j + M * Math.round((frontK - j) / M);   // posición entera que ocupa esta tarjeta
                const p = lista[mod(k, n)];
                const e0 = estiloTarjeta(j, 0, r);
                return (
                  <div key={j} ref={(el) => { cartas.current[j] = el; }} className="rd-carta" role="button" aria-label={`Ver ${p.nombre}`}
                    style={{ width: d.w, height: d.h, marginLeft: -d.w / 2, marginTop: -d.h / 2, transform: e0.transform, opacity: e0.op }}
                    onClick={() => {
                      if (ignorarClic.current) return;
                      if (k === frontRef.current) onAbrir(p); else irA(k);
                    }}>
                    <Carta p={p} fotos={fotos} />
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rd-stage rd-fila" style={{ height: d.alto }}>
            <span className="rd-base" aria-hidden />
            {lista.map((p, i) => (
              <div key={p.id} className="rd-carta est" role="button" aria-label={`Ver ${p.nombre}`} data-f={i === actual ? '1' : ''}
                style={{ width: d.w, height: d.h }}
                onClick={() => (i === actual ? onAbrir(p) : setFijo(i))}>
                <Carta p={p} fotos={fotos} />
              </div>
            ))}
          </div>
        )}

        {info}
        {movil && n > 1 && <p className="rd-pista">Desliza hacia los lados para girar · toca una pieza para verla</p>}
      </div>
    </div>
  );
}

/* ═════════════ "Ver todas": todas las piezas de la categoría ═════════════ */
function Cuadricula({ lista, onAbrir }: { lista: PrendaP[]; onAbrir: (p: PrendaP) => void }) {
  const fotos = useFotos();
  return (
    <ul className="rd-grid">
      {lista.map((p) => {
        const f = portada(p);
        return (
          <li key={p.id}>
            <button type="button" onClick={() => onAbrir(p)}>
              {f
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={fotos.url(f, 384)} alt="" loading="lazy" decoding="async" onError={() => fotos.falla(f)} />
                : <i />}
              <span>{p.nombre}</span>
              <b>{cop(varianteInicial(p).precio)}</b>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ═════════════ Ficha detallada (ventana) ═════════════ */
const RASGOS: { t: string; d: string }[] = [
  { t: 'Oro certificado', d: 'M6 4h12l4 5-10 11L2 9zM2 9h20' },
  { t: 'Garantía de por vida', d: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4' },
  { t: 'Envío asegurado', d: 'M2 6h11v10H2zM13 10h5l3 3v3h-8M5 17.5a1.8 1.8 0 1 0 3.6 0M15 17.5a1.8 1.8 0 1 0 3.6 0' },
  { t: 'Diseño a medida', d: 'M12 20h9M16.5 3.5l4 4L8 20l-5 1 1-5z' },
];

type PropsFicha = {
  p: PrendaP; liked: boolean; conteo: number; varias: boolean; wa: string;
  enCarrito: (v: VarianteP) => number;
  onLike: () => void; onAdd: (v: VarianteP, qty: number) => void; onComprar: (v: VarianteP, qty: number) => void;
  onSeparar: (v: VarianteP) => void; onCompartir: () => void; onOtra: (d: 1 | -1) => void; onCerrar: () => void;
};

function Ficha({ p, liked, conteo, varias, wa, enCarrito, onLike, onAdd, onComprar, onSeparar, onCompartir, onOtra, onCerrar }: PropsFicha) {
  const [idx, setIdx] = useState(Math.max(0, p.variantes.findIndex((x) => x.stock > 0)));
  const [foto, setFoto] = useState(0);
  const [qty, setQty] = useState(1);
  const [girando, setGirando] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const fotos = useFotos();
  const xIni = useRef<number | null>(null);
  const deslizo = useRef(false);
  const cerrar = useRef<HTMLButtonElement>(null);

  const v = p.variantes[idx] ?? p.variantes[0];
  const lista = v.fotos.length ? v.fotos : [portada(p)].filter(Boolean);
  const f = lista[Math.min(foto, lista.length - 1)] ?? '';
  const est = estadoStock(v.stock);
  const disp = Math.max(0, v.stock - enCarrito(v));          // lo que aún se puede agregar
  const cant = Math.min(qty, Math.max(1, disp));
  const puede = disp > 0 && v.precio > 0;
  const categoria = etiquetaCat(p.categoria);

  const pasar = (d: number) => { setZoom(null); setFoto((i) => mod(i + d, lista.length)); };
  const elegir = (i: number) => { setIdx(i); setFoto(0); setQty(1); setZoom(null); setGirando(false); };

  useEffect(() => { cerrar.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'ArrowRight' && lista.length > 1) pasar(1);
      if (e.key === 'ArrowLeft' && lista.length > 1) pasar(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  /* "Girar fotos": recorre las fotos de la pieza una tras otra */
  useEffect(() => {
    if (!girando || lista.length < 2) return;
    const t = window.setInterval(() => setFoto((i) => mod(i + 1, lista.length)), 1300);
    return () => window.clearInterval(t);
  }, [girando, lista.length]);

  const wsp = wa !== '#' ? `${wa}${wa.includes('?') ? '&' : '?'}text=${encodeURIComponent(`Hola, quiero consultar el precio de ${p.nombre}${v.tamano ? ` (${v.tamano})` : ''}.`)}` : '';

  return (
    <>
      <div className="fx-back" onClick={onCerrar} />
      <div className="fx" role="dialog" aria-modal="true" aria-label={p.nombre}>
        <button ref={cerrar} type="button" className="fx-x" aria-label="Cerrar" onClick={onCerrar}><Close /></button>

        {/* ── Fotos ── */}
        <div className="fx-media">
          <div className={`fx-escaparate${lista.length > 1 ? ' con-minis' : ''}`}>
            <span className={`fx-sello ${est.c}`}>{est.c === 'ok' ? categoria : est.t}</span>
            {lista.length > 1 && (
              <div className="fx-minis" role="group" aria-label="Fotos">
                {lista.map((m, i) => (
                  <button key={`${m}-${i}`} type="button" data-on={i === foto} aria-label={`Foto ${i + 1}`}
                    onClick={() => { setGirando(false); setZoom(null); setFoto(i); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fotos.url(m, 256)} alt="" loading="lazy" decoding="async" onError={() => fotos.falla(m)} />
                  </button>
                ))}
              </div>
            )}
            <div className="fx-vitrina">
              <div className={`fx-foto${zoom ? ' zoom' : ''}`}
                onTouchStart={(e) => { xIni.current = e.touches[0].clientX; deslizo.current = false; }}
                onTouchEnd={(e) => {
                  if (xIni.current === null || lista.length < 2) return;
                  const dx = e.changedTouches[0].clientX - xIni.current;
                  xIni.current = null;
                  if (Math.abs(dx) > 40) { deslizo.current = true; setGirando(false); pasar(dx < 0 ? 1 : -1); }
                }}
                onClick={(e) => {
                  if (deslizo.current) { deslizo.current = false; return; }
                  const r = e.currentTarget.getBoundingClientRect();
                  setGirando(false);
                  setZoom(zoom ? null : `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
                }}>
                {f
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img key={f} className={girando ? 'gira' : ''} src={fotos.url(f, zoom ? 1200 : 828)} alt={p.nombre} draggable={false} decoding="async"
                      style={zoom ? { transformOrigin: zoom } : undefined} onError={() => fotos.falla(f)} />
                  : <span>Sin foto</span>}
              </div>
              <div className="fx-pedestal" aria-hidden />
            </div>
            {lista.length > 1 && (
              <button type="button" className="fx-girar" aria-pressed={girando} onClick={() => { setZoom(null); setGirando((x) => !x); }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" /></svg>
                {girando ? 'Detener' : 'Girar fotos'}
              </button>
            )}
          </div>
          <ul className="fx-rasgos">
            {RASGOS.map((r) => (
              <li key={r.t}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={r.d} /></svg>
                <span>{r.t}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Datos ── */}
        <div className="fx-panel">
          <small className="fx-ceja">{categoria}{p.codigo ? ` · SKU ${p.codigo}` : ''}</small>
          <h3>{p.nombre}</h3>
          {p.descripcion && <p className="fx-desc">{p.descripcion}</p>}

          <div className="fx-precio"><b>{cop(v.precio)}</b></div>
          <span className={`fx-stock ${est.c}`}><i />{est.c === 'ok' ? `En stock · ${est.t}` : est.t}</span>

          <div className="fx-datos">
            {p.quilate && <div><small>Material</small><b>Oro {p.quilate}K</b></div>}
            <div><small>Peso exacto</small><b>{v.peso ? `${v.peso} g` : '—'}</b></div>
            <div><small>Tamaño</small><b>{v.tamano || 'Único'}</b></div>
          </div>

          {p.variantes.length > 1 && (
            <div className="fx-bloque">
              <span>Elige el tamaño</span>
              <div className="fx-tams" role="group" aria-label="Tamaño">
                {p.variantes.map((x, i) => (
                  <button key={i} type="button" data-on={i === idx} data-ago={x.stock <= 0} aria-pressed={i === idx} onClick={() => elegir(i)}>
                    <b>{x.tamano || `Opción ${i + 1}`}</b>
                    <small>{x.stock <= 0 ? 'Agotado' : cop(x.precio)}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="fx-linea">
            <div className="fx-bloque">
              <span>Cantidad</span>
              <div className="fx-cant">
                <button type="button" aria-label="Quitar uno" disabled={cant <= 1} onClick={() => setQty(cant - 1)}>−</button>
                <b>{cant}</b>
                <button type="button" aria-label="Agregar uno" disabled={cant >= disp} onClick={() => setQty(cant + 1)}>+</button>
              </div>
            </div>
            <div className="fx-redondos">
              <button type="button" aria-label="Compartir" onClick={onCompartir}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" /><path d="m8.4 10.8 7.2-4.5M8.4 13.2l7.2 4.5" /></svg>
              </button>
              <button type="button" className={liked ? 'on' : ''} aria-pressed={liked} aria-label="Me encanta" onClick={onLike}>
                <Heart on={liked} s={18} />{conteo > 0 && <i>{conteo}</i>}
              </button>
            </div>
          </div>
          {v.stock > 0 && disp === 0 && <p className="fx-aviso">Ya tienes en el carrito todas las unidades disponibles.</p>}

          <div className="fx-acciones">
            {v.precio <= 0 && wsp ? (
              <a className="fx-oro" href={wsp} target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a>
            ) : (
              <>
                <button type="button" className="fx-oro" disabled={!puede} onClick={() => onAdd(v, cant)}><Cart s={17} /> Agregar</button>
                <button type="button" className="fx-linea-btn" disabled={v.stock <= 0 || v.precio <= 0} onClick={() => onComprar(v, cant)}>Comprar ahora</button>
              </>
            )}
          </div>
          <button type="button" className="fx-separar" disabled={v.stock <= 0 || v.precio <= 0} onClick={() => onSeparar(v)}>
            <Bookmark s={15} /> Separar esta pieza ({DIAS_MIN}–{DIAS_MAX} días)
          </button>

          {varias && (
            <div className="fx-otras">
              <button type="button" onClick={() => onOtra(-1)}><Chev dir="l" /> Anterior</button>
              <button type="button" onClick={() => onOtra(1)}>Siguiente <Chev dir="r" /></button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ═════════════ Campo de formulario con etiqueta y error ═════════════ */
function Campo({ id, label, opcional, error, children }: { id: string; label: string; opcional?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="mc-c">
      <label htmlFor={id}>{label}{opcional && <em> (opcional)</em>}</label>
      {children}
      {error && <small className="mc-err" role="alert">{error}</small>}
    </div>
  );
}

/* ═════════════ Separar (apartado): nota + 20–30 días → llega a Dashboard › Apartados ═════════════ */
function Separar({ p, idxIni, tienda, slug, wa, onCerrar }: {
  p: PrendaP; idxIni: number; tienda: string; slug: string; wa: string; onCerrar: () => void;
}) {
  const [idx, setIdx] = useState(idxIni);
  const [dias, setDias] = useState(DIAS_MIN);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [nota, setNota] = useState('');
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState<{ id: string; vence: string; link: string } | null>(null);

  const v = p.variantes[idx] ?? p.variantes[0];

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCerrar]);

  const errores = {
    nombre: nombre.trim().length < 5 || nombre.trim().split(/\s+/).length < 2 ? 'Escribe tu nombre y apellido' : '',
    telefono: /^3\d{9}$/.test(soloCelular(telefono)) ? '' : 'Celular de 10 dígitos. Ej: 3001234567',
    correo: correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim()) ? 'El correo no es válido' : '',
  };
  const valido = !errores.nombre && !errores.telefono && !errores.correo;
  const tocar = (k: string) => setTocados((t) => (t[k] ? t : { ...t, [k]: true }));
  const err = (k: keyof typeof errores) => (tocados[k] ? errores[k] : '');

  const enviar = async () => {
    setTocados({ nombre: true, telefono: true, correo: true });
    if (!valido || enviando || v.stock <= 0) return;
    setEnviando(true);
    setError('');
    try {
      const r = await fetch('/api/apartados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tienda: slug,
          nombre: nombre.trim(),
          telefono: soloCelular(telefono),
          correo: correo.trim(),
          piezaId: p.id,
          foto: srcFoto(v.fotos[0]),
          pieza: p.nombre,
          tamano: v.tamano,
          total: v.precio,
          dias,
          nota: nota.trim(),
        }),
      });
      const d = (await r.json().catch(() => ({}))) as { id?: string; vence?: string; error?: string };
      if (!r.ok) throw new Error(d.error || 'No se pudo guardar el apartado');
      const id = String(d.id ?? '');
      const msg = [
        `Hola, *${tienda}* 👋`,
        `Quiero separar *${p.nombre}${v.tamano ? ` (${v.tamano})` : ''}* por ${cop(v.precio)} durante ${dias} días (ref. ${id.toUpperCase()}).`,
        `Quedaría separada hasta el ${fechaApartado(dias)}.`,
        nota.trim() ? `Nota: ${nota.trim()}` : '',
        `Mi nombre: ${nombre.trim()}`,
        '¿Me confirmas el abono para dejarla apartada? ¡Gracias!',
      ].filter(Boolean).join('\n');
      const sep = wa.includes('?') ? '&' : '?';
      setListo({ id, vence: fechaApartado(dias), link: wa !== '#' ? `${wa}${sep}text=${encodeURIComponent(msg)}` : '#' });
      track('separar', datosPieza(p));   // ⟵ ANALÍTICA
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el apartado');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <div className="mc-back" onClick={onCerrar} />
      <div className="mc-sp" role="dialog" aria-modal="true" aria-label={`Separar ${p.nombre}`}>
        <div className="mc-sp-asa" aria-hidden />
        <button type="button" className="mc-x mc-sp-x" aria-label="Cerrar" onClick={onCerrar}><Close /></button>

        {listo ? (
          <div className="mc-sp-body">
            <div className="mc-ok">
              <span><Check s={22} /></span>
              <p>
                ¡Listo! Separamos <b>{p.nombre}</b> hasta el <b>{listo.vence}</b>.
                Tu referencia es <b>{listo.id}</b>. Te contactaremos para confirmar el abono.
              </p>
            </div>
            {listo.link !== '#' && (
              <a className="mc-pedir" href={listo.link} target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
            )}
            <button type="button" className="mc-sig mc-sig-sec" onClick={onCerrar}>Cerrar</button>
          </div>
        ) : (
          <div className="mc-sp-body">
            <header className="mc-sp-cab">
              {srcFoto(v.fotos[0])
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={srcFoto(v.fotos[0])} alt="" />
                : <span className="mc-ph" />}
              <div>
                <small>Separar pieza</small>
                <h4>{p.nombre}</h4>
                <b>{cop(v.precio)}</b>
              </div>
            </header>

            {p.variantes.length > 1 && (
              <div className="mc-c">
                <label>Tamaño</label>
                <div className="sp-tams" role="group" aria-label="Tamaño">
                  {p.variantes.map((x, i) => (
                    <button key={i} type="button" disabled={x.stock <= 0} data-on={i === idx} onClick={() => setIdx(i)}>
                      {x.tamano || `Opción ${i + 1}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mc-c">
              <label htmlFor="sp-dias">Tiempo de separado: <b>{dias} días</b></label>
              <input id="sp-dias" className="sp-rango" type="range" min={DIAS_MIN} max={DIAS_MAX} step={1} value={dias}
                onChange={(e) => setDias(Number(e.target.value))} />
              <div className="sp-esc"><span>{DIAS_MIN} días</span><span>{DIAS_MAX} días</span></div>
              <p className="sp-vence">Tu pieza quedaría separada hasta el <b>{fechaApartado(dias)}</b>.</p>
            </div>

            <Campo id="sp-nombre" label="Nombre y apellido" error={err('nombre')}>
              <input id="sp-nombre" value={nombre} autoComplete="off" placeholder="Ej: María Gómez"
                aria-invalid={!!err('nombre')} onBlur={() => tocar('nombre')} onChange={(e) => setNombre(e.target.value)} />
            </Campo>
            <Campo id="sp-tel" label="Celular / WhatsApp" error={err('telefono')}>
              <input id="sp-tel" value={telefono} inputMode="tel" autoComplete="off" placeholder="3001234567"
                aria-invalid={!!err('telefono')} onBlur={() => tocar('telefono')} onChange={(e) => setTelefono(e.target.value)} />
            </Campo>
            <Campo id="sp-correo" label="Correo" opcional error={err('correo')}>
              <input id="sp-correo" type="email" value={correo} autoComplete="off" placeholder="tucorreo@email.com"
                aria-invalid={!!err('correo')} onBlur={() => tocar('correo')} onChange={(e) => setCorreo(e.target.value)} />
            </Campo>
            <Campo id="sp-nota" label="Nota para la joyería" opcional>
              <textarea id="sp-nota" rows={2} maxLength={300} value={nota} placeholder="Ej: es un regalo, necesito grabado, ajustar talla…"
                onChange={(e) => setNota(e.target.value)} />
            </Campo>

            {error && <p className="mc-err-box" role="alert">{error}</p>}
            <button type="button" className="mc-pedir" disabled={enviando || v.stock <= 0} onClick={enviar}>
              <Bookmark s={17} /> {enviando ? 'Enviando…' : 'Separar pieza'}
            </button>
            <p className="mc-nota">Te contactamos para confirmar el abono y la fecha límite de pago.</p>
          </div>
        )}
      </div>
    </>
  );
}

/* ═════════════ Catálogo + carrito ═════════════ */
export default function CatalogoPublico({ prendas, wa, logo, tienda = "Karen Sprockel's", slug, zonas = [], domicilio = 0 }: {
  prendas: PrendaP[]; wa: string; logo?: string; tienda?: string;
  slug?: string;        // slug de la tienda para guardar el apartado; si no llega se usa "tienda"
  zonas?: string[];     // fila "cobertura" de Configuración
  domicilio?: number;   // fila "domicilio" de Configuración
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [likes, setLikes] = useState<string[]>([]);
  const [conteos, setConteos] = useState<Record<string, number>>({});
  const [abierto, setAbierto] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  const [separando, setSeparando] = useState<{ p: PrendaP; idx: number } | null>(null);
  const [vista, setVista] = useState<Vista>('catalogo');
  const [cat, setCat] = useState('todas'); // clave de categoría ('todas' = sin filtro)
  const [verTodas, setVerTodas] = useState(false);
  const [aviso, setAviso] = useState('');
  const [cupon, setCupon] = useState<Cupon | null>(null);
  const [paso, setPaso] = useState(0);
  const [envio, setEnvio] = useState<Envio>(ENVIO_VACIO);
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [enviando, setEnviando] = useState(false);
  const [errEnvio, setErrEnvio] = useState('');
  const [listo, setListo] = useState<{ codigo: string; total: number; link: string } | null>(null);
  const enVuelo = useRef<Set<string>>(new Set());
  /** Deja que la pantalla responda al toque y abre la ficha justo después */
  const abrirFicha = useCallback((id: string) => { requestAnimationFrame(() => window.setTimeout(() => setFicha(id), 0)); }, []);

  useEffect(() => {
    setItems(leer<Item[]>(LS_CARRITO, []));
    setLikes(leer<string[]>(LS_LIKES, []));
    setCupon(leer<Cupon | null>(LS_CUPON, null));
    // Los datos de envío ya no se recuerdan: se borra lo que haya quedado guardado de antes
    try { localStorage.removeItem(LS_ENVIO); } catch { /* modo privado */ }
    const abrir = () => { setPaso(0); setListo(null); setErrEnvio(''); setAbierto(true); };
    const releer = () => { setItems(leer<Item[]>(LS_CARRITO, [])); setCupon(leer<Cupon | null>(LS_CUPON, null)); };
    const irVista = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === 'catalogo' || d === 'malla') setVista(d);
      else if (d === 'taller') document.getElementById('reparacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener(EV_ABRIR, abrir);
    window.addEventListener(EV_CARRITO, releer);
    window.addEventListener(EV_VISTA, irVista);
    return () => {
      window.removeEventListener(EV_ABRIR, abrir);
      window.removeEventListener(EV_CARRITO, releer);
      window.removeEventListener(EV_VISTA, irVista);
    };
  }, []);

  // totales de "me encanta" por pieza
  useEffect(() => {
    fetch('/api/likes', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.likes) setConteos(d.likes as Record<string, number>); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.body.style.overflow = abierto || ficha || separando ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [abierto, ficha, separando]);

  const persistir = useCallback((next: Item[]) => {
    setItems(next);
    guardar(LS_CARRITO, next);
    window.dispatchEvent(new Event(EV_CARRITO));
  }, []);

  const avisar = (t: string) => { setAviso(t); window.setTimeout(() => setAviso(''), 1800); };

  const enCarrito = (p: PrendaP, v: VarianteP) => items.find((i) => i.key === `${p.id}|${v.tamano}`)?.qty ?? 0;

  const agregar = (p: PrendaP, v: VarianteP, cantidad = 1) => {
    if (v.stock <= 0 || v.precio <= 0) return;
    const key = `${p.id}|${v.tamano}`;
    const ex = items.find((i) => i.key === key);
    if (ex) {
      if (ex.qty >= v.stock) return avisar('Ya tienes todo el stock disponible');
      persistir(items.map((i) => (i.key === key ? { ...i, qty: Math.min(v.stock, i.qty + cantidad) } : i)));
    } else {
      persistir([...items, {
        key, id: p.id, nombre: p.nombre, tamano: v.tamano, precio: v.precio,
        qty: Math.min(v.stock, cantidad), max: v.stock, foto: srcFoto(v.fotos[0]),
      }]);
    }
    track('carrito', datosPieza(p));   // ⟵ ANALÍTICA
    avisar('Agregado al carrito');
  };

  /** "Comprar ahora": agrega (si aún cabe) y abre el carrito */
  const comprar = (p: PrendaP, v: VarianteP, cantidad: number) => {
    if (enCarrito(p, v) < v.stock) agregar(p, v, cantidad);
    setFicha(null);
    window.dispatchEvent(new Event(EV_ABRIR));
  };

  /** Comparte el enlace directo de una pieza (…?pieza=ID) */
  const compartir = async (p: PrendaP) => {
    const url = `${window.location.origin}${window.location.pathname}?pieza=${encodeURIComponent(p.id)}`;
    try {
      if (navigator.share) await navigator.share({ title: `${p.nombre} · ${tienda}`, url });
      else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) avisar('No se pudo compartir');
    }
  };

  /* Si llegan con un enlace compartido, se abre esa pieza */
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('pieza');
    if (id && prendas.some((p) => p.id === id)) setFicha(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ⟵ ANALÍTICA: cada vez que se abre la ficha de una joya (desde la rueda, la lista, un enlace o "siguiente") */
  useEffect(() => {
    if (!ficha) return;
    const p = prendas.find((x) => x.id === ficha);
    if (p) track('ver_prenda', datosPieza(p));
  }, [ficha]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Abre el formulario de apartado para una pieza (y la variante elegida) */
  const abrirSeparar = (p: PrendaP, v: VarianteP) => {
    setFicha(null);
    setSeparando({ p, idx: Math.max(0, p.variantes.indexOf(v)) });
  };

  /** Manilla armada en el visor 3D (pieza hecha a pedido: hasta 5 iguales por pedido) */
  const agregarMalla = (d: DatosMalla) => {
    const ex = items.find((i) => i.key === d.key);
    if (ex) {
      if (ex.qty >= ex.max) return avisar('Máximo 5 manillas iguales por pedido');
      persistir(items.map((i) => (i.key === d.key ? { ...i, qty: i.qty + 1, precio: d.precio } : i)));
    } else {
      persistir([...items, {
        key: d.key, id: ID_MALLA, nombre: d.nombre, tamano: d.tamano, precio: d.precio,
        qty: 1, max: 5, foto: d.foto,
      }]);
    }
    track('carrito', { id: ID_MALLA, nombre: d.nombre, cat: 'Manilla a medida' });   // ⟵ ANALÍTICA
    avisar('Manilla agregada al carrito');
  };

  const cambiar = (key: string, d: number) =>
    persistir(items
      .map((i) => (i.key === key ? { ...i, qty: Math.min(i.max, i.qty + d) } : i))
      .filter((i) => i.qty > 0));

  const quitar = (key: string) => persistir(items.filter((i) => i.key !== key));

  const alternarLike = async (p: PrendaP) => {
    if (enVuelo.current.has(p.id)) return;
    enVuelo.current.add(p.id);

    const on = !likes.includes(p.id);
    const aplicar = (marcado: boolean) =>
      setLikes((prev) => {
        const next = marcado ? Array.from(new Set([...prev, p.id])) : prev.filter((x) => x !== p.id);
        guardar(LS_LIKES, next);
        return next;
      });

    aplicar(on);
    setConteos((c) => ({ ...c, [p.id]: Math.max(0, (c[p.id] ?? 0) + (on ? 1 : -1)) }));
    try {
      const r = await fetch('/api/likes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, accion: on ? 'like' : 'unlike' }),
      });
      if (!r.ok) throw new Error(String(r.status));
      track(on ? 'like' : 'unlike', datosPieza(p));   // ⟵ ANALÍTICA: solo si el servidor lo guardó
      const d = (await r.json().catch(() => null)) as { total?: number } | null;
      if (typeof d?.total === 'number') setConteos((c) => ({ ...c, [p.id]: d.total as number }));
    } catch (e) {
      aplicar(!on);
      setConteos((c) => ({ ...c, [p.id]: Math.max(0, (c[p.id] ?? 0) + (on ? -1 : 1)) }));
      avisar(e instanceof Error && e.message === '429' ? 'Demasiados intentos, espera un momento' : 'No se pudo guardar tu me encanta');
    } finally {
      enVuelo.current.delete(p.id);
    }
  };

  /* Categorías detectadas dinámicamente desde las piezas (clave normalizada + etiqueta visible) */
  const categorias = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of prendas) {
      const clave = claveCat(p.categoria);
      if (!m.has(clave)) m.set(clave, etiquetaCat(p.categoria));
    }
    const lista = Array.from(m.entries())
      .map(([clave, etiqueta]) => ({ clave, etiqueta }))
      .sort((a, b) => rangoCat(a.clave) - rangoCat(b.clave));
    return [{ clave: 'todas', etiqueta: 'Todas' }, ...lista];
  }, [prendas]);

  // si la categoría seleccionada ya no existe, volver a "Todas"
  useEffect(() => {
    if (cat !== 'todas' && !categorias.some((c) => c.clave === cat)) setCat('todas');
  }, [categorias, cat]);

  const visibles = cat === 'todas' ? prendas : prendas.filter((p) => claveCat(p.categoria) === cat);

  /* Los enlaces "#cat-anillos" (colecciones y pie de página) eligen la categoría en la rueda */
  useEffect(() => {
    const elegir = (hash: string) => {
      if (!hash.startsWith('#cat-')) return;
      const clave = decodeURIComponent(hash.slice(5));
      setCat(clave);
      setVista('catalogo');
      setVerTodas(false);
      const p = prendas.find((x) => claveCat(x.categoria) === clave);   // ⟵ ANALÍTICA
      if (p) track('categoria', { nombre: etiquetaCat(p.categoria) });
    };
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#cat-"]');
      if (a) elegir(a.getAttribute('href') ?? '');
    };
    const cambio = () => elegir(window.location.hash);
    cambio();
    document.addEventListener('click', clic);
    window.addEventListener('hashchange', cambio);
    return () => { document.removeEventListener('click', clic); window.removeEventListener('hashchange', cambio); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const etiquetaActual = cat === 'todas' ? 'Colección' : categorias.find((c) => c.clave === cat)?.etiqueta ?? 'Colección';

  const subtotal = items.reduce((a, i) => a + i.precio * i.qty, 0);
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const cuponOk = cupon && hoy <= cupon.hasta ? cupon : null;
  const descuento = cuponOk && subtotal > 0
    ? Math.min(subtotal, cuponOk.tipo === 'porcentaje' ? Math.round((subtotal * cuponOk.valor) / 100) : cuponOk.valor)
    : 0;
  // El domicilio solo se cobra (y se muestra su valor) cuando el cliente ya eligió su zona
  const zonaOk = zonas.length ? zonas.some((z) => mismaZona(z, envio.zona)) : envio.zona.trim().length >= 2;
  const costoDom = envio.entrega === 'domicilio' && zonaOk ? domicilio : 0;
  const total = subtotal - descuento + costoDom;   // prendas − cupón + domicilio
  const quitarCupon = () => {
    try { localStorage.removeItem(LS_CUPON); } catch { /* */ }
    setCupon(null);
    window.dispatchEvent(new Event(EV_CARRITO));
  };
  const pFicha = ficha ? prendas.find((p) => p.id === ficha) : undefined;
  /** Pieza anterior / siguiente dentro de la categoría elegida */
  const otraPieza = (d: 1 | -1) => {
    const lista = visibles.some((p) => p.id === ficha) ? visibles : prendas;
    const i = lista.findIndex((p) => p.id === ficha);
    setFicha(lista[mod(i + d, lista.length)].id);
  };

  /* ---- Datos de envío ---- */
  const errores = useMemo(() => validarEnvio(envio, zonas), [envio, zonas]);
  const faltan = Object.keys(errores).length;
  const valido = faltan === 0;
  const pasoEf = items.length === 0 ? 0 : paso === 2 && !valido ? 1 : paso;
  const poner = <K extends keyof Envio>(k: K, v: Envio[K]) =>
    setEnvio((prev) => ({ ...prev, [k]: v }));
  const tocar = (k: string) => setTocados((t) => (t[k] ? t : { ...t, [k]: true }));
  const err = (k: keyof Envio) => (tocados[k] ? errores[k] : undefined);

  const cerrarCarrito = () => setAbierto(false);

  const pedido = (codigo: string, tot: number) => {
    const lineas = items.map((i) =>
      `• ${i.nombre}${i.tamano ? ` (${i.tamano})` : ''} x${i.qty} — ${cop(i.precio * i.qty)}`);
    const extra = cuponOk && descuento > 0
      ? `\n\nCupón: ${cuponOk.codigo} (−${cop(descuento)})\nSubtotal: ${cop(subtotal)}`
      : '';
    const e = envio;
    const datos = [
      '\n\nDatos de entrega',
      `Nombre: ${e.nombre.trim()}`,
      `Teléfono: ${soloCelular(e.telefono)}`,
      e.correo.trim() ? `Correo: ${e.correo.trim()}` : '',
      e.entrega === 'domicilio'
        ? `Entrega: Domicilio\nZona: ${e.zona.trim()}\nBarrio: ${e.barrio.trim()}\nDirección: ${e.direccion.trim()}${e.complemento.trim() ? `, ${e.complemento.trim()}` : ''}\nDomicilio: ${cop(costoDom)}`
        : 'Entrega: Recoger en tienda',
      e.indicaciones.trim() ? `Indicaciones: ${e.indicaciones.trim()}` : '',
    ].filter(Boolean).join('\n');
    const msg = `Hola, *${tienda}* 👋\nHice el pedido *${codigo}*:\n\n${lineas.join('\n')}${extra}\n\n*Total: ${cop(tot)}*${datos}\n\n¿Me confirmas disponibilidad, envío y forma de pago? ¡Gracias!`;
    const sep = wa.includes('?') ? '&' : '?';
    return `${wa}${sep}text=${encodeURIComponent(msg)}`;
  };
  const waOk = wa !== '#';

  /* El pedido se guarda en la hoja "Pedidos" y después se ofrece WhatsApp.
     El enlace de WhatsApp es un <a> que la persona toca: así Safari/iPhone no lo bloquea como ventana emergente. */
  const pedir = async () => {
    if (!valido || items.length === 0 || enviando) return;
    setEnviando(true);
    setErrEnvio('');
    try {
      const r = await fetch('/api/pedido-web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...envio,
          telefono: soloCelular(envio.telefono),
          cupon: cuponOk?.codigo ?? '',
          items: items.map((i) => ({ id: i.id, nombre: i.nombre, tamano: i.tamano, qty: i.qty, precio: i.precio })),
        }),
      });
      const d = (await r.json().catch(() => ({}))) as { codigo?: string; total?: number; error?: string };
      if (!r.ok) throw new Error(d.error || 'No se pudo enviar el pedido');
      const codigo = String(d.codigo ?? '');
      const tot = Number(d.total) || total;
      setListo({ codigo, total: tot, link: waOk ? pedido(codigo, tot) : '#' });
      track('pedido', { total: tot, codigo });   // ⟵ ANALÍTICA
      persistir([]);
      quitarCupon();
      // el carrito queda limpio, también los datos de envío (no se precargan en el siguiente pedido)
      setEnvio(ENVIO_VACIO);
      setTocados({});
      try { localStorage.removeItem(LS_ENVIO); } catch { /* modo privado */ }
      setPaso(0);
    } catch (e) {
      setErrEnvio(e instanceof Error ? e.message : 'No se pudo enviar el pedido');
    } finally {
      setEnviando(false);
    }
  };

  const totales = (
    <>
      {descuento > 0 && (
        <>
          <div className="mc-sub"><span>Subtotal</span><span>{cop(subtotal)}</span></div>
          <div className="mc-sub desc"><span>Cupón {cuponOk?.codigo}</span><span>−{cop(descuento)}</span></div>
        </>
      )}
      {descuento <= 0 && <div className="mc-sub"><span>Prendas</span><span>{cop(subtotal)}</span></div>}
      {/* domicilio según la zona elegida */}
      <div className="mc-sub">
        <span>{envio.entrega === 'recoger' ? 'Recoger en tienda' : `Domicilio${zonaOk ? ` · ${envio.zona}` : ''}`}</span>
        <span>{envio.entrega === 'recoger' ? '$0' : !zonaOk ? 'Según tu zona' : domicilio > 0 ? cop(domicilio) : 'Por confirmar'}</span>
      </div>
      <div className="mc-tot"><span>Total</span><b>{cop(total)}</b></div>
    </>
  );

  const titulos = ['Tu carrito', 'Datos de envío', 'Confirma tu pedido'];
  /* Solo dos pestañas; "Taller de reparación" vive en la sección del taller (abajo) */
  const TABS: { id: Vista; t: string }[] = [
    { id: 'catalogo', t: 'Catálogo' },
    { id: 'malla', t: 'Arma tu manilla' },
  ];

  return (
    <>
      <AnalyticsTracker />{/* ⟵ ANALÍTICA: mide visitas, secciones, clics y velocidad de toda la tienda */}
      <style>{`
        .rd-malla-carga { text-align: center; padding: 48px 16px; color: #f0d680; letter-spacing: .08em; font-size: 14px; }
        /* ── Pestañas ── */
        .mc-tabs { display: flex; gap: 6px; width: fit-content; max-width: 100%; margin: 0 auto 22px; padding: 5px; border-radius: 999px; background: rgba(255,255,255,.05); border: 1px solid rgba(224,183,63,.28); }
        .mc-tabs button { border: 0; border-radius: 999px; padding: 10px 22px; font: inherit; font-size: 13px; font-weight: 600; letter-spacing: .06em; white-space: nowrap; cursor: pointer; background: transparent; color: #aebdb3; }
        .mc-tabs button[aria-selected="true"] { background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405; }
        .rd-ancla { display: block; height: 0; scroll-margin-top: 90px; }
        .rd-malla { padding: 18px 14px; border-radius: 20px; background: #eceeec; color: var(--tx); }

        /* ══ CATÁLOGO EN ANILLO 3D (fondo terciopelo) ══ */
        .rd { position: relative; width: 100%; max-width: 1180px; margin: 0 auto; color: #ece7d4; }
        .rd-escena { position: relative; width: 100%; overflow: hidden; display: flex; flex-direction: column; gap: 6px; padding: 30px 20px 26px; border-radius: 24px; border: 1px solid rgba(224,183,63,.28); box-shadow: 0 30px 70px rgba(0,0,0,.45);
          background:
            linear-gradient(180deg, rgba(3,10,6,.58) 0%, rgba(3,10,6,.18) 42%, rgba(3,10,6,.72) 100%),
            url('${FONDO_CATALOGO}') center / cover no-repeat,
            #08110d; }
        /* Toques inmediatos en celular (sin la espera de doble toque) */
        button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }

        /* Encabezado: logo, título y categorías */
        .rd-disco { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; text-align: center; }
        .rd-logo { width: 58px; aspect-ratio: 1; border-radius: 50%; object-fit: cover; border: 1.5px solid #e0b73f; flex: 0 0 auto; }
        .rd-raya { width: 120px; max-width: 40%; height: 1px; flex: 0 0 auto; margin: 12px 0; background: linear-gradient(90deg, transparent, #e0b73f, transparent); }
        .rd-disco h3 { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 300; font-size: clamp(24px, 3.4vw, 38px); letter-spacing: .16em; margin-right: -.16em; text-transform: uppercase; color: #fbf6e6; line-height: 1.1; }
        .rd-disco > small { margin-top: 6px; font-family: var(--serif), Georgia, serif; font-variant: small-caps; font-size: clamp(14px, 1.6vw, 18px); letter-spacing: .08em; color: #e9c552; }
        .rd-cats { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
        .rd-cats button { display: inline-flex; align-items: baseline; gap: 6px; padding: 8px 16px; border-radius: 999px; cursor: pointer; font-family: var(--serif), Georgia, serif; font-size: 15px; line-height: 1.2; color: #d8e0da;
          background: rgba(255,255,255,.07); border: 1px solid rgba(224,183,63,.32); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); transition: color .2s, background .2s, border-color .2s; }
        .rd-cats button sup { font: 600 9.5px/1 system-ui, sans-serif; color: #9fb1a5; }
        .rd-cats button:hover { color: #fbf6e6; border-color: rgba(240,214,128,.7); }
        .rd-cats button[aria-pressed="true"] { color: #1a1405; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); border-color: transparent; }
        .rd-cats button[aria-pressed="true"] sup { color: #4b3b0b; }
        .rd-contacto { margin-top: 12px; font-size: 10.5px; letter-spacing: .18em; text-transform: uppercase; color: #aebdb3 !important; }
        .rd-contacto:hover { color: #f0d680 !important; }

        /* Escenario 3D */
        .rd-stage { position: relative; z-index: 1; width: 100%; overflow: visible; touch-action: pan-y; cursor: grab; -webkit-user-select: none; user-select: none; outline: none; }
        .rd-stage:active { cursor: grabbing; }
        .rd-stage:focus-visible { outline: 2px solid #e0b73f; outline-offset: 2px; border-radius: 18px; }
        .rd-aro3d { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform-style: preserve-3d; }
        .rd-base { position: absolute; left: 50%; bottom: 4px; width: min(74%, 620px); height: 40px; transform: translateX(-50%); border-radius: 50%; pointer-events: none;
          background: radial-gradient(ellipse at center, rgba(240,214,128,.38), rgba(240,214,128,.08) 55%, transparent 72%); border-bottom: 2px solid rgba(240,214,128,.45); box-shadow: 0 10px 40px rgba(224,183,63,.25); }

        /* Tarjetas de vidrio */
        .rd-carta { position: absolute; left: 0; top: 0; overflow: hidden; border-radius: 22px; cursor: pointer; will-change: transform, opacity; -webkit-backface-visibility: hidden; backface-visibility: hidden;
          background: linear-gradient(160deg, rgba(255,255,255,.2), rgba(255,255,255,.05)); border: 1px solid rgba(255,255,255,.3);
          box-shadow: 0 24px 50px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.35); transition: border-color .35s, box-shadow .35s; }
        .rd-carta[data-f="1"] { border-color: rgba(240,214,128,.85); box-shadow: 0 28px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(240,214,128,.45), 0 0 44px rgba(224,183,63,.28), inset 0 1px 0 rgba(255,255,255,.4); }
        .rd-carta img { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; -webkit-user-drag: none; }
        .rd-carta .rd-gema { width: 55%; height: 100%; margin: 0 auto; display: block; color: rgba(240,214,128,.35); }
        .rd-carta::after { content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
          background: linear-gradient(118deg, rgba(255,255,255,.22) 0%, transparent 38%); }
        .rd-carta-txt { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; display: grid; gap: 3px; padding: 44px 14px 14px; text-align: left;
          background: linear-gradient(180deg, transparent, rgba(3,9,6,.55) 45%, rgba(3,9,6,.88)); }
        .rd-carta-txt small { font-size: 9.5px; letter-spacing: .2em; text-transform: uppercase; color: #e9c552; }
        .rd-carta-txt b { font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 16px; line-height: 1.2; color: #fbf6e6; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .rd-carta-txt span { font: 700 13.5px/1.2 system-ui, sans-serif; color: #f0d680; font-variant-numeric: lining-nums tabular-nums; }
        /* 1 o 2 piezas: sin anillo, en fila */
        .rd-fila { display: flex; align-items: center; justify-content: center; gap: 18px; }
        .rd-carta.est { position: relative; flex: 0 0 auto; opacity: .75; transform: scale(.94); }
        .rd-carta.est[data-f="1"] { opacity: 1; transform: scale(1.04); }

        /* Panel de vidrio con los datos de la pieza al frente */
        .rd-info { position: relative; z-index: 3; width: min(600px, 100%); margin: 6px auto 0; display: grid; gap: 12px; padding: 16px 18px; border-radius: 24px; text-align: center;
          background: rgba(10,22,16,.5); border: 1px solid rgba(255,255,255,.16); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); box-shadow: 0 18px 40px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.12); }
        .rd-info-fila { display: grid; grid-template-columns: 42px minmax(0, 1fr) 42px; align-items: center; gap: 10px; }
        .rd-flecha { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: #f0d680; background: rgba(255,255,255,.06); border: 1px solid rgba(224,183,63,.4); }
        .rd-flecha:hover:not(:disabled) { background: rgba(224,183,63,.2); }
        .rd-flecha:disabled { opacity: .3; cursor: not-allowed; }
        .rd-info-txt { display: grid; gap: 6px; justify-items: center; animation: rd-entra .45s ease both; }
        @keyframes rd-entra { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .rd-info-txt > small { font-size: 10.5px; letter-spacing: .24em; text-transform: uppercase; color: #e0b73f; }
        .rd-info h4 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: clamp(19px, 2.4vw, 27px); line-height: 1.15; color: #fbf6e6; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .rd-info-txt > b { font: 700 clamp(18px, 2vw, 24px)/1.2 system-ui, sans-serif; color: #f0d680; font-variant-numeric: lining-nums tabular-nums; }
        .rd-info-txt > span { font-size: 13px; color: #b4c4ba; }
        .rd-info-txt > em { font-style: normal; font-size: 12px; color: #ff8a80; }
        .rd-botones { display: flex; gap: 8px; max-width: 420px; width: 100%; margin: 0 auto; }
        .rd-ver { flex: 1; min-height: 46px; border: 0; border-radius: 12px; cursor: pointer; font: 700 11.5px/1 system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #1a1405; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); }
        .rd-ver:hover { filter: brightness(1.08); }
        .rd-icono { position: relative; flex: 0 0 46px; height: 46px; display: grid; place-items: center; border-radius: 12px; cursor: pointer; color: #f0d680; background: rgba(255,255,255,.06); border: 1px solid rgba(224,183,63,.45); }
        .rd-icono.on { color: #ff5d8f; } .rd-icono:disabled { opacity: .35; cursor: not-allowed; }
        .rd-icono i, .fx-redondos i { position: absolute; top: -6px; right: -5px; min-width: 17px; padding: 2px 4px; border-radius: 9px; font: 700 9.5px/1.3 system-ui, sans-serif; background: #e0b73f; color: #1a1405; }
        .rd-pista { position: relative; z-index: 3; margin: 6px 0 0; text-align: center; font-size: 11.5px; color: #9fb1a5; }

        /* "Ver todas": cuadrícula */
        .rd-todas { display: flex; justify-content: center; margin-top: 20px; }
        .rd-todas button { min-height: 42px; padding: 0 24px; border-radius: 999px; cursor: pointer; font: 600 12px/1 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #f0d680; background: transparent; border: 1px solid rgba(224,183,63,.55); }
        .rd-todas button:hover { background: #e0b73f; color: #1a1405; }
        .rd-grid { list-style: none; margin: 20px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
        .rd-grid button { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 0 0 12px; overflow: hidden; cursor: pointer; text-align: center; border-radius: 16px; border: 1px solid rgba(224,183,63,.25); background: #0c1812; color: #f4efdc; transition: transform .3s, border-color .3s; }
        .rd-grid button:hover { transform: translateY(-4px); border-color: #e0b73f; }
        .rd-grid img, .rd-grid i { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; background: #12241b; }
        .rd-grid span { padding: 0 10px; font-family: var(--serif), Georgia, serif; font-size: 14.5px; line-height: 1.25; }
        .rd-grid b { margin-top: auto; font: 700 15px/1.2 system-ui, sans-serif; color: #f0d680; }

        /* Anillo en celular: mismas partes, más compactas */
        @media (max-width: 760px) {
          .rd-escena { padding: 22px 8px 18px; border-radius: 20px; }
          .rd-disco h3 { letter-spacing: .12em; margin-right: -.12em; }
          .rd-cats button { padding: 7px 13px; font-size: 13.5px; }
          .rd-contacto { display: none; }
          .rd-carta { border-radius: 16px; }
          .rd-carta-txt { padding: 34px 10px 10px; }
          .rd-carta-txt b { font-size: 13.5px; }
          .rd-carta-txt span { font-size: 12px; }
          .rd-info { padding: 14px 10px; border-radius: 20px; }
          .rd-info-fila { grid-template-columns: 38px minmax(0, 1fr) 38px; gap: 6px; }
          .rd-flecha { width: 38px; height: 38px; }
          .rd-fila { gap: 10px; }
        }

        /* ══ FICHA DETALLADA ══ */
        .fx-back { position: fixed; inset: 0; z-index: 999; background: rgba(0,0,0,.82); }
        .fx { position: fixed; z-index: 1000; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(1080px, calc(100% - 28px)); height: min(700px, calc(100vh - 28px)); height: min(700px, calc(100dvh - 28px));
          display: grid; grid-template-columns: 1.2fr 1fr; grid-template-rows: minmax(0, 1fr); gap: 14px; padding: 14px; overflow: hidden; border-radius: 24px; color: #ece7d4; background: #070d0a; border: 1px solid rgba(224,183,63,.35); box-shadow: 0 40px 100px rgba(0,0,0,.7); animation: fx-entra .3s ease both; }
        @keyframes fx-entra { from { opacity: 0; transform: translate(-50%, -47%); } to { opacity: 1; transform: translate(-50%, -50%); } }
        .fx-x { position: absolute; top: 24px; right: 24px; z-index: 8; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: #f0d680; background: rgba(0,0,0,.65); border: 1px solid rgba(224,183,63,.5); }
        .fx-x:hover { background: #e0b73f; color: #1a1405; }
        .fx-media { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
        .fx-escaparate { position: relative; flex: 1; min-height: 0; overflow: hidden; border-radius: 18px;
          background: linear-gradient(118deg, transparent 38%, rgba(240,214,128,.09) 52%, transparent 66%), radial-gradient(ellipse 70% 60% at 58% 42%, #1d4331, #0a1710 70%, #050b08); }
        .fx-sello { position: absolute; top: 12px; left: 12px; z-index: 3; padding: 7px 13px; border-radius: 8px; font: 700 11px/1 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; background: linear-gradient(135deg, #f0d680, #b08d3c); color: #1a1405; }
        .fx-sello.ago { background: #ff8a80; }
        .fx-minis { position: absolute; left: 12px; top: 52px; bottom: 60px; z-index: 3; display: flex; flex-direction: column; gap: 9px; overflow-y: auto; scrollbar-width: none; }
        .fx-minis button { flex: 0 0 auto; width: 62px; height: 62px; padding: 0; overflow: hidden; border-radius: 12px; cursor: pointer; background: #0c1812; border: 1px solid rgba(255,255,255,.14); opacity: .7; }
        .fx-minis button[data-on="true"] { opacity: 1; border: 2px solid #e0b73f; }
        .fx-minis img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .fx-vitrina { position: absolute; inset: 22px 22px 20px 22px; display: flex; flex-direction: column; align-items: center; }
        .con-minis .fx-vitrina { left: 90px; }
        .fx-foto { position: relative; z-index: 2; flex: 1; width: 100%; min-height: 0; display: grid; place-items: center; overflow: hidden; border-radius: 16px; cursor: zoom-in; touch-action: pan-y; perspective: 900px; }
        .fx-foto.zoom { cursor: zoom-out; }
        .fx-foto img { position: absolute; inset: 0; margin: auto auto 0; max-width: 100%; max-height: 100%; width: auto; height: auto; border-radius: 16px; box-shadow: 0 22px 40px rgba(0,0,0,.5); transition: transform .35s ease; animation: fx-foto .45s ease both; -webkit-user-drag: none; }
        .fx-foto.zoom img { transform: scale(2.1); }
        .fx-foto img.gira { animation: fx-gira .55s ease both; }
        @keyframes fx-foto { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fx-gira { from { opacity: .2; transform: rotateY(-55deg) scale(.94); } to { opacity: 1; transform: none; } }
        .fx-pedestal { flex: 0 0 auto; width: 68%; height: 30px; margin-top: 12px; border-radius: 50%; background: linear-gradient(180deg, #1b2a22, #060b08); border-bottom: 3px solid #f0d680; box-shadow: 0 8px 26px rgba(240,214,128,.55), inset 0 1px 0 rgba(255,255,255,.1); }
        .fx-girar { position: absolute; left: 12px; bottom: 12px; z-index: 4; display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px; border-radius: 999px; cursor: pointer; font: 600 11.5px/1 system-ui, sans-serif; color: #f4efdc; background: rgba(0,0,0,.65); border: 1px solid rgba(224,183,63,.4); }
        .fx-girar[aria-pressed="true"] { background: #e0b73f; color: #1a1405; }
        .fx-rasgos { flex: 0 0 auto; list-style: none; margin: 0; padding: 14px 0 2px; display: grid; grid-template-columns: repeat(4, 1fr); }
        .fx-rasgos li { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 0 4px; text-align: center; font-size: 11px; line-height: 1.3; color: #c3cdc6; }
        .fx-rasgos li + li { border-left: 1px solid rgba(255,255,255,.08); }
        .fx-rasgos svg { color: #e0b73f; stroke-width: 1.5; }

        .fx-panel { display: flex; flex-direction: column; gap: 13px; min-width: 0; min-height: 0; overflow-y: auto; padding: 24px 24px 20px; border-radius: 18px; background: linear-gradient(165deg, #121d17, #090f0c); border: 1px solid rgba(255,255,255,.07); scrollbar-width: thin; scrollbar-color: rgba(224,183,63,.35) transparent; }
        .fx-panel > * { flex-shrink: 0; }
        .fx-ceja { padding-right: 46px; font-size: 10.5px; letter-spacing: .2em; text-transform: uppercase; color: #e0b73f; }
        .fx-panel h3 { font-size: clamp(25px, 3vw, 34px); line-height: 1.15; color: #fbf6e6; padding-right: 30px; }
        .fx-desc { margin: 0; font-size: 13.5px; line-height: 1.6; color: #aebbb2; white-space: pre-line; }
        .fx-precio b { font: 700 31px/1.1 system-ui, sans-serif; color: #fbf6e6; font-variant-numeric: lining-nums tabular-nums; }
        .fx-stock { display: inline-flex; align-items: center; gap: 8px; margin-top: -6px; font-size: 12.5px; color: #c3cdc6; }
        .fx-stock i { width: 9px; height: 9px; border-radius: 50%; background: #4ade80; } .fx-stock.ult i { background: #e0b73f; } .fx-stock.ago i { background: #ff8a80; }
        .fx-datos { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
        .fx-datos div { min-width: 0; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.08); }
        .fx-datos small { display: block; margin-bottom: 4px; font-size: 9.5px; letter-spacing: .14em; text-transform: uppercase; color: #7f9086; }
        .fx-datos b { font-size: 14px; font-weight: 600; color: #f4efdc; overflow-wrap: anywhere; }
        .fx-bloque > span { display: block; margin-bottom: 8px; font-size: 12px; color: #c3cdc6; }
        .fx-tams { display: flex; flex-wrap: wrap; gap: 8px; }
        .fx-tams button { min-width: 62px; display: grid; gap: 2px; justify-items: center; padding: 8px 12px; border-radius: 11px; cursor: pointer; color: #d6ded8; background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.12); }
        .fx-tams b { font-size: 13.5px; } .fx-tams small { font-size: 10px; color: #8fa397; }
        .fx-tams button[data-on="true"] { border-color: #e0b73f; background: rgba(224,183,63,.12); color: #f0d680; box-shadow: 0 0 0 1px #e0b73f; }
        .fx-tams button[data-ago="true"] { opacity: .5; } .fx-tams button[data-ago="true"] b { text-decoration: line-through; }
        .fx-linea { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
        .fx-cant { display: inline-flex; align-items: center; border-radius: 11px; background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.12); }
        .fx-cant button { width: 40px; height: 40px; border: 0; background: none; cursor: pointer; font-size: 19px; color: #f0d680; } .fx-cant button:disabled { opacity: .3; cursor: not-allowed; }
        .fx-cant b { min-width: 34px; text-align: center; font-size: 14px; }
        .fx-redondos { display: flex; gap: 10px; }
        .fx-redondos button { position: relative; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: #f0d680; background: rgba(255,255,255,.04); border: 1px solid rgba(224,183,63,.4); }
        .fx-redondos button.on { color: #ff5d8f; }
        .fx-aviso { margin: 0; font-size: 12px; color: #e9c552; }
        .fx-acciones { display: flex; gap: 10px; margin-top: auto; padding-top: 4px; }
        .fx-oro, .fx-linea-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 0 10px; border-radius: 12px; cursor: pointer; font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .1em; text-transform: uppercase; }
        .fx-oro { border: 0; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405 !important; }
        .fx-linea-btn { background: #050907; color: #f4efdc; border: 1px solid rgba(224,183,63,.45); }
        .fx-oro:disabled, .fx-linea-btn:disabled { opacity: .4; cursor: not-allowed; }
        .fx-separar { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; border-radius: 12px; cursor: pointer; font: 600 12.5px/1 system-ui, sans-serif; color: #e0b73f; background: transparent; border: 1px dashed rgba(224,183,63,.5); }
        .fx-separar:disabled { opacity: .35; cursor: not-allowed; }
        .fx-otras { display: flex; justify-content: space-between; gap: 10px; }
        .fx-otras button { display: inline-flex; align-items: center; gap: 4px; padding: 6px 2px; border: 0; background: none; cursor: pointer; font: inherit; font-size: 12.5px; color: #9fb1a5; }
        .fx-otras button:hover { color: #f0d680; }

        /* Ficha en celular: pantalla completa, mismas partes en una columna */
        @media (max-width: 820px) {
          .fx { left: 0; top: 0; transform: none; width: 100%; height: 100vh; height: 100dvh; display: block; overflow-y: auto; overscroll-behavior: contain; padding: 10px 10px 0; border: 0; border-radius: 0; animation: fx-sube .3s ease both; }
          .fx-x { position: fixed; top: 20px; right: 20px; }
          .fx-escaparate { height: min(58vh, 125vw); height: min(58dvh, 125vw); min-height: 320px; flex: none; }
          .fx-minis { left: 8px; gap: 7px; } .fx-minis button { width: 48px; height: 48px; border-radius: 10px; }
          .fx-vitrina { inset: 52px 12px 14px 12px; } .con-minis .fx-vitrina { left: 66px; }
          .fx-pedestal { height: 22px; margin-top: 8px; } .con-minis .fx-pedestal { width: 46%; margin-left: 24%; }
          .fx-girar { left: 8px; bottom: 8px; height: 32px; padding: 0 10px; }
          .con-minis .fx-minis { bottom: 50px; }
          .fx-rasgos { padding: 14px 0; } .fx-rasgos li { font-size: 10.5px; }
          .fx-panel { overflow: visible; padding: 20px 16px 0; border-radius: 18px 18px 0 0; }
          .fx-ceja, .fx-panel h3 { padding-right: 0; }
          .fx-acciones { position: sticky; bottom: 0; z-index: 5; order: 20; margin: 0 -16px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); background: rgba(7,13,10,.96); border-top: 1px solid rgba(224,183,63,.3); }
          .fx-otras { order: 10; }
        }
        @keyframes fx-sube { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: none; } }


        /* Carrito de la cabecera (único botón del carrito) */
        .mc-hbtn { position: relative; border: 0; background: none; color: var(--v); cursor: pointer; padding: 6px; display: grid; place-items: center; }
        .mc-badge { position: absolute; top: -2px; right: -4px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--o); color: #fff; font-size: 11px; font-weight: 600; display: grid; place-items: center; }

        /* ── Carrito (3 pasos) ── */
        .mc-back { position: fixed; inset: 0; background: rgba(0,0,0,.55); z-index: 990; }
        .mc-dr { position: fixed; top: 0; right: 0; bottom: 0; width: min(440px, 100%); background: #fff; z-index: 991; display: flex; flex-direction: column; box-shadow: -10px 0 40px rgba(0,0,0,.18); color: var(--tx); }
        .mc-dh { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 16px 18px; border-bottom: 1px solid #e6e2d6; }
        .mc-dh-t { display: flex; align-items: center; gap: 6px; min-width: 0; }
        .mc-dh b { font-size: 18px; font-family: var(--serif), Georgia, serif; font-weight: 500; color: var(--v); }
        .mc-x { border: 0; background: none; cursor: pointer; color: #44514a; padding: 4px; display: grid; place-items: center; }

        .mc-pasos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 12px 18px 10px; border-bottom: 1px solid #efece0; }
        .mc-pasos span { display: flex; align-items: center; gap: 7px; padding-top: 8px; border-top: 3px solid #e6e2d6; font-size: 11.5px; font-weight: 600; letter-spacing: .04em; color: #8a948e; }
        .mc-pasos span i { width: 20px; height: 20px; flex: 0 0 auto; display: grid; place-items: center; border-radius: 50%; font-style: normal; font-size: 10.5px; border: 1px solid #cfc7ae; }
        .mc-pasos span.on { border-color: var(--o2); color: var(--v); }
        .mc-pasos span.on i { background: var(--v); border-color: var(--v); color: #f3e2a6; }
        .mc-pasos span.hecho { border-color: var(--o); color: var(--v); }
        .mc-pasos span.hecho i { background: var(--o2); border-color: var(--o2); color: #1a1405; }

        .mc-lista { flex: 1; overflow-y: auto; padding: 8px 18px; }
        .mc-vacio { text-align: center; color: #6b7a72; font-size: 14px; padding: 48px 12px; }
        .mc-it { display: grid; grid-template-columns: 56px 1fr; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f0ede3; }
        .mc-it img, .mc-it .mc-ph { width: 56px; height: 56px; border-radius: 8px; object-fit: cover; background: var(--vc); }
        .mc-it h5 { margin: 0; font-size: 14px; font-weight: 600; font-family: inherit; }
        .mc-it small { color: #6b7a72; font-size: 12px; line-height: 1.4; display: block; }
        .mc-it .mc-r { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }
        .mc-q { display: inline-flex; align-items: center; border: 1px solid var(--vm); border-radius: 8px; }
        .mc-q button { width: 28px; height: 28px; border: 0; background: none; font-size: 16px; cursor: pointer; color: var(--v); }
        .mc-q span { min-width: 22px; text-align: center; font-size: 13px; }
        .mc-rm { border: 0; background: none; color: #a33; font-size: 12px; cursor: pointer; margin-left: 10px; }
        .mc-pie { padding: 14px 18px calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid #e6e2d6; display: grid; gap: 10px; }
        .mc-tot { display: flex; justify-content: space-between; font-size: 16px; }
        .mc-tot b { color: var(--v); }
        .mc-cupon { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 0 2px; padding: 9px 12px; border-radius: 10px; font-size: 13px; color: #6b5214; background: #faf3dc; border: 1px dashed #c9a24a; }
        .mc-cupon button { border: 0; background: none; color: #a33; font-size: 12px; cursor: pointer; }
        .mc-sub { display: flex; justify-content: space-between; font-size: 13px; color: #55645b; }
        .mc-sub.desc { color: #1f8a4d; }
        .mc-nota { font-size: 12px; color: #6b7a72; text-align: center; margin: 0; }

        /* Botones principales del carrito (dorados, como el resto de la tienda) */
        .mc-pedir, .mc-sig { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 50px; border: 0; border-radius: 10px; cursor: pointer; font: 700 14px/1 system-ui, sans-serif;
          background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405 !important; text-decoration: none; transition: filter .2s, opacity .2s; }
        .mc-pedir:hover:not(:disabled), .mc-sig:hover:not(:disabled) { filter: brightness(1.06); }
        .mc-pedir:disabled, .mc-sig:disabled { opacity: .45; cursor: not-allowed; filter: grayscale(.4); }
        .mc-bloq { display: flex; align-items: center; justify-content: center; gap: 6px; margin: 0; font-size: 12px; color: #8a7a3e; }

        /* Formulario de envío */
        .mc-form { display: grid; gap: 14px; padding: 16px 0 6px; }
        .mc-ent { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: #f1ece0; }
        .mc-ent button { padding: 10px 6px; border: 0; border-radius: 9px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; background: transparent; color: #5d6f68; }
        .mc-ent button.on { background: var(--v); color: #f3e2a6; }
        .mc-c { display: flex; flex-direction: column; gap: 6px; }
        .mc-c label { font-size: 12px; font-weight: 600; letter-spacing: .03em; color: #4f6159; }
        .mc-c label em { font-style: normal; font-weight: 400; color: #8a948e; }
        .mc-c input, .mc-c textarea { width: 100%; padding: 11px 13px; border-radius: 11px; border: 1px solid #ddd5bd; background: #fff; font: inherit; font-size: 15px; color: var(--tx); outline: none; resize: vertical; }
        .mc-c input:focus, .mc-c textarea:focus { border-color: var(--v); box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
        .mc-c input[aria-invalid="true"], .mc-c textarea[aria-invalid="true"] { border-color: #c4453c; }
        .mc-err { font-size: 12px; color: #b3372f; }
        /* selector de zona, error al enviar y confirmación */
        .mc-sel { width: 100%; padding: 11px 38px 11px 13px; border-radius: 11px; border: 1px solid #ddd5bd; font: inherit; font-size: 16px; color: var(--tx); outline: none; cursor: pointer;
          appearance: none; -webkit-appearance: none; background: #fff linear-gradient(45deg, transparent 50%, #0b4a2e 50%) calc(100% - 19px) 50% / 6px 6px no-repeat;
          background-image: linear-gradient(45deg, transparent 50%, #0b4a2e 50%), linear-gradient(135deg, #0b4a2e 50%, transparent 50%);
          background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
        .mc-sel:focus { border-color: var(--v); box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
        .mc-sel[aria-invalid="true"] { border-color: #c4453c; }
        .mc-err-box { margin: 0; padding: 9px 12px; border-radius: 10px; font-size: 12.5px; color: #b3372f; background: #fbeceb; border: 1px solid #efc2bd; }
        .mc-ok { display: flex; gap: 14px; align-items: center; margin: 18px 0; padding: 16px; border-radius: 14px; background: #f1f7f3; border: 1px solid #cfe0d5; }
        .mc-ok > span { flex: 0 0 46px; height: 46px; display: grid; place-items: center; border-radius: 50%; color: #f3e2a6; background: var(--v); }
        .mc-ok p { margin: 0; font-size: 14px; line-height: 1.55; color: #35493f; } .mc-ok b { color: var(--v); }
        .mw .mc-sig.mc-sig-sec, .mc-sig.mc-sig-sec { background: transparent !important; color: var(--v) !important; border: 1px solid var(--v); }
        .mc-dos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .mc-recoger { margin: 0; padding: 12px 14px; border-radius: 12px; font-size: 13px; line-height: 1.5; color: #6b5214; background: #faf3dc; border: 1px dashed #c9a24a; }

        /* Confirmación */
        .mc-res { display: grid; gap: 14px; padding: 14px 0 8px; }
        .mc-res h5 { display: flex; align-items: center; justify-content: space-between; margin: 0; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--o); font-family: inherit; font-weight: 700; }
        .mc-link { border: 0; background: none; cursor: pointer; font: inherit; font-size: 12px; letter-spacing: 0; text-transform: none; font-weight: 600; color: var(--v); text-decoration: underline; text-underline-offset: 3px; }
        .mc-caja { padding: 12px 14px; border-radius: 12px; background: #faf8f1; border: 1px solid #ece5cc; display: grid; gap: 4px; font-size: 13.5px; line-height: 1.45; color: #35493f; }
        .mc-caja b { color: var(--tx); }
        .mc-rl { display: flex; justify-content: space-between; gap: 12px; font-size: 13.5px; color: #35493f; }
        .mc-rl b { white-space: nowrap; color: var(--tx); }

        .mc-aviso { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: var(--tx); color: #fff; font-size: 13px; padding: 9px 16px; border-radius: 999px; z-index: 1020; }

        /* ── Separar (apartado) ── */
        .mc-sp { position: fixed; z-index: 1010; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(460px, calc(100% - 24px)); max-height: calc(100dvh - 24px); overflow-y: auto; background: #fff; color: var(--tx); border-radius: 20px; box-shadow: 0 30px 80px rgba(0,0,0,.5); animation: mc-sp-in .25s ease both; }
        @keyframes mc-sp-in { from { opacity: 0; transform: translate(-50%, -46%); } to { opacity: 1; transform: translate(-50%, -50%); } }
        .mc-sp-x { position: absolute; top: 10px; right: 12px; z-index: 2; }
        .mc-sp-asa { display: none; width: 44px; height: 5px; border-radius: 99px; background: #d8d0b8; margin: 8px auto 0; }
        .mc-sp-body { display: grid; gap: 14px; padding: 20px 20px 22px; }
        .mc-sp-cab { display: flex; align-items: center; gap: 14px; padding-right: 30px; }
        .mc-sp-cab img, .mc-sp-cab .mc-ph { width: 64px; height: 64px; flex: 0 0 64px; border-radius: 12px; object-fit: cover; background: var(--vc); }
        .mc-sp-cab small { display: block; font-size: 10.5px; letter-spacing: .16em; text-transform: uppercase; color: var(--o); }
        .mc-sp-cab h4 { margin: 2px 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 20px; line-height: 1.15; color: var(--tx); }
        .mc-sp-cab b { font-size: 15px; color: var(--v); }
        .sp-tams { display: flex; flex-wrap: wrap; gap: 6px; }
        .sp-tams button { border: 1px solid #ddd5bd; background: #fff; color: #4f6159; border-radius: 8px; padding: 6px 12px; font: inherit; font-size: 12.5px; cursor: pointer; }
        .sp-tams button[data-on="true"] { border-color: var(--v); background: var(--v); color: #f3e2a6; }
        .sp-tams button:disabled { opacity: .35; text-decoration: line-through; cursor: not-allowed; }
        .mc-c label b { color: var(--v); }
        .mc-c input.sp-rango { padding: 0; height: 28px; border: 0; background: none; accent-color: #b08d3c; cursor: pointer; box-shadow: none; }
        .sp-esc { display: flex; justify-content: space-between; font-size: 11px; color: #8a948e; }
        .sp-vence { margin: 2px 0 0; padding: 9px 12px; border-radius: 10px; font-size: 13px; color: #6b5214; background: #faf3dc; border: 1px dashed #c9a24a; }
        .sp-vence b { color: #6b5214; }

        @media (max-width: 600px) {
          .rd-escena { width: calc(100% + 16px); margin: 0 -8px; }
          .rd-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
          .mc-tabs button { padding: 9px 16px; }
          .mc-dos { grid-template-columns: 1fr; }
          .mc-pasos span { font-size: 10.5px; gap: 5px; }
          /* "Separar" como hoja inferior en el celular */
          .mc-sp { left: 0; right: 0; top: auto; bottom: 0; transform: none; width: 100%; max-height: 92dvh; border-radius: 22px 22px 0 0; animation: mc-sp-sube .3s cubic-bezier(.2,.7,.2,1) both; }
          .mc-sp-asa { display: block; }
          .mc-sp-body { padding-bottom: calc(22px + env(safe-area-inset-bottom)); }
        }
        @keyframes mc-sp-sube { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
                @media (prefers-reduced-motion: reduce) {
          .mc-sp, .fx, .fx-foto img, .rd-info-txt { animation: none; }
          .fx-foto img { transition: none; }
        }

                  /* ══ VITRINA: terciopelo a todo el ancho ══ */
        html, body { overflow-x: clip; }
        .rd { width: 100vw; max-width: 100vw; margin: 0 0 0 calc(50% - 50vw); }
        .rd-escena { width: 100%; margin: 0; border: 0; border-radius: 0; box-shadow: none; padding: 70px 16px 70px;
          background:
            linear-gradient(180deg, #050a08 0, transparent 130px, transparent calc(100% - 130px), #050a08 100%),
            radial-gradient(ellipse 60% 45% at 50% 52%, rgba(255,236,180,.22), transparent 70%),
            url('${FONDO_CATALOGO}') center / cover no-repeat,
            #08110d; }

        /* Tarjeta tipo exhibición: joya iluminada arriba, placa marfil abajo */
        .rd-carta { background: #101c16; border: 2px solid rgba(240,214,128,.6); box-shadow: 0 30px 60px rgba(0,0,0,.45), 0 0 30px rgba(240,214,128,.18); }
        .rd-carta img { height: calc(100% - 104px); filter: brightness(1.25) contrast(1.04) saturate(1.08); transition: transform .6s ease; }
        .rd-carta[data-f="1"] img { transform: scale(1.06); }
        .rd-carta .rd-gema { height: calc(100% - 104px); color: rgba(240,214,128,.7); }
        .rd-carta::before { content: ""; position: absolute; inset: 0 0 104px 0; z-index: 1; pointer-events: none; mix-blend-mode: screen;
          background: radial-gradient(ellipse 75% 60% at 50% 18%, rgba(255,241,200,.38), transparent 72%); }
        .rd-carta-txt { height: 104px; align-content: center; justify-items: center; text-align: center; gap: 4px; padding: 8px 12px;
          background: linear-gradient(180deg, #fffaf0, #f1e6c8); border-top: 2px solid #e0b73f; }
        .rd-carta-txt small { color: #8a6a18; }
        .rd-carta-txt b { color: #14251c; font-size: 18px; -webkit-line-clamp: 1; }
        .rd-carta-txt span { color: #0b4a2e; font-size: 16px; }

        /* Pieza al frente: halo que respira y destello que la recorre */
        .rd-carta[data-f="1"] { border-color: #f7df8e; animation: rd-halo 3s ease-in-out infinite; }
        .rd-carta::after { z-index: 3; background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,.45) 50%, transparent 60%);
          background-size: 250% 100%; background-position: 150% 0; background-repeat: no-repeat; }
        .rd-carta[data-f="1"]::after { animation: rd-brillo 3.8s ease-in-out infinite; }
        @keyframes rd-brillo { 0% { background-position: 150% 0; } 55%, 100% { background-position: -80% 0; } }
        @keyframes rd-halo {
          0%, 100% { box-shadow: 0 30px 60px rgba(0,0,0,.45), 0 0 35px rgba(240,214,128,.35); }
          50% { box-shadow: 0 30px 60px rgba(0,0,0,.45), 0 0 80px rgba(240,214,128,.65); } }

        @media (max-width: 760px) {
          .rd-escena { padding: 50px 8px; }
          .rd-carta img, .rd-carta .rd-gema { height: calc(100% - 88px); }
          .rd-carta::before { bottom: 88px; }
          .rd-carta-txt { height: 88px; padding: 6px 8px; }
          .rd-carta-txt b { font-size: 15px; }
          .rd-carta-txt span { font-size: 14px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rd-carta[data-f="1"], .rd-carta[data-f="1"]::after { animation: none; }
        }

        /* ══ CELULAR FLUIDO: sin desenfoques, filtros ni brillos que repintan (va al final) ══ */
        @media (max-width: 860px) {
          .rd-cats button { -webkit-backdrop-filter: none; backdrop-filter: none; }
          .rd-info { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgba(10,22,16,.86); }
          .rd-carta { box-shadow: 0 12px 24px rgba(0,0,0,.4); transition: none; }
          .rd-carta img { filter: none; transition: none; }
          .rd-carta::before { mix-blend-mode: normal; opacity: .6; }
          .rd-carta[data-f="1"] { animation: none; box-shadow: 0 14px 28px rgba(0,0,0,.5), 0 0 18px rgba(240,214,128,.35); }
          .rd-carta::after, .rd-carta[data-f="1"]::after { display: none; }
          .rd-escena { background:
            linear-gradient(180deg, #050a08 0, transparent 130px, transparent calc(100% - 130px), #050a08 100%),
            url('/_next/image?url=${encodeURIComponent(FONDO_CATALOGO)}&w=828&q=75') center / cover no-repeat,
            #08110d; }
        }
      `}</style>



      {categorias.slice(1).map((c) => <span key={c.clave} id={`cat-${c.clave}`} className="rd-ancla" aria-hidden />)}

      <div className="mc-tabs" role="tablist" aria-label="Secciones de la tienda">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={vista === t.id} onClick={() => setVista(t.id)}
            onPointerEnter={t.id === 'malla' ? () => { cargarTaller().catch(() => {}); } : undefined}
            onFocus={t.id === 'malla' ? () => { cargarTaller().catch(() => {}); } : undefined}>{t.t}</button>
        ))}
      </div>

      {vista === 'catalogo' && visibles.length > 0 && (
        <>
          <Rueda key={cat} lista={visibles} categoria={etiquetaActual} quieto={!!ficha || !!separando || abierto}
            likes={likes} conteos={conteos} onAbrir={(p) => abrirFicha(p.id)} onLike={alternarLike}
            onAdd={(p) => agregar(p, varianteInicial(p))}
            disco={(
              <>
                {logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="rd-logo" src={logo} alt={tienda} />
                )}
                <span className="rd-raya" aria-hidden />
                <h3>Catálogo</h3>
                <small>{tienda}</small>
                <span className="rd-raya" aria-hidden />
                <ul className="rd-cats" aria-label="Categorías">
                  {categorias.map((c) => (
                    <li key={c.clave}>
                      <button type="button" aria-pressed={c.clave === cat}
                        onClick={() => {
                          // el toque responde primero y el anillo se arma después
                          startTransition(() => { setCat(c.clave); setVerTodas(false); });
                          if (c.clave !== 'todas') track('categoria', { nombre: c.etiqueta });   // ⟵ ANALÍTICA
                        }}>
                        {c.etiqueta}
                        <sup>{c.clave === 'todas' ? prendas.length : prendas.filter((p) => claveCat(p.categoria) === c.clave).length}</sup>
                      </button>
                    </li>
                  ))}
                </ul>
                {waOk && <a className="rd-contacto" href={wa} target="_blank" rel="noopener noreferrer">Contacto · WhatsApp</a>}
              </>
            )} />

          <div className="rd-todas">
            <button type="button" aria-expanded={verTodas} onClick={() => startTransition(() => setVerTodas((x) => !x))}>
              {verTodas ? 'Ocultar lista' : `Ver todas (${visibles.length})`}
            </button>
          </div>
          {verTodas && <Cuadricula lista={visibles} onAbrir={(p) => abrirFicha(p.id)} />}
        </>
      )}

      {vista === 'malla' && <div className="rd-malla"><ArmaMalla onAdd={agregarMalla} wa={wa} /></div>}

      {pFicha && (
        <Ficha key={pFicha.id} p={pFicha} wa={wa} liked={likes.includes(pFicha.id)} conteo={conteos[pFicha.id] ?? 0}
          varias={prendas.length > 1} enCarrito={(v) => enCarrito(pFicha, v)}
          onLike={() => alternarLike(pFicha)} onAdd={(v, q) => agregar(pFicha, v, q)} onComprar={(v, q) => comprar(pFicha, v, q)}
          onSeparar={(v) => abrirSeparar(pFicha, v)} onCompartir={() => compartir(pFicha)}
          onOtra={otraPieza} onCerrar={() => setFicha(null)} />
      )}

      {separando && (
        <Separar key={separando.p.id} p={separando.p} idxIni={separando.idx} tienda={tienda} slug={slug ?? tienda} wa={wa}
          onCerrar={() => setSeparando(null)} />
      )}

      {abierto && (
        <>
          <div className="mc-back" onClick={cerrarCarrito} />
          <aside className="mc-dr" role="dialog" aria-label="Carrito">
            <div className="mc-dh">
              <div className="mc-dh-t">
                {pasoEf > 0 && (
                  <button type="button" className="mc-x" aria-label="Paso anterior" onClick={() => setPaso(pasoEf - 1)}><Chev dir="l" /></button>
                )}
                <b>{listo ? '¡Pedido recibido!' : titulos[pasoEf]}</b>
              </div>
              <button type="button" className="mc-x" aria-label="Cerrar" onClick={cerrarCarrito}><Close /></button>
            </div>

            {!listo && items.length > 0 && (
              <div className="mc-pasos" aria-label="Progreso del pedido">
                {PASOS.map((t, i) => (
                  <span key={t} className={i === pasoEf ? 'on' : i < pasoEf ? 'hecho' : ''} aria-current={i === pasoEf ? 'step' : undefined}>
                    <i>{i < pasoEf ? <Check s={11} /> : i + 1}</i>{t}
                  </span>
                ))}
              </div>
            )}

            {/* Pedido guardado en el panel → confirmación + WhatsApp */}
            {listo && (
              <>
                <div className="mc-lista">
                  <div className="mc-ok">
                    <span><Check s={22} /></span>
                    <p>Tu pedido <b>{listo.codigo || 'quedó registrado'}</b> por <b>{cop(listo.total)}</b> llegó a {tienda}. Te contactaremos para confirmar la entrega y el pago.</p>
                  </div>
                </div>
                <div className="mc-pie">
                  {listo.link !== '#' && (
                    <a className="mc-pedir" href={listo.link} target="_blank" rel="noopener noreferrer">Enviar resumen por WhatsApp</a>
                  )}
                  <button type="button" className="mc-sig mc-sig-sec" onClick={() => { setListo(null); cerrarCarrito(); }}>Listo</button>
                </div>
              </>
            )}

            {/* ── Paso 1: carrito ── */}
            {!listo && pasoEf === 0 && (
              <>
                <div className="mc-lista">
                  {cuponOk && (
                    <div className="mc-cupon">
                      <span><b>{cuponOk.codigo}</b> · {cuponOk.tipo === 'porcentaje' ? `−${cuponOk.valor}%` : `−${cop(cuponOk.valor)}`}</span>
                      <button type="button" onClick={quitarCupon}>Quitar</button>
                    </div>
                  )}
                  {items.length === 0 ? (
                    <p className="mc-vacio">Tu carrito está vacío. Agrega una pieza con el botón “Agregar”.</p>
                  ) : items.map((i) => (
                    <div key={i.key} className="mc-it">
                      {i.foto
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={i.foto} alt={i.nombre} />
                        : <div className="mc-ph" />}
                      <div>
                        <h5>{i.nombre}</h5>
                        <small>{i.tamano ? `${i.id === ID_MALLA ? '' : 'Tamaño '}${i.tamano} · ` : ''}{cop(i.precio)}</small>
                        <div className="mc-r">
                          <span>
                            <span className="mc-q">
                              <button type="button" aria-label="Quitar uno" onClick={() => cambiar(i.key, -1)}>−</button>
                              <span>{i.qty}</span>
                              <button type="button" aria-label="Agregar uno" onClick={() => cambiar(i.key, 1)} disabled={i.qty >= i.max}>+</button>
                            </span>
                            <button type="button" className="mc-rm" onClick={() => quitar(i.key)}>Quitar</button>
                          </span>
                          <b>{cop(i.precio * i.qty)}</b>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {items.length > 0 && (
                  <div className="mc-pie">
                    {totales}
                    <button type="button" className="mc-sig" onClick={() => setPaso(1)}>Continuar con mis datos</button>
                    <p className="mc-nota">{zonas.length ? `Domicilio a ${zonas.join(', ')}` : 'El domicilio se confirma según tu zona.'}</p>
                  </div>
                )}
              </>
            )}

            {/* ── Paso 2: datos de envío ── */}
            {pasoEf === 1 && (
              <>
                <div className="mc-lista">
                  <form className="mc-form" onSubmit={(e) => { e.preventDefault(); if (valido) setPaso(2); }} noValidate>
                    <div className="mc-ent" role="group" aria-label="Forma de entrega">
                      <button type="button" className={envio.entrega === 'domicilio' ? 'on' : ''} onClick={() => poner('entrega', 'domicilio')}>Domicilio</button>
                      <button type="button" className={envio.entrega === 'recoger' ? 'on' : ''} onClick={() => poner('entrega', 'recoger')}>Recoger en tienda</button>
                    </div>

                    <Campo id="env-nombre" label="Nombre y apellido" error={err('nombre')}>
                      <input id="env-nombre" value={envio.nombre} autoComplete="off" placeholder="Ej: María Gómez"
                        aria-invalid={!!err('nombre')} onBlur={() => tocar('nombre')} onChange={(e) => poner('nombre', e.target.value)} />
                    </Campo>

                    <Campo id="env-tel" label="Celular / WhatsApp" error={err('telefono')}>
                      <input id="env-tel" value={envio.telefono} inputMode="tel" autoComplete="off" placeholder="3001234567"
                        aria-invalid={!!err('telefono')} onBlur={() => tocar('telefono')} onChange={(e) => poner('telefono', e.target.value)} />
                    </Campo>

                    <Campo id="env-correo" label="Correo" opcional error={err('correo')}>
                      <input id="env-correo" type="email" value={envio.correo} autoComplete="off" placeholder="tucorreo@email.com"
                        aria-invalid={!!err('correo')} onBlur={() => tocar('correo')} onChange={(e) => poner('correo', e.target.value)} />
                    </Campo>

                    {envio.entrega === 'domicilio' ? (
                      <>
                        <div className="mc-dos">
                          {/* zonas de la hoja Configuración */}
                          <Campo id="env-zona" label="Zona de entrega" error={err('zona')}>
                            {zonas.length ? (
                              <select id="env-zona" className="mc-sel" value={envio.zona}
                                aria-invalid={!!err('zona')} onBlur={() => tocar('zona')} onChange={(e) => { poner('zona', e.target.value); tocar('zona'); }}>
                                <option value="">Elige tu zona</option>
                                {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
                              </select>
                            ) : (
                              <input id="env-zona" value={envio.zona} autoComplete="off" placeholder="Ej: Medellín"
                                aria-invalid={!!err('zona')} onBlur={() => tocar('zona')} onChange={(e) => poner('zona', e.target.value)} />
                            )}
                          </Campo>
                          <Campo id="env-barrio" label="Barrio" error={err('barrio')}>
                            <input id="env-barrio" value={envio.barrio} placeholder="Ej: El Poblado"
                              aria-invalid={!!err('barrio')} onBlur={() => tocar('barrio')} onChange={(e) => poner('barrio', e.target.value)} />
                          </Campo>
                        </div>

                        <Campo id="env-dir" label="Dirección" error={err('direccion')}>
                          <input id="env-dir" value={envio.direccion} autoComplete="off" placeholder="Ej: Calle 10 # 43-12"
                            aria-invalid={!!err('direccion')} onBlur={() => tocar('direccion')} onChange={(e) => poner('direccion', e.target.value)} />
                        </Campo>

                        <Campo id="env-comp" label="Apartamento, torre o casa" opcional>
                          <input id="env-comp" value={envio.complemento} placeholder="Ej: Torre 2, apto 504"
                            onChange={(e) => poner('complemento', e.target.value)} />
                        </Campo>
                      </>
                    ) : (
                      <p className="mc-recoger">Recogerás tu pedido en la tienda. Te confirmamos la dirección y el horario por WhatsApp.</p>
                    )}

                    <Campo id="env-ind" label="Indicaciones para la entrega" opcional>
                      <textarea id="env-ind" rows={2} maxLength={200} value={envio.indicaciones} placeholder="Portería, punto de referencia, horario…"
                        onChange={(e) => poner('indicaciones', e.target.value)} />
                    </Campo>
                  </form>
                </div>

                <div className="mc-pie">
                  {totales}
                  <button type="button" className="mc-sig" disabled={!valido} onClick={() => setPaso(2)}>Continuar</button>
                  {!valido && (
                    <p className="mc-bloq">Completa {faltan === 1 ? 'el campo obligatorio' : `los ${faltan} campos obligatorios`} para continuar.</p>
                  )}
                </div>
              </>
            )}

            {/* ── Paso 3: confirmar ── */}
            {pasoEf === 2 && (
              <>
                <div className="mc-lista">
                  <div className="mc-res">
                    <h5>Tu pedido <button type="button" className="mc-link" onClick={() => setPaso(0)}>Editar</button></h5>
                    <div className="mc-caja">
                      {items.map((i) => (
                        <div key={i.key} className="mc-rl">
                          <span>{i.nombre}{i.tamano ? ` (${i.tamano})` : ''} ×{i.qty}</span>
                          <b>{cop(i.precio * i.qty)}</b>
                        </div>
                      ))}
                    </div>

                    <h5>Entrega <button type="button" className="mc-link" onClick={() => setPaso(1)}>Editar</button></h5>
                    <div className="mc-caja">
                      <span><b>{envio.nombre.trim()}</b></span>
                      <span>{soloCelular(envio.telefono)}{envio.correo.trim() ? ` · ${envio.correo.trim()}` : ''}</span>
                      {envio.entrega === 'domicilio' ? (
                        <span>
                          {envio.direccion.trim()}{envio.complemento.trim() ? `, ${envio.complemento.trim()}` : ''}<br />
                          {envio.barrio.trim()}, {envio.zona.trim()}
                        </span>
                      ) : (
                        <span>Recoger en tienda</span>
                      )}
                      {envio.indicaciones.trim() && <span>“{envio.indicaciones.trim()}”</span>}
                    </div>
                  </div>
                </div>

                <div className="mc-pie">
                  {totales}
                  {errEnvio && <p className="mc-err-box" role="alert">{errEnvio}</p>}
                  <button type="button" className="mc-pedir" disabled={!valido || enviando} onClick={pedir}>
                    <Check s={18} /> {enviando ? 'Enviando…' : 'Enviar pedido'}
                  </button>
                  <p className="mc-nota">Te confirmamos disponibilidad, envío y forma de pago.</p>
                </div>
              </>
            )}
          </aside>
        </>
      )}

      {aviso && <div className="mc-aviso" role="status">{aviso}</div>}
    </>
  );
}