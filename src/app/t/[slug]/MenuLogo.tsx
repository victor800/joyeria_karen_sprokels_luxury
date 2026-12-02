// 📁 RUTA: src/app/t/[slug]/MenuLogo.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Logo con protagonismo (flotante, arriba a la izquierda). Al tocarlo despliega el menú en arco, con iconos circulares.
// Además se abre solo cada cierto tiempo (y se vuelve a ocultar) para que el cliente sepa que ahí están las pestañas.
// Web y móvil. Se pausa si hay una ventana abierta, si el mouse está encima o si la persona lo abrió a mano.
// CAMBIOS: (1) ARREGLO: --n ahora se define en la raíz (.ml), así --gap sí se calcula y los botones ya NO se apilan.
//          (2) Más separación entre botones y margen respecto al logo y al borde izquierdo.
//          (3) Móvil: el menú queda dentro de la pantalla (los textos se recortan con "…" y nunca llegan al carrito).
'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { Home, Tag, LayoutGrid, Gem, Store, PenTool, Wrench, Ruler, Coins, Phone, ChevronDown } from 'lucide-react';

type Entrada = { id: string; t: string; Icono: typeof Home; solo?: 'promos' | 'cols' };
const ENTRADAS: Entrada[] = [
  { id: 'inicio', t: 'Inicio', Icono: Home },
  { id: 'promociones', t: 'Promociones', Icono: Tag, solo: 'promos' },
  { id: 'categorias', t: 'Colecciones', Icono: LayoutGrid, solo: 'cols' },
  { id: 'catalogo', t: 'Catálogo', Icono: Gem },
  { id: 'hans', t: 'Hans', Icono: Store },
  { id: 'atelier', t: 'Fabricación', Icono: PenTool },
  { id: 'taller', t: 'Reparación', Icono: Wrench },
  { id: 'tallas-bloque', t: 'Tallas', Icono: Ruler },
  { id: 'oro', t: 'Precio del oro', Icono: Coins },
  { id: 'contacto', t: 'Contacto', Icono: Phone },
];

/** Cuándo se abre solo: primera vez, cuánto dura abierto y cada cuánto se repite (milisegundos) */
const PRIMERA_MS = 3000;
const ABIERTO_MS = 5200;
const CADA_MS = 24000;

