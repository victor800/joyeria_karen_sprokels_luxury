// 📁 RUTA: src/app/t/[slug]/ColeccionPrivada.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Requiere:  npm i framer-motion lucide-react
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
import { ChevronLeft, ChevronRight, X, Copy, Check, Gem } from 'lucide-react';

/* ───────────── Tipos ───────────── */
export type Beneficio = {
  id: string;
  titulo: string;          // "Aguinaldo"
  etiqueta?: string;       // "Invitación"
  descripcion: string;
  tipo?: 'monto' | 'porcentaje';   // monto = COP · porcentaje = %
  monto: number;           // 1500000 (COP) o 15 (si tipo es 'porcentaje')
  imagen: string;
  validoHasta: string;     // "2026-12-31"
  codigo?: string;
  condiciones?: string[];
};

type Props = {
  beneficios: Beneficio[];
  onReservar?: (b: Beneficio) => void;
};

/* ───────────── Utilidades ───────────── */
const GOLD = '#d9c28f';
const serif = 'var(--serif), "Playfair Display", Georgia, serif';
const sans = 'var(--sans), "Jost", system-ui, sans-serif';

const cop = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

const valorTxt = (b: Beneficio) => (b.tipo === 'porcentaje' ? `${b.monto}%` : cop(b.monto));

const fechaLarga = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

const diasRestantes = (iso: string) =>
  Math.max(0, Math.ceil((new Date(iso + 'T23:59:59').getTime() - Date.now()) / 86400000));

const PASOS = [
  { n: 'I', t: 'Elige tu joya', d: 'Explora el catálogo y agrégala a tu carrito.' },
  { n: 'II', t: 'Reserva el beneficio', d: 'Pulsa «Reservar beneficio» o copia el código.' },
  { n: 'III', t: 'Finaliza tu pedido', d: 'Verás tu ahorro reflejado en el total.' },
];

/* Partículas doradas deterministas (sin errores de hidratación) */
const POLVO = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37) % 100,
  top: (i * 53) % 100,
  size: 1 + (i % 3),
  dur: 7 + (i % 5) * 1.6,
  delay: (i % 7) * 0.8,
}));

/* ───────────── Variantes de aparición ───────────── */
const contenedor: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.18, delayChildren: 0.1 } },
};
const aparece: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } },
};

