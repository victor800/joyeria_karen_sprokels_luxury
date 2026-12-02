// 📁 RUTA: src/app/t/[slug]/HeroVideo.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useEffect, useRef, useState } from 'react';

/** Usa `srcs` para varios videos (se reproducen uno tras otro en bucle) o `src` para uno solo.
    `srcsMovil` = videos solo para pantallas angostas (≤ movilHasta px). Elige UNO u otro al cargar
    (no descarga el que no se usa). `className` permite usar los mismos estilos de otro hero (por defecto 'hv').
    NUEVO: con 2 videos se usan dos <video> apilados y el cambio es un cruce rápido (fundidoMs), como si fuera uno solo. */
type Props = {
  src?: string;
  srcs?: string[];
  srcsMovil?: string[];
  movilHasta?: number;
  poster?: string;
  className?: string;
  /** Duración del cruce entre videos (ms). Más bajo = más seco, más alto = más suave. */
  fundidoMs?: number;
};

/**
 * Video de fondo del hero, en bucle continuo.
 * - Un video: bucle simple.
 * - Dos videos: el siguiente arranca justo antes de que termine el actual y se funde encima (cruce rápido, sin parpadeo).
 * - iOS: muted + playsinline como ATRIBUTOS antes de play().
 * - Solo se muestra cuando REALMENTE reproduce (no queda un fotograma congelado).
 * - Ahorro de batería / autoplay bloqueado: arranca con el primer toque o clic (scroll NO cuenta en iOS).
 * - Vigilante: si se pausa o el tiempo deja de avanzar (buffer o loop trabado), lo reanuda.
 * - Solo insiste mientras el hero está en pantalla y la pestaña visible.
 */