export default function MenuLogo({ logo, nombre, promos, colecciones }: {
  logo: string; nombre: string; promos: boolean; colecciones: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [fijo, setFijo] = useState(false);          // true = lo abrió la persona: no se cierra solo
  const fijoRef = useRef(false);
  const encima = useRef(false);
  const raiz = useRef<HTMLDivElement>(null);

  const lista = ENTRADAS.filter((e) => (e.solo === 'promos' ? promos : e.solo === 'cols' ? colecciones : true));
  const n = lista.length;

  const cerrar = useCallback(() => {
    fijoRef.current = false;
    setFijo(false);
    setAbierto(false);
  }, []);

  const alternar = () => {
    if (abierto) return cerrar();
    fijoRef.current = true;
    setFijo(true);
    setAbierto(true);
  };

  /* Apertura y cierre automáticos */
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    const ocupado = () =>
      document.hidden || document.body.style.overflow === 'hidden' || fijoRef.current || encima.current;
    const cerrarAuto = () => {
      if (fijoRef.current || encima.current) { id = window.setTimeout(cerrarAuto, 2000); return; }
      setAbierto(false);
      id = window.setTimeout(abrirAuto, CADA_MS);
    };
    const abrirAuto = () => {
      if (ocupado()) { id = window.setTimeout(abrirAuto, 4000); return; }
      setAbierto(true);
      id = window.setTimeout(cerrarAuto, ABIERTO_MS);
    };
    id = window.setTimeout(abrirAuto, PRIMERA_MS);
    return () => window.clearTimeout(id);
  }, []);

  /* Si lo abrió la persona: se cierra al tocar fuera o con Escape */
  useEffect(() => {
    if (!fijo) return;
    const fuera = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) cerrar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [fijo, cerrar]);

  return (
    <div className="ml" ref={raiz} data-abierto={abierto} style={{ '--n': n } as CSSProperties}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') encima.current = true; }}
      onPointerLeave={() => { encima.current = false; }}>
      <style>{`
        /* --n se define en la raíz (style inline) para que --gap pueda usarlo. Antes estaba solo en la lista y por eso los botones se apilaban. */
        .ml { position: fixed; z-index: 60; top: 4px; left: max(14px, env(safe-area-inset-left)); --logo: 66px; --ico: 48px; --b: 56px; --sep: 14px;
          --gap: max(calc(var(--ico) + 6px), min(64px, calc((100dvh - 190px) / var(--n)))); }
        .ml-logo { position: relative; display: block; width: var(--logo); height: var(--logo); padding: 0; border: 0; border-radius: 50%; cursor: pointer; background: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
        .ml-img { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; background: #030c08; border: 2px solid #e0b73f;
          box-shadow: 0 0 0 5px rgba(224,183,63,.16), 0 10px 26px rgba(0,0,0,.55), 0 0 30px rgba(224,183,63,.32); }
        .ml-img img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .ml-logo::before { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 1.5px solid rgba(240,214,128,.7); pointer-events: none; animation: ml-onda 3.4s ease-out infinite; }
        @keyframes ml-onda { 0% { transform: scale(1); opacity: .8; } 70%, 100% { transform: scale(1.5); opacity: 0; } }
        .ml[data-abierto="true"] .ml-logo { transform: scale(1.05); }
        .ml[data-abierto="true"] .ml-logo::before { animation: none; opacity: 0; }
        .ml-chev { position: absolute; right: -3px; bottom: -3px; width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%; pointer-events: none;
          color: #1a1405; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); box-shadow: 0 3px 10px rgba(0,0,0,.5); transition: transform .35s; }
        .ml[data-abierto="true"] .ml-chev { transform: rotate(180deg); }
        .ml-logo:focus-visible { outline: 2px solid #f0d680; outline-offset: 4px; }

        /* Menú en arco: cada botón baja y se curva hacia la derecha (como un semicírculo) */
        .ml-lista { position: absolute; left: calc((var(--logo) - var(--ico)) / 2); top: calc(var(--logo) + var(--sep)); width: 0; height: 0; margin: 0; padding: 0; list-style: none; }
        .ml-it { position: absolute; left: 0; top: calc(var(--i) * var(--gap)); visibility: hidden; opacity: 0; pointer-events: none;
          transform: translate(calc(var(--x) * var(--b) - 18px), -16px) scale(.55);
          transition: transform .35s ease, opacity .25s ease, visibility 0s linear .4s; }
        .ml-lista[data-on="true"] .ml-it { visibility: visible; opacity: 1; pointer-events: auto; transform: translate(calc(var(--x) * var(--b)), 0) scale(1);
          transition: transform .5s cubic-bezier(.2,.8,.2,1) calc(var(--i) * 40ms), opacity .3s ease calc(var(--i) * 40ms), visibility 0s; }
        .ml-it a { display: flex; align-items: center; gap: 12px; color: #f4efdc; text-decoration: none; -webkit-tap-highlight-color: transparent; }
        .ml-ico { flex: 0 0 auto; width: var(--ico); height: var(--ico); display: grid; place-items: center; border-radius: 50%; color: #f0d680;
          background: rgba(6,14,10,.9); border: 1px solid rgba(224,183,63,.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
          box-shadow: 0 8px 20px rgba(0,0,0,.5); transition: background .25s, color .25s, transform .25s; }
        .ml-txt { padding: 5px 11px; border-radius: 999px; white-space: nowrap; font-size: 11px; font-weight: 500; letter-spacing: .2em; text-transform: uppercase;
          background: rgba(3,12,8,.62); text-shadow: 0 2px 10px rgba(0,0,0,.8); transition: color .25s; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
        .ml-it a:hover .ml-ico, .ml-it a:focus-visible .ml-ico { background: #e0b73f; color: #1a1405; transform: scale(1.08); }
        .ml-it a:hover .ml-txt, .ml-it a:focus-visible .ml-txt { color: #f0d680; }
        .ml-it a:focus-visible { outline: none; }

        /* Móvil: todo queda DENTRO de la pantalla y lejos del carrito (arriba a la derecha) */
        @media (max-width: 600px) {
          .ml { top: 3px; left: max(12px, env(safe-area-inset-left)); --logo: 52px; --ico: 42px; --b: 34px; --sep: 12px; }
          .ml-it a { max-width: calc(100vw - 24px - var(--b) - var(--ico) - 12px - 76px); }
          .ml-txt { font-size: 10px; letter-spacing: .14em; padding: 4px 9px; }
          .ml-chev { width: 19px; height: 19px; }
        }
        @media (max-height: 560px) {
          .ml { --ico: 34px; --b: 24px; --gap: max(calc(var(--ico) + 4px), min(46px, calc((100dvh - 150px) / var(--n)))); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ml-logo::before { animation: none; display: none; }
          .ml-it, .ml-lista[data-on="true"] .ml-it, .ml-logo, .ml-chev { transition: none; }
        }
      `}</style>

      <button type="button" className="ml-logo" aria-label={abierto ? 'Cerrar el menú' : 'Abrir el menú'} aria-expanded={abierto} aria-controls="ml-menu" onClick={alternar}>
        <span className="ml-img">
          <Image src={logo} alt={nombre} width={132} height={132} sizes="66px" priority />
        </span>
        <span className="ml-chev"><ChevronDown size={13} strokeWidth={2.8} aria-hidden /></span>
      </button>

      <ul id="ml-menu" className="ml-lista" data-on={abierto}>
        {lista.map((e, i) => {
          const Icono = e.Icono;
          const t = n > 1 ? i / (n - 1) : 0;
          return (
            <li key={e.id} className="ml-it" style={{ '--i': i, '--x': +Math.sin(Math.PI * t).toFixed(3) } as CSSProperties}>
              <a href={`#${e.id}`} tabIndex={abierto ? 0 : -1} onClick={cerrar}>
                <span className="ml-ico"><Icono size={20} strokeWidth={1.7} aria-hidden /></span>
                <span className="ml-txt">{e.t}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}