/* ───────────── Imagen con tilt 3D (sin cuadro) ───────────── */
function JoyaTilt({ b, onAbrir }: { b: Beneficio; onAbrir: () => void }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 120, damping: 14 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 120, damping: 14 });

  return (
    <div style={{ perspective: 900 }} className="relative flex flex-col items-center">
      {/* halo dorado */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(217,194,143,.22), transparent 70%)' }}
      />
      <motion.button
        type="button"
        onClick={onAbrir}
        aria-label={`Ver detalles de ${b.titulo}`}
        onMouseMove={(e) => {
          if (reduce) return;
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width - 0.5);
          my.set((e.clientY - r.top) / r.height - 0.5);
        }}
        onMouseLeave={() => { mx.set(0); my.set(0); }}
        style={{ rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry, transformStyle: 'preserve-3d' }}
        whileTap={{ scale: 0.98 }}
        className="group relative h-[250px] w-[200px] cursor-pointer overflow-hidden sm:h-[280px] sm:w-[224px]"
      >
        {/* arco: forma elegante, sin caja */}
        <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: '999px 999px 6px 6px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={b.imagen}
            alt={b.titulo}
            className="h-full w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-110"
          />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(4,16,12,.55), transparent 45%)' }} />
          {/* brillo que barre la imagen */}
          <motion.span
            aria-hidden
            className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,243,214,.28), transparent)' }}
            animate={reduce ? undefined : { left: ['-40%', '140%'] }}
            transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 5, ease: 'easeInOut' }}
          />
        </div>
        {/* filete dorado fino alrededor del arco */}
        <div
          aria-hidden
          className="absolute inset-0 transition-opacity duration-700 group-hover:opacity-100"
          style={{ borderRadius: '999px 999px 6px 6px', border: `1px solid ${GOLD}55`, opacity: 0.7 }}
        />
      </motion.button>

      {/* precio con destello dorado */}
      <motion.div className="mt-5 text-center" style={{ fontFamily: serif }}>
        <motion.span
          className="block text-[34px] italic leading-none sm:text-[40px]"
          style={{
            backgroundImage: 'linear-gradient(100deg, #b8975a 20%, #fff3d6 45%, #b8975a 70%)',
            backgroundSize: '220% 100%',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
          animate={reduce ? undefined : { backgroundPosition: ['120% 0', '-20% 0'] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
        >
          −{valorTxt(b)}
        </motion.span>
        <span className="mt-1 block text-[9px] uppercase tracking-[0.35em]" style={{ color: GOLD, fontFamily: sans }}>
          Beneficio exclusivo
        </span>
      </motion.div>

      <div className="mt-3 text-center">
        <div className="text-[10px] uppercase tracking-[0.3em] text-white/50" style={{ fontFamily: sans }}>
          {b.etiqueta ?? 'Invitación'}
        </div>
        <h3 className="mt-1 text-2xl text-white" style={{ fontFamily: serif }}>{b.titulo}</h3>
        <button
          onClick={onAbrir}
          className="group/l relative mt-3 text-[11px] uppercase tracking-[0.28em]"
          style={{ color: GOLD, fontFamily: sans }}
        >
          Ver detalles
          <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-50 bg-current transition-transform duration-500 group-hover/l:scale-x-100" />
        </button>
      </div>
    </div>
  );
}

/* ───────────── Popup de detalles ───────────── */
function PopupDetalles({
  b, onCerrar, onReservar,
}: { b: Beneficio; onCerrar: () => void; onReservar?: (b: Beneficio) => void }) {
  const [copiado, setCopiado] = useState(false);
  const dias = diasRestantes(b.validoHasta);

  const copiar = async () => {
    if (!b.codigo) return;
    try { await navigator.clipboard.writeText(b.codigo); } catch { /* ignora */ }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onCerrar]);

  const filas = [
    { k: 'Válido hasta', v: fechaLarga(b.validoHasta) },
    { k: 'Vigencia', v: dias > 0 ? `Quedan ${dias} días` : 'Finalizado' },
    ...(b.codigo ? [{ k: 'Código', v: b.codigo }] : []),
  ];

  return (
    <motion.div
      className="fixed inset-0 z-[1001] flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md" onClick={onCerrar} />

      <motion.div
        role="dialog" aria-modal="true" aria-label={b.titulo}
        className="relative grid max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-sm md:grid-cols-[0.9fr_1.1fr]"
        style={{
          background: 'linear-gradient(160deg, #0b2a21 0%, #04100c 70%)',
          border: `1px solid ${GOLD}40`,
          boxShadow: '0 40px 120px -20px rgba(0,0,0,.9), 0 0 80px -30px rgba(217,194,143,.25)',
        }}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.97 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <button
          onClick={onCerrar} aria-label="Cerrar"
          className="absolute right-3 top-3 z-10 rounded-full border border-white/15 p-2 text-white/70 hover:rotate-90 hover:text-white"
          style={{ transition: 'transform .5s, color .3s' }}
        >
          <X size={16} />
        </button>

        <div className="relative min-h-[240px] md:min-h-[420px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.imagen} alt={b.titulo} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #04100c, transparent 55%)' }} />
        </div>

        <div className="overflow-y-auto p-7 sm:p-9">
          <motion.div initial="hidden" animate="show" variants={contenedor}>
            <motion.div variants={aparece} className="text-[10px] uppercase tracking-[0.35em]" style={{ color: GOLD, fontFamily: sans }}>
              {b.etiqueta ?? 'Invitación'}
            </motion.div>
            <motion.h3 variants={aparece} className="mt-2 text-4xl text-white" style={{ fontFamily: serif }}>
              {b.titulo}
            </motion.h3>
            <motion.div variants={aparece} className="mt-2 text-3xl italic" style={{ color: GOLD, fontFamily: serif }}>
              −{valorTxt(b)}
            </motion.div>
            <motion.p variants={aparece} className="mt-4 text-sm leading-relaxed text-white/65" style={{ fontFamily: sans }}>
              {b.descripcion}
            </motion.p>

            <motion.dl variants={aparece} className="mt-6 divide-y divide-white/10 border-y border-white/10">
              {filas.map((f) => (
                <div key={f.k} className="flex items-center justify-between py-3 text-[12px]" style={{ fontFamily: sans }}>
                  <dt className="uppercase tracking-[0.22em] text-white/45">{f.k}</dt>
                  <dd className="text-white/90">{f.v}</dd>
                </div>
              ))}
            </motion.dl>

            {!!b.condiciones?.length && (
              <motion.ul variants={aparece} className="mt-5 space-y-2" style={{ fontFamily: sans }}>
                {b.condiciones.map((c, i) => (
                  <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-white/55">
                    <Gem size={11} className="mt-[3px] shrink-0" style={{ color: GOLD }} />
                    {c}
                  </li>
                ))}
              </motion.ul>
            )}

            <motion.div variants={aparece} className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => { onReservar?.(b); onCerrar(); }}
                className="flex-1 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.25em] text-[#04100c] hover:brightness-110"
                style={{ background: 'linear-gradient(120deg,#b8975a,#f1deb0,#b8975a)', fontFamily: sans }}
              >
                Reservar beneficio
              </button>
              {b.codigo && (
                <button
                  onClick={copiar}
                  className="flex items-center justify-center gap-2 border px-5 py-3 text-[11px] uppercase tracking-[0.25em] hover:bg-white/5"
                  style={{ borderColor: `${GOLD}66`, color: GOLD, fontFamily: sans }}
                >
                  {copiado ? <Check size={14} /> : <Copy size={14} />}
                  {copiado ? 'Copiado' : 'Copiar código'}
                </button>
              )}
            </motion.div>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ───────────── Sección principal ───────────── */
export default function ColeccionPrivada({ beneficios, onReservar }: Props) {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [abierto, setAbierto] = useState<Beneficio | null>(null);
  const [pausa, setPausa] = useState(false);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  const total = beneficios.length;
  const ir = useCallback((d: number) => {
    setDir(d);
    setIdx((i) => (i + d + total) % total);
  }, [total]);

  // autoplay lento y elegante
  useEffect(() => {
    if (total < 2 || pausa || abierto || reduce) return;
    const t = setInterval(() => ir(1), 7000);
    return () => clearInterval(t);
  }, [total, pausa, abierto, reduce, ir]);

  const actual = beneficios[Math.min(idx, Math.max(0, total - 1))];
  const polvo = useMemo(() => POLVO, []);
  if (!total || !actual) return null;

  return (
    <section className="relative overflow-hidden px-6 py-16 sm:py-20">
      {/* polvo dorado flotante */}
      {!reduce && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {polvo.map((p, i) => (
            <motion.span
              key={i}
              className="absolute rounded-full"
              style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, background: GOLD }}
              animate={{ y: [0, -40, 0], opacity: [0, 0.7, 0] }}
              transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>
      )}

      {/* Encabezado */}
      <motion.div
        className="relative mx-auto max-w-xl text-center"
        variants={contenedor} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.4 }}
      >
        <motion.p variants={aparece} className="text-[10px] uppercase tracking-[0.4em]" style={{ color: GOLD, fontFamily: sans }}>
          Selección de temporada
        </motion.p>
        <motion.h2 variants={aparece} className="mt-3 text-4xl text-[#f3ecd9] sm:text-5xl" style={{ fontFamily: serif }}>
          Colección <em style={{ color: GOLD }}>privada</em>
        </motion.h2>
        <motion.span
          variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 1.2, ease: 'easeOut' } } }}
          className="mx-auto mt-5 block h-px w-24 origin-center"
          style={{ background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }}
        />
        <motion.p variants={aparece} className="mt-5 text-[13px] leading-relaxed text-white/55" style={{ fontFamily: sans }}>
          Beneficios reservados para nuestros clientes. Resérvalos en tu carrito antes de realizar tu pedido.
        </motion.p>
      </motion.div>

      {/* Contenido */}
      <div className="relative mx-auto mt-14 grid max-w-4xl items-center gap-12 md:grid-cols-[1fr_auto] md:gap-20">
        {/* Pasos */}
        <motion.div
          variants={contenedor} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}
          className="order-2 md:order-1"
        >
          <motion.h3 variants={aparece} className="text-2xl text-white" style={{ fontFamily: serif }}>
            Cómo reservar <em style={{ color: GOLD }}>tu beneficio</em>
          </motion.h3>

          <ol className="relative mt-7 space-y-7">
            {/* línea vertical que se dibuja */}
            <motion.span
              aria-hidden
              className="absolute left-[14px] top-3 h-[calc(100%-1.5rem)] w-px origin-top"
              style={{ background: `linear-gradient(to bottom, ${GOLD}88, transparent)` }}
              variants={{ hidden: { scaleY: 0 }, show: { scaleY: 1, transition: { duration: 1.8, ease: 'easeInOut', delay: 0.4 } } }}
            />
            {PASOS.map((p) => (
              <motion.li key={p.n} variants={aparece} className="relative flex gap-5 pl-0">
                <span
                  className="relative z-[1] w-7 shrink-0 bg-[#04100c] text-center text-lg italic"
                  style={{ color: GOLD, fontFamily: serif }}
                >
                  {p.n}
                </span>
                <div style={{ fontFamily: sans }}>
                  <div className="text-sm font-medium text-white">{p.t}</div>
                  <div className="mt-1 text-[12px] leading-relaxed text-white/50">{p.d}</div>
                </div>
              </motion.li>
            ))}
          </ol>
        </motion.div>

        {/* Carrusel (solo imagen, sin tarjeta) */}
        <motion.div
          className="relative order-1 flex items-center justify-center md:order-2"
          initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          onMouseEnter={() => setPausa(true)}
          onMouseLeave={() => setPausa(false)}
        >
          {total > 1 && (
            <button
              onClick={() => ir(-1)} aria-label="Anterior"
              className="absolute -left-4 top-[40%] z-10 rounded-full border border-white/15 p-2 text-white/70 backdrop-blur transition hover:border-[#d9c28f] hover:text-[#d9c28f] sm:-left-12"
            >
              <ChevronLeft size={16} />
            </button>
          )}

          <div className="min-h-[440px] w-[240px] sm:min-h-[480px]">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div
                key={actual.id}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 50 * d, filter: 'blur(6px)' }),
                  center: { opacity: 1, x: 0, filter: 'blur(0px)' },
                  exit: (d: number) => ({ opacity: 0, x: -50 * d, filter: 'blur(6px)' }),
                }}
                initial="enter" animate="center" exit="exit"
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) ir(1);
                  else if (info.offset.x > 60) ir(-1);
                }}
              >
                <JoyaTilt b={actual} onAbrir={() => setAbierto(actual)} />
              </motion.div>
            </AnimatePresence>
          </div>

          {total > 1 && (
            <button
              onClick={() => ir(1)} aria-label="Siguiente"
              className="absolute -right-4 top-[40%] z-10 rounded-full border border-white/15 p-2 text-white/70 backdrop-blur transition hover:border-[#d9c28f] hover:text-[#d9c28f] sm:-right-12"
            >
              <ChevronRight size={16} />
            </button>
          )}

          {total > 1 && (
            <div className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 gap-2">
              {beneficios.map((b, i) => (
                <button
                  key={b.id}
                  aria-label={`Ir a ${b.titulo}`}
                  onClick={() => { setDir(i > idx ? 1 : -1); setIdx(i); }}
                  className="h-1 rounded-full transition-all duration-500"
                  style={{ width: i === idx ? 24 : 6, background: i === idx ? GOLD : 'rgba(255,255,255,.25)' }}
                />
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Popup: se monta dentro de .mw para heredar las fuentes y variables de la tienda */}
      {montado &&
        createPortal(
          <AnimatePresence>
            {abierto && <PopupDetalles b={abierto} onCerrar={() => setAbierto(null)} onReservar={onReservar} />}
          </AnimatePresence>,
          document.querySelector('.mw') ?? document.body,
        )}
    </section>
  );
}