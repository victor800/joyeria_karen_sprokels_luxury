// 📁 RUTA: src/app/t/[slug]/VideoPerezoso.tsx   (ARCHIVO NUEVO)
// Video que no descarga nada hasta estar cerca de la pantalla, y se pausa al salir de ella.
'use client';

import { useEffect, useRef, useState } from 'react';

export default function VideoPerezoso({ src, poster, label }: { src: string; poster?: string; label?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [cargar, setCargar] = useState(false);
  const [vis, setVis] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!('IntersectionObserver' in window)) { setCargar(true); setVis(true); return; }
    const io = new IntersectionObserver(([e]) => {
      setVis(e.isIntersecting);
      if (e.isIntersecting) setCargar(true);
    }, { rootMargin: '300px' });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !cargar) return;
    if (vis) v.play().catch(() => {}); else v.pause();
  }, [vis, cargar]);

  return (
    <video
      ref={ref}
      src={cargar ? src : undefined}
      poster={poster}
      muted loop playsInline
      preload="none"
      autoPlay={cargar}
      aria-label={label}
    />
  );
}