export default function HeroVideo({ src, srcs, srcsMovil, movilHasta = 860, poster, className = 'hv', fundidoMs = 350 }: Props) {
  const refA = useRef<HTMLVideoElement>(null);
  const refB = useRef<HTMLVideoElement>(null);
  const [vis, setVis] = useState<[boolean, boolean]>([false, false]);

  const base = (srcs && srcs.length ? srcs : src ? [src] : []).filter(Boolean);
  const movil = (srcsMovil ?? []).filter(Boolean);
  const claveBase = base.join('|');
  const claveMovil = movil.join('|');

  /* Con srcsMovil la lista se decide en el navegador (al cargar y si cambia el ancho); sin srcsMovil se comporta como siempre */
  const [elegida, setElegida] = useState<string[]>([]);
  useEffect(() => {
    if (!movil.length) return;
    const mq = window.matchMedia(`(max-width: ${movilHasta}px)`);
    const elegir = () => setElegida(mq.matches ? movil : base);
    elegir();
    mq.addEventListener('change', elegir);
    return () => mq.removeEventListener('change', elegir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveBase, claveMovil, movilHasta]);

  /* Máximo 2 videos con cruce; con 1 es bucle simple */
  const lista = (movil.length ? elegida : base).slice(0, 2);
  const clave = lista.join('|');
  const varios = lista.length > 1;

  useEffect(() => {
    const va = refA.current;
    const vb = refB.current;
    if (!va || lista.length === 0) return;

    const vids: HTMLVideoElement[] = varios && vb ? [va, vb] : [va];
    const dos = vids.length > 1;
    const fade = fundidoMs;

    setVis([false, false]);      // si cambia la lista (otro ancho de pantalla), vuelve a aparecer con el fundido

    for (const v of vids) {
      v.muted = true;
      v.defaultMuted = true;
      v.controls = false;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.setAttribute('x-webkit-airplay', 'deny');
    }
    va.loop = !dos;              // con dos videos el "loop" lo hace el cruce

    let act = 0;                 // video visible/activo
    let cambiando = false;
    let vivo = true;
    let visible = true;
    let ultimo = -1;
    let trabado = 0;
    let raf = 0;
    let tFin: number | undefined;

    const activo = () => vids[act];

    const reproducir = () => {
      if (!vivo || document.hidden || !visible) return;
      const v = activo();
      if (!v.paused && !v.ended) return;
      if (v.ended) { try { v.currentTime = 0; } catch { /* sin metadatos */ } }
      v.muted = true;
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* bloqueado: reintenta el toque o el vigilante */ });
    };

    /** Cruce: el otro video arranca desde 0, se funde encima y el anterior se detiene al terminar el fundido */
    const pasar = () => {
      if (!dos || cambiando || !vivo) return;
      cambiando = true;
      const cur = vids[act];
      const nxt = vids[1 - act];
      try { nxt.currentTime = 0; } catch { /* sin metadatos */ }
      nxt.muted = true;
      const mostrar = () => {
        if (!vivo) return;
        act = 1 - act;
        ultimo = -1;
        trabado = 0;
        setVis(act === 0 ? [true, false] : [false, true]);
        tFin = window.setTimeout(() => {
          cur.pause();
          try { cur.currentTime = 0; } catch { /* nada */ }
          cambiando = false;
        }, fade + 120);
      };
      const p = nxt.play();
      if (p && typeof p.then === 'function') p.then(mostrar, mostrar);
      else mostrar();
    };

    /** Un solo video: reinicia. Dos videos: cruza al otro */
    const siguiente = () => {
      if (dos) { pasar(); return; }
      try { va.currentTime = 0; } catch { /* nada */ }
      reproducir();
    };

    /* Gestos válidos para iOS (scroll NO desbloquea la reproducción) */
    const gestos: (keyof DocumentEventMap)[] = ['touchend', 'click', 'keydown'];
    const alGesto = () => reproducir();
    const quitarGestos = () => gestos.forEach((g) => document.removeEventListener(g, alGesto));
    gestos.forEach((g) => document.addEventListener(g, alGesto, { passive: true }));

    const oyentes: { v: HTMLVideoElement; ev: string; fn: () => void }[] = [];
    const oir = (v: HTMLVideoElement, ev: string, fn: () => void) => {
      v.addEventListener(ev, fn);
      oyentes.push({ v, ev, fn });
    };

    vids.forEach((v, idx) => {
      oir(v, 'playing', () => {
        if (idx === act && !cambiando) { setVis(act === 0 ? [true, false] : [false, true]); }
        else if (!dos) setVis([true, false]);
        trabado = 0;
        quitarGestos();
      });
      oir(v, 'ended', () => { if (idx === act) siguiente(); });
      oir(v, 'pause', () => {
        if (idx === act && !cambiando && !document.hidden && visible && !v.ended) window.setTimeout(reproducir, 120);
      });
      oir(v, 'error', () => { if (idx === act && dos) pasar(); });   // si un archivo no carga, salta al otro
    });
    oir(va, 'canplay', reproducir);
    oir(va, 'loadedmetadata', reproducir);

    const alVolver = () => { if (!document.hidden) reproducir(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('pageshow', alVolver);
    window.addEventListener('focus', alVolver);

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) reproducir();
      }, { threshold: 0.05 });
      io.observe(va);
    }

    /* Con dos videos: vigila el final del activo para arrancar el cruce un poco antes */
    if (dos) {
      vids[1].preload = 'auto';
      try { vids[1].load(); } catch { /* nada */ }
      const margen = fade / 1000 + 0.1;
      const loop = () => {
        if (!vivo) return;
        if (!cambiando && visible && !document.hidden) {
          const cur = vids[act];
          const nxt = vids[1 - act];
          const d = cur.duration;
          if (!cur.paused && d && Number.isFinite(d) && d - cur.currentTime <= margen && nxt.readyState >= 2) pasar();
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    const vigilante = window.setInterval(() => {
      if (!vivo || document.hidden || !visible || cambiando) return;
      const v = activo();
      if (v.ended) { siguiente(); return; }
      if (v.paused) { reproducir(); return; }
      if (v.currentTime === ultimo && v.readyState >= 2) {
        if (++trabado >= 2) {
          trabado = 0;
          const d = v.duration;
          const alFinal = Number.isFinite(d) && d - v.currentTime < 0.3;
          if (alFinal) { siguiente(); return; }
          try { v.currentTime = v.currentTime + 0.01; } catch { /* nada */ }
          reproducir();
        }
      } else {
        trabado = 0;
      }
      ultimo = v.currentTime;
    }, 1500);

    reproducir();

    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      if (tFin) window.clearTimeout(tFin);
      window.clearInterval(vigilante);
      io?.disconnect();
      quitarGestos();
      oyentes.forEach(({ v, ev, fn }) => v.removeEventListener(ev, fn));
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('pageshow', alVolver);
      window.removeEventListener('focus', alVolver);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, fundidoMs]);

  if (lista.length === 0) return null;

  /* Opacidad en línea (no depende del CSS de la página).
     Un video: aparece en 1,6 s. Dos videos: el que entra se funde; el que sale se oculta DESPUÉS, para que no haya hueco. */
  const estilo = (mostrar: boolean) =>
    varios
      ? { opacity: mostrar ? 1 : 0, transition: mostrar ? `opacity ${fundidoMs}ms ease` : `opacity 0ms linear ${fundidoMs}ms` }
      : { opacity: mostrar ? 1 : 0, transition: 'opacity 1.6s ease' };

  return (
    <>
      <style>{`
        /* Oculta controles y el botón de play de Safari / iOS */
        .hv-ctl::-webkit-media-controls,
        .hv-ctl::-webkit-media-controls-panel,
        .hv-ctl::-webkit-media-controls-play-button,
        .hv-ctl::-webkit-media-controls-start-playback-button,
        .hv-ctl::-webkit-media-controls-overlay-play-button,
        .hv-ctl::-webkit-media-controls-enclosure { display: none !important; opacity: 0 !important; -webkit-appearance: none; appearance: none; pointer-events: none; }
        .hv-ctl { pointer-events: none; -webkit-touch-callout: none; user-select: none; }
      `}</style>
      <video
        key={`${clave}-a`}
        ref={refA}
        className={`${className} hv-ctl${vis[0] ? ' on' : ''}`}
        style={estilo(vis[0])}
        src={lista[0]}
        poster={poster}
        autoPlay
        muted
        loop={!varios}
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        controlsList="nodownload nofullscreen noremoteplayback"
        aria-hidden="true"
        tabIndex={-1}
      />
      {varios && (
        <video
          key={`${clave}-b`}
          ref={refB}
          className={`${className} hv-ctl${vis[1] ? ' on' : ''}`}
          style={estilo(vis[1])}
          src={lista[1]}
          muted
          playsInline
          preload="auto"
          controls={false}
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload nofullscreen noremoteplayback"
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
    </>
  );
}