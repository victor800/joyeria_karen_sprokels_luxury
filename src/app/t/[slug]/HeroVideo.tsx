// 📁 RUTA: src/app/t/[slug]/HeroVideo.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useEffect, useRef, useState } from 'react';

/** Usa `srcs` para varios videos (se reproducen uno tras otro en bucle) o `src` para uno solo.
    NUEVO: `srcsMovil` = videos solo para pantallas angostas (≤ movilHasta px). Elige UNO u otro al cargar
    (no descarga el que no se usa). `className` permite usar los mismos estilos de otro hero (por defecto 'hv'). */
type Props = {
  src?: string;
  srcs?: string[];
  srcsMovil?: string[];
  movilHasta?: number;
  poster?: string;
  className?: string;
};

/**
 * Video de fondo del hero, en bucle continuo.
 * - Varios videos: al terminar uno pasa al siguiente y, tras el último, vuelve al primero.
 * - iOS: muted + playsinline como ATRIBUTOS antes de play().
 * - Solo se muestra cuando REALMENTE reproduce (no queda un fotograma congelado).
 * - Ahorro de batería / autoplay bloqueado: arranca con el primer toque o clic (scroll NO cuenta en iOS).
 * - Vigilante: si se pausa o el tiempo deja de avanzar (buffer o loop trabado), lo reanuda.
 * - Solo insiste mientras el hero está en pantalla y la pestaña visible.
 */
export default function HeroVideo({ src, srcs, srcsMovil, movilHasta = 860, poster, className = 'hv' }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);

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

  const lista = movil.length ? elegida : base;
  const clave = lista.join('|');

  useEffect(() => {
    const v = ref.current;
    if (!v || lista.length === 0) return;

    setOn(false);                // si cambia la lista (otro ancho de pantalla), vuelve a aparecer con el fundido
    const varios = lista.length > 1;
    let i = 0;

    v.muted = true;
    v.defaultMuted = true;
    v.loop = !varios;            // con varios videos el "loop" lo hace la lista
    v.controls = false;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('x-webkit-airplay', 'deny');

    let vivo = true;
    let visible = true;
    let ultimo = -1;
    let trabado = 0;

    /** Calienta en caché el siguiente video para que el cambio sea casi instantáneo */
    const precargar = (n: number) => {
      if (!varios) return;
      try {
        const pre = document.createElement('video');
        pre.preload = 'auto';
        pre.muted = true;
        pre.src = lista[n];
      } catch { /* sin precarga */ }
    };

    const reproducir = () => {
      if (!vivo || document.hidden || !visible) return;
      if (!v.paused && !v.ended) return;
      if (v.ended) v.currentTime = 0;
      v.muted = true;
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* bloqueado: reintenta el toque o el vigilante */ });
    };

    /** Pasa al siguiente video de la lista (y vuelve al primero tras el último) */
    const siguiente = () => {
      if (!varios) { v.currentTime = 0; reproducir(); return; }
      i = (i + 1) % lista.length;
      ultimo = -1;
      trabado = 0;
      v.src = lista[i];
      v.load();
      reproducir();
      precargar((i + 1) % lista.length);
    };

    /* Gestos válidos para iOS (scroll NO desbloquea la reproducción) */
    const gestos: (keyof DocumentEventMap)[] = ['touchend', 'click', 'keydown'];
    const alGesto = () => reproducir();
    const quitarGestos = () => gestos.forEach((g) => document.removeEventListener(g, alGesto));
    gestos.forEach((g) => document.addEventListener(g, alGesto, { passive: true }));

    const alReproducir = () => { setOn(true); trabado = 0; quitarGestos(); };
    const alTerminar = () => siguiente();
    const alPausar = () => { if (!document.hidden && visible && !v.ended) window.setTimeout(reproducir, 120); };
    const alVolver = () => { if (!document.hidden) reproducir(); };
    const alFallar = () => { if (varios) siguiente(); };   // si un archivo no carga, salta al siguiente

    v.addEventListener('playing', alReproducir);
    v.addEventListener('ended', alTerminar);
    v.addEventListener('pause', alPausar);
    v.addEventListener('error', alFallar);
    v.addEventListener('canplay', reproducir);
    v.addEventListener('loadedmetadata', reproducir);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('pageshow', alVolver);
    window.addEventListener('focus', alVolver);

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) reproducir();
      }, { threshold: 0.05 });
      io.observe(v);
    }

    const vigilante = window.setInterval(() => {
      if (!vivo || document.hidden || !visible) return;
      if (v.paused || v.ended) { reproducir(); return; }
      if (v.currentTime === ultimo && v.readyState >= 2) {
        if (++trabado >= 2) {
          trabado = 0;
          const d = v.duration;
          const alFinal = Number.isFinite(d) && d - v.currentTime < 0.3;
          if (alFinal) { siguiente(); return; }
          v.currentTime = v.currentTime + 0.01;
          reproducir();
        }
      } else {
        trabado = 0;
      }
      ultimo = v.currentTime;
    }, 1500);

    reproducir();
    precargar(1 % lista.length);

    return () => {
      vivo = false;
      window.clearInterval(vigilante);
      io?.disconnect();
      quitarGestos();
      v.removeEventListener('playing', alReproducir);
      v.removeEventListener('ended', alTerminar);
      v.removeEventListener('pause', alPausar);
      v.removeEventListener('error', alFallar);
      v.removeEventListener('canplay', reproducir);
      v.removeEventListener('loadedmetadata', reproducir);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('pageshow', alVolver);
      window.removeEventListener('focus', alVolver);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (lista.length === 0) return null;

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
        key={clave}
        ref={ref}
        className={`${className} hv-ctl${on ? ' on' : ''}`}
        src={lista[0]}
        poster={poster}
        autoPlay
        muted
        loop={lista.length === 1}
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        controlsList="nodownload nofullscreen noremoteplayback"
        aria-hidden="true"
        tabIndex={-1}
      />
    </>
  );
}