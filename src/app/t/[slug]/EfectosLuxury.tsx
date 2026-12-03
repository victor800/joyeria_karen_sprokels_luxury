// 📁 RUTA: src/app/t/[slug]/EfectosLuxury.tsx   (ARCHIVO NUEVO)
// 1) Terciopelo /terciopelo2.webp desde "Taller de joyería" hasta el pie (reemplaza vino y zafiro).
// 2) Cards: entrada 3D al hacer scroll, brillo dorado, inclinación con el mouse (web) y apiladas (móvil).
// 3) Barra dorada de progreso y bloque "Nuestro compromiso" con iconos lucide.
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, Crown, MapPin, SearchCheck, ShieldCheck, type LucideIcon } from 'lucide-react';

const FOTO = '/terciopelo2.webp';
const CARDS = '.mw-paso, .mw-rep-info, .mw-rep-srv, .mw-rep-s, .mw-b, .lx-card';

const COMPROMISOS: { Icono: LucideIcon; titulo: string; texto: string }[] = [
  { Icono: BadgeCheck, titulo: 'Oro certificado', texto: 'Piezas auténticas, elaboradas con dedicación.' },
  { Icono: ShieldCheck, titulo: 'Garantía de por vida', texto: 'Respaldo en cada joya.' },
  { Icono: SearchCheck, titulo: 'Diagnóstico sin costo', texto: 'Precio confirmado antes de empezar la reparación.' },
  { Icono: MapPin, titulo: 'Tienda física', texto: 'C.C. San Andresito Principal, local 310.' },
];

export default function EfectosLuxury() {
  const [destino, setDestino] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const limpiezas: (() => void)[] = [];

    const iniciar = window.setTimeout(() => {
      const raiz = document.querySelector<HTMLElement>('.mw');
      if (!raiz) return;

      /* ── Bloque "Nuestro compromiso": va justo antes del banner ── */
      const banner = raiz.querySelector<HTMLElement>(':scope > .mw-ban');
      if (banner) {
        const caja = document.createElement('div');
        caja.className = 'lx-slot';
        banner.before(caja);
        setDestino(caja);
        limpiezas.push(() => { setDestino(null); caja.remove(); });
      }

      /* ── Terciopelo: todas las secciones desde #atelier hasta antes del pie ── */
      let el = raiz.querySelector<HTMLElement>(':scope > #atelier');
      const secciones: HTMLElement[] = [];
      while (el && !el.classList.contains('mw-pie')) {
        // Se omiten estilos, ventanas emergentes y elementos flotantes
        const pos = getComputedStyle(el).position;
        if (!['STYLE', 'SCRIPT'].includes(el.tagName) && pos !== 'fixed' && !el.hasAttribute('popover') && el.offsetHeight > 120) {
          secciones.push(el);
        }
        el = el.nextElementSibling as HTMLElement | null;
      }

      secciones.forEach((s) => {
        s.style.contentVisibility = 'visible';
        const cs = getComputedStyle(s);
        s.style.setProperty('--lx-pt', cs.paddingTop);
        s.style.setProperty('--lx-pl', cs.paddingLeft);
        s.style.setProperty('--lx-pr', cs.paddingRight);
        s.classList.add('lx-tela');

        // Quita el color de los bloques internos de ancho completo (no toca las cards redondeadas)
        const ancho = s.offsetWidth;
        s.querySelectorAll<HTMLElement>('section, div').forEach((h) => {
          const e = getComputedStyle(h);
          const conColor = e.backgroundImage !== 'none' || e.backgroundColor !== 'rgba(0, 0, 0, 0)';
          if (conColor && e.position !== 'fixed' && parseFloat(e.borderTopLeftRadius) === 0 &&
              h.offsetWidth >= ancho * 0.96 && h.offsetHeight > 240) {
            h.style.background = 'transparent';
          }
        });

        const fondo = document.createElement('div');
        fondo.className = 'lx-fondo';
        fondo.setAttribute('aria-hidden', 'true');
        s.prepend(fondo);
        limpiezas.push(() => { fondo.remove(); s.classList.remove('lx-tela'); });
      });

      /* ── Entrada de las cards al hacer scroll ── */
      const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cards = Array.from(raiz.querySelectorAll<HTMLElement>(CARDS));
      if (!quieto && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver((entradas) => {
          entradas.forEach((x) => {
            if (!x.isIntersecting) return;
            const card = x.target as HTMLElement;
            card.classList.add('lx-entrada');
            io.unobserve(card);
          });
        }, { threshold: 0.2 });
        cards.forEach((c) => io.observe(c));
        limpiezas.push(() => { io.disconnect(); });
      } else {
        cards.forEach((c) => c.classList.add('lx-entrada'));
      }
    }, 100);

    limpiezas.push(() => { window.clearTimeout(iniciar); });

    return () => { limpiezas.forEach((f) => f()); };
  }, []);

  return destino ? createPortal(
    <div className="lx-compromiso">
      <h2>Nuestro compromiso</h2>
      <div className="lx-grid">
        {COMPROMISOS.map(({ Icono, titulo, texto }) => (
          <div key={titulo} className="lx-item">
            <Icono className="lx-icono" />
            <h3>{titulo}</h3>
            <p>{texto}</p>
          </div>
        ))}
      </div>
    </div>,
    destino
  ) : null;
}