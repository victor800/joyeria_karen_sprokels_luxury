// 📁 RUTA: src/app/t/[slug]/EfectosLuxury.tsx   (REEMPLAZA TODO EL ARCHIVO)
// 1) Terciopelo /terciopelo2.webp desde "Taller de joyería" hasta el pie (reemplaza vino y zafiro).
// 2) Cards: entrada 3D al hacer scroll, brillo dorado, inclinación con el mouse (web) y apiladas (móvil).
// (El bloque "Nuestro compromiso" se quitó: ahora lo pinta CompromisoSeccion.tsx)
'use client';

import { useEffect } from 'react';

const CARDS = '.mw-paso, .mw-rep-info, .mw-rep-srv, .mw-rep-s, .mw-b, .lx-card';

export default function EfectosLuxury() {
  useEffect(() => {
    const limpiezas: (() => void)[] = [];

    const iniciar = window.setTimeout(() => {
      const raiz = document.querySelector<HTMLElement>('.mw');
      if (!raiz) return;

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

  return null;
}