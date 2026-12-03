// 📁 RUTA: src/app/t/[slug]/HeroVideo.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useEffect, useRef, useState } from 'react';

/** `src` = un video · `srcs` = varios, uno tras otro · `srcsMovil` = opcional, solo si otra sección quiere un video distinto en celular.
    `velocidad`: 1 = normal, 0.75 = más lento. */
type Props = {
  src?: string;
  srcs?: string[];
  srcsMovil?: string[];
  movilHasta?: number;
  poster?: string;
  className?: string;
  fundidoMs?: number;
  velocidad?: number;
};
type Conexion = { saveData?: boolean; effectiveType?: string };

/**
 * Video de fondo liviano y continuo:
 * - Un solo <video>, con loop nativo.
 * - Se descarga después de que carga la página.
 * - Si el navegador lo pausa estando a la vista, se reanuda.
 * - Se pausa fuera de pantalla o con la pestaña oculta.
 * - Si el autoplay está bloqueado (ahorro de batería), arranca con el primer toque.
 */
export default function HeroVideo({
  src, srcs, srcsMovil, movilHasta = 860, poster, className = 'hv', fundidoMs = 600, velocidad = 1,
}: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);

  const claveBase = (srcs?.length ? srcs : src ? [src] : []).filter(Boolean).join('|');
  const claveMovil = (srcsMovil ?? []).filter(Boolean).slice(0, 1).join('|');

  useEffect(() => {
    const v = ref.current;
    if (!v || !claveBase) return;

    const con = (navigator as Navigator & { connection?: Conexion }).connection;
    if (con?.saveData || con?.effectiveType?.includes('2g')) return;

    const mq = window.matchMedia(`(max-width: ${movilHasta}px)`);
    let lista: string[] = [];
    let i = 0;
    let enPantalla = true;
    let espera: number | undefined;
    let reintento: number | undefined;

    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute('muted', '');
    v.setAttribute('webkit-playsinline', '');

    const puede = () => lista.length > 0 && enPantalla && !document.hidden;

    const reproducir = () => {
      if (!puede() || !v.paused) return;
      v.play().catch(() => { /* bloqueado: se reintenta con el primer toque */ });
    };

    const poner = (n: number) => {
      i = n % lista.length;
      v.loop = lista.length === 1;
      v.preload = 'auto';
      v.src = lista[i];
      // Cambiar el src reinicia la velocidad: por eso se fija las dos
      v.defaultPlaybackRate = velocidad;
      v.playbackRate = velocidad;
      reproducir();
    };

    const cargar = () => {
      lista = ((mq.matches && claveMovil) || claveBase).split('|');
      setVisible(false);
      poner(0);
    };

    const quitarToque = () => document.removeEventListener('pointerup', reproducir);
    const alReproducir = () => { setVisible(true); v.playbackRate = velocidad; quitarToque(); };
    const alPausar = () => {
      window.clearTimeout(reintento);
      if (puede() && !v.ended) reintento = window.setTimeout(reproducir, 250);
    };
    const alTerminar = () => { if (lista.length > 1) poner(i + 1); };
    const alCambiarPantalla = () => { if (lista.length && claveMovil) cargar(); };
    const alCambiarPestana = () => { if (document.hidden) v.pause(); else reproducir(); };
    const programar = () => { espera = window.setTimeout(cargar, 200); };

    const io = new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      if (enPantalla) reproducir(); else v.pause();
    });
    io.observe(v);

    v.addEventListener('playing', alReproducir);
    v.addEventListener('pause', alPausar);
    v.addEventListener('ended', alTerminar);
    v.addEventListener('canplay', reproducir);
    mq.addEventListener('change', alCambiarPantalla);
    document.addEventListener('visibilitychange', alCambiarPestana);
    document.addEventListener('pointerup', reproducir, { passive: true });
    window.addEventListener('pageshow', reproducir);

    if (document.readyState === 'complete') programar();
    else window.addEventListener('load', programar, { once: true });

    return () => {
      window.clearTimeout(espera);
      window.clearTimeout(reintento);
      io.disconnect();
      v.removeEventListener('playing', alReproducir);
      v.removeEventListener('pause', alPausar);
      v.removeEventListener('ended', alTerminar);
      v.removeEventListener('canplay', reproducir);
      mq.removeEventListener('change', alCambiarPantalla);
      document.removeEventListener('visibilitychange', alCambiarPestana);
      quitarToque();
      window.removeEventListener('pageshow', reproducir);
      window.removeEventListener('load', programar);
      v.pause();
    };
  }, [claveBase, claveMovil, movilHasta, velocidad]);

  if (!claveBase) return null;

  return (
    <>
      <style>{`
        .hv-ctl::-webkit-media-controls,
        .hv-ctl::-webkit-media-controls-start-playback-button,
        .hv-ctl::-webkit-media-controls-overlay-play-button { display: none !important; -webkit-appearance: none; }
        .hv-ctl { pointer-events: none; -webkit-touch-callout: none; user-select: none; }
      `}</style>
      <video
        ref={ref}
        className={`${className} hv-ctl${visible ? ' on' : ''}`}
        style={{ opacity: visible ? 1 : 0, transition: `opacity ${fundidoMs}ms ease` }}
        poster={poster}
        muted
        playsInline
        preload="none"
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