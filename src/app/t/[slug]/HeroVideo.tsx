// 📁 RUTA: src/app/t/[slug]/HeroVideo.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useEffect, useRef, useState } from 'react';

/** `src` = un video · `srcs` = varios, uno tras otro · `srcsMovil` = videos para pantallas ≤ movilHasta px.
    En celular (srcsMovil) se usa SOLO el primero. `className` = estilos del hero (por defecto 'hv'). */
type Props = {
  src?: string;
  srcs?: string[];
  srcsMovil?: string[];
  movilHasta?: number;
  poster?: string;
  className?: string;
  /** Duración del fundido de entrada (ms) */
  fundidoMs?: number;
};
type Conexion = { saveData?: boolean; effectiveType?: string };

/**
 * Video de fondo del hero, liviano:
 * - Un solo <video>: nunca hay dos decodificándose ni descargándose a la vez.
 * - Se descarga después de que carga la página.
 * - Si se queda en buffer NO se fuerza ni se salta: el navegador continúa solo (eso causaba los cortes).
 * - Se pausa fuera de pantalla o con la pestaña oculta.
 * - Autoplay bloqueado (ahorro de batería en iOS): arranca con el primer toque o clic.
 */
export default function HeroVideo({ src, srcs, srcsMovil, movilHasta = 860, poster, className = 'hv', fundidoMs = 600 }: Props) {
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
    let listo = false;
    let enPantalla = true;
    let espera: number | undefined;

    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');

    const reproducir = () => {
      if (!listo || !enPantalla || document.hidden || !v.paused) return;
      v.play().catch(() => { /* bloqueado: se reintenta con el primer toque */ });
    };

    const poner = (n: number) => {
      i = n % lista.length;
      v.loop = lista.length === 1;
      v.src = lista[i];
      reproducir();
    };

    const cargar = () => {
      lista = ((mq.matches && claveMovil) || claveBase).split('|');
      listo = true;
      setVisible(false);
      poner(0);
    };

    const alReproducir = () => setVisible(true);
    const alTerminar = () => { if (lista.length > 1) poner(i + 1); };
    const alCambiarPantalla = () => { if (listo && claveMovil) cargar(); };
    const alCambiarPestana = () => { if (document.hidden) v.pause(); else reproducir(); };
    const programar = () => { espera = window.setTimeout(cargar, 300); };

    const io = new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      if (enPantalla) reproducir(); else v.pause();
    }, { threshold: 0.05 });
    io.observe(v);

    v.addEventListener('playing', alReproducir);
    v.addEventListener('ended', alTerminar);
    v.addEventListener('canplay', reproducir);
    mq.addEventListener('change', alCambiarPantalla);
    document.addEventListener('visibilitychange', alCambiarPestana);
    document.addEventListener('touchend', reproducir, { passive: true });
    document.addEventListener('click', reproducir);
    window.addEventListener('pageshow', reproducir);

    if (document.readyState === 'complete') programar();
    else window.addEventListener('load', programar, { once: true });

    return () => {
      window.clearTimeout(espera);
      io.disconnect();
      v.removeEventListener('playing', alReproducir);
      v.removeEventListener('ended', alTerminar);
      v.removeEventListener('canplay', reproducir);
      mq.removeEventListener('change', alCambiarPantalla);
      document.removeEventListener('visibilitychange', alCambiarPestana);
      document.removeEventListener('touchend', reproducir);
      document.removeEventListener('click', reproducir);
      window.removeEventListener('pageshow', reproducir);
      window.removeEventListener('load', programar);
      v.pause();
    };
  }, [claveBase, claveMovil, movilHasta]);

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