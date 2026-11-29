// 📁 RUTA: src/app/t/[slug]/TallerReparacionBloque.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import TallerReparacionForm from './TallerReparacionForm';

const ID = 'reparacion';

/**
 * "Taller de reparación" dentro de la sección del taller.
 * Visualmente es un colapsable: cerrado muestra solo el título; al tocarlo se despliega el formulario.
 * El formulario (TallerReparacionForm) no se toca: sigue montado aunque esté cerrado,
 * así que lo que el cliente ya escribió no se pierde al plegar y desplegar.
 * La solicitud se guarda en la hoja "Personalizados" con id TAL-… (no abre WhatsApp).
 * El slug se toma de la URL /t/[slug]; también se puede pasar por props.
 * (wa se acepta por compatibilidad con page.tsx, pero ya no se usa.)
 */
export default function TallerReparacionBloque({ slug }: { wa?: string; slug?: string }) {
  const params = useParams<{ slug: string }>();
  const tienda = slug ?? (typeof params?.slug === 'string' ? params.slug : '');

  const [abierto, setAbierto] = useState(false);
  const [suelto, setSuelto] = useState(false);   // al terminar de abrir, deja de recortar (así el panel "sticky" sigue funcionando)
  const temp = useRef<number | null>(null);

  const poner = useCallback((v: boolean) => {
    if (temp.current) window.clearTimeout(temp.current);
    setAbierto(v);
    if (v) temp.current = window.setTimeout(() => setSuelto(true), 380);
    else setSuelto(false);
  }, []);

  // Se abre sola si llegan por el enlace #reparacion o desde el botón "taller" del catálogo
  useEffect(() => {
    const porHash = () => { if (window.location.hash === `#${ID}`) poner(true); };
    const porVista = (e: Event) => { if ((e as CustomEvent<string>).detail === 'taller') poner(true); };
    porHash();
    window.addEventListener('hashchange', porHash);
    window.addEventListener('mw-vista', porVista);
    return () => {
      window.removeEventListener('hashchange', porHash);
      window.removeEventListener('mw-vista', porVista);
      if (temp.current) window.clearTimeout(temp.current);
    };
  }, [poner]);

  return (
    <div className="mw-gris">
      <style>{`
        .mw .mw-dark.rp-sec { padding: 26px 0; transition: padding .35s ease; }
        .mw .mw-dark.rp-sec.abierto { padding: 44px 0 70px; }

        .rp-tit { margin: 0; font-size: inherit; }
        .rp-h { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 68px; padding: 14px 20px; border-radius: 16px; cursor: pointer; text-align: left; font: inherit; color: #f4efdc;
          background: linear-gradient(135deg, #0b4a2e, #06241a); border: 1px solid rgba(224,183,63,.4); box-shadow: 0 8px 22px rgba(3,12,8,.18); transition: border-color .2s, box-shadow .2s; -webkit-tap-highlight-color: transparent; }
        .rp-h:hover { border-color: rgba(240,214,128,.75); box-shadow: 0 10px 26px rgba(3,12,8,.26); }
        .rp-h:focus-visible { outline: 2px solid #e0b73f; outline-offset: 3px; }
        .rp-h > span { font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: clamp(21px, 3.4vw, 27px); line-height: 1.2; letter-spacing: .01em; }
        .rp-chev { flex: 0 0 auto; width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; color: #e0b73f; border: 1px solid rgba(224,183,63,.5); background: rgba(3,12,8,.35); transition: transform .25s ease, background .2s; }
        .rp-h:hover .rp-chev { background: rgba(224,183,63,.14); }
        .rp-h[aria-expanded="true"] .rp-chev { transform: rotate(180deg); }

        .rp-b { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .35s ease; }
        .rp-b[data-open="true"] { grid-template-rows: 1fr; }
        .rp-in { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear .35s; }
        .rp-b[data-open="true"] .rp-in { visibility: visible; transition-delay: 0s; }
        .rp-in.suelto { overflow: visible; }
        .rp-pad { padding-top: 18px; }

        /* El título ya está en la cabecera del colapsable: dentro de la tarjeta oscura solo queda la descripción */
        .rp-in .tr-tit { display: none; }
        .rp-in .tr-sub { margin: 0; }

        @media (max-width: 600px) {
          .mw .mw-dark.rp-sec { padding: 20px 0; }
          .mw .mw-dark.rp-sec.abierto { padding: 34px 0 44px; }
          .rp-h { min-height: 62px; padding: 12px 16px; border-radius: 14px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mw .mw-dark.rp-sec, .rp-b, .rp-in, .rp-chev { transition: none; }
        }
      `}</style>

      <section className={`mw-sec mw-dark rp-sec${abierto ? ' abierto' : ''}`} id={ID} aria-label="Taller de reparación">
        <div className="mw-wrap">
          <h3 className="rp-tit">
            <button type="button" className="rp-h" aria-expanded={abierto} aria-controls="reparacion-cuerpo" onClick={() => poner(!abierto)}>
              <span>Taller de reparación</span>
              <i className="rp-chev" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
              </i>
            </button>
          </h3>

          <div className="rp-b" id="reparacion-cuerpo" data-open={abierto} role="region" aria-label="Formulario del taller de reparación">
            <div className={`rp-in${suelto ? ' suelto' : ''}`}>
              <div className="rp-pad">
                <TallerReparacionForm slug={tienda} />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}