// 📁 RUTA: src/app/t/[slug]/MenuLogo.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Logo flotante dentro de la cabecera. Al tocarlo despliega el menú en arco, con iconos circulares y un fondo oscuro para que se lea bien.
// YA NO se abre solo: en su lugar aparece un aviso corto ("Toca para acciones rápidas") con una X para cerrarlo.
// El aviso se oculta al abrir el menú o al cerrarlo con la X, y no vuelve a salir en esa visita.
'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { Home, Tag, LayoutGrid, Gem, Store, PenTool, Wrench, Ruler, Coins, Phone, ChevronDown, X } from 'lucide-react';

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

/** Texto del aviso y cuánto tarda en aparecer (milisegundos) */
const TEXTO_AVISO = 'Toca para acciones rápidas';
const AVISO_MS = 1500;
const CLAVE_AVISO = 'ml-aviso-cerrado';

export default function MenuLogo({ logo, nombre, promos, colecciones }: {
  logo: string; nombre: string; promos: boolean; colecciones: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  const lista = ENTRADAS.filter((e) => (e.solo === 'promos' ? promos : e.solo === 'cols' ? colecciones : true));
  const n = lista.length;

  /* Recuerda (solo en esta visita) que el aviso ya se cerró */
  const cerrarAviso = useCallback(() => {
    setAviso(false);
    try { sessionStorage.setItem(CLAVE_AVISO, '1'); } catch { /* sin almacenamiento: no pasa nada */ }
  }, []);

  const cerrar = useCallback(() => setAbierto(false), []);

  const alternar = () => {
    if (abierto) return cerrar();
    cerrarAviso();
    setAbierto(true);
  };

  /* Muestra el aviso un momento después de cargar, salvo que ya lo hayan cerrado */
  useEffect(() => {
    let visto = false;
    try { visto = sessionStorage.getItem(CLAVE_AVISO) === '1'; } catch { /* ignorar */ }
    if (visto) return;
    const id = window.setTimeout(() => setAviso(true), AVISO_MS);
    return () => window.clearTimeout(id);
  }, []);

  /* Con el menú abierto: se cierra al tocar fuera o con Escape */
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) cerrar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [abierto, cerrar]);

  return (
    <div className="ml" ref={raiz} data-abierto={abierto} style={{ '--n': n } as CSSProperties}>
      <style>{`
        /* --n se define en la raíz (style inline) para que --gap pueda usarlo. */
        .ml { position: fixed; z-index: 60; top: 7px; left: max(14px, env(safe-area-inset-left)); --logo: 54px; --ico: 46px; --b: 56px; --sep: 14px;
          --gap: max(calc(var(--ico) + 6px), min(64px, calc((100dvh - 190px) / var(--n)))); }
        .ml-logo { position: relative; display: block; width: var(--logo); height: var(--logo); padding: 0; border: 0; border-radius: 50%; cursor: pointer; background: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
        .ml-img { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; background: #030c08; border: 2px solid #e0b73f;
          box-shadow: 0 0 0 3px rgba(224,183,63,.16), 0 6px 16px rgba(0,0,0,.5), 0 0 18px rgba(224,183,63,.28); }
        .ml-img img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .ml-logo::before { content: ""; position: absolute; inset: -3px; border-radius: 50%; border: 1.5px solid rgba(240,214,128,.7); pointer-events: none; animation: ml-onda 3.4s ease-out infinite; }
        @keyframes ml-onda { 0% { transform: scale(1); opacity: .8; } 70%, 100% { transform: scale(1.3); opacity: 0; } }
        .ml[data-abierto="true"] .ml-logo { transform: scale(1.05); }
        .ml[data-abierto="true"] .ml-logo::before { animation: none; opacity: 0; }
        .ml-chev { position: absolute; right: -2px; bottom: -2px; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 50%; pointer-events: none;
          color: #1a1405; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); box-shadow: 0 3px 10px rgba(0,0,0,.5); transition: transform .35s; }
        .ml[data-abierto="true"] .ml-chev { transform: rotate(180deg); }
        .ml-logo:focus-visible { outline: 2px solid #f0d680; outline-offset: 4px; }

        /* Aviso corto junto al logo, con X para cerrarlo */
        .ml-aviso { position: absolute; left: calc(var(--logo) + 12px); top: 50%; transform: translate(-6px, -50%); display: flex; align-items: center; gap: 4px; margin-top: calc(var(--logo) / -2 + var(--logo) / 2);
          height: 34px; padding: 0 5px 0 13px; border-radius: 999px; white-space: nowrap; opacity: 0; visibility: hidden; pointer-events: none;
          color: #f4efdc; font-size: 12px; font-weight: 500; letter-spacing: .04em;
          background: rgba(6,14,10,.94); border: 1px solid rgba(224,183,63,.6); box-shadow: 0 8px 20px rgba(0,0,0,.5);
          transition: opacity .35s ease, transform .35s ease, visibility 0s linear .35s; }
        .ml-aviso[data-on="true"] { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(0, -50%); transition-delay: 0s; }
        .ml-aviso::before { content: ""; position: absolute; left: -5px; top: 50%; width: 9px; height: 9px; margin-top: -5px; transform: rotate(45deg);
          background: rgba(6,14,10,.94); border-left: 1px solid rgba(224,183,63,.6); border-bottom: 1px solid rgba(224,183,63,.6); }
        .ml-aviso-x { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; cursor: pointer; color: #f0d680; background: transparent; transition: background .2s, color .2s; -webkit-tap-highlight-color: transparent; }
        .ml-aviso-x:hover, .ml-aviso-x:focus-visible { background: #e0b73f; color: #1a1405; outline: none; }

        /* Fondo oscuro al desplegar: así el menú se lee bien sobre cualquier sección (también las claras o blancas) */
        .ml-fondo { position: fixed; top: 0; left: 0; bottom: 0; width: min(80vw, 380px); z-index: -1; pointer-events: none; opacity: 0; transition: opacity .35s ease;
          background: linear-gradient(90deg, rgba(2,8,5,.95) 0%, rgba(2,8,5,.86) 50%, rgba(2,8,5,0) 100%);
          -webkit-backdrop-filter: blur(7px); backdrop-filter: blur(7px);
          -webkit-mask-image: linear-gradient(90deg, #000 55%, transparent 100%); mask-image: linear-gradient(90deg, #000 55%, transparent 100%); }
        .ml-fondo::after { content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 1px; background: linear-gradient(180deg, transparent, rgba(224,183,63,.5), transparent); }
        .ml[data-abierto="true"] .ml-fondo { opacity: 1; }

        /* Menú en arco: cada botón baja y se curva hacia la derecha */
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
          .ml { top: 7px; left: max(12px, env(safe-area-inset-left)); --logo: 44px; --ico: 40px; --b: 34px; --sep: 12px; }
          .ml-it a { max-width: calc(100vw - 24px - var(--b) - var(--ico) - 12px - 76px); }
          .ml-txt { font-size: 10px; letter-spacing: .14em; padding: 4px 9px; }
          .ml-chev { width: 16px; height: 16px; }
          .ml-aviso { height: 32px; font-size: 11.5px; max-width: calc(100vw - 24px - var(--logo) - 12px - 70px); }
        }
        @media (max-height: 560px) {
          .ml { --ico: 34px; --b: 24px; --gap: max(calc(var(--ico) + 4px), min(46px, calc((100dvh - 150px) / var(--n)))); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ml-logo::before { animation: none; display: none; }
          .ml-it, .ml-lista[data-on="true"] .ml-it, .ml-logo, .ml-chev, .ml-fondo, .ml-aviso { transition: none; }
        }
      `}</style>

      <span className="ml-fondo" aria-hidden />

      <button type="button" className="ml-logo" aria-label={abierto ? 'Cerrar el menú' : 'Abrir acciones rápidas'} aria-expanded={abierto} aria-controls="ml-menu" onClick={alternar}>
        <span className="ml-img">
          <Image src={logo} alt={nombre} width={132} height={132} sizes="54px" priority />
        </span>
        <span className="ml-chev"><ChevronDown size={11} strokeWidth={2.8} aria-hidden /></span>
      </button>

      {/* Aviso: solo se ve si el menú está cerrado y la persona no lo ha descartado */}
      <div className="ml-aviso" data-on={aviso && !abierto} role="status">
        <span>{TEXTO_AVISO}</span>
        <button type="button" className="ml-aviso-x" aria-label="Cerrar aviso" tabIndex={aviso && !abierto ? 0 : -1} onClick={cerrarAviso}>
          <X size={14} strokeWidth={2.4} aria-hidden />
        </button>
      </div>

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