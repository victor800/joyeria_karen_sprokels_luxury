// 📁 RUTA: src/lib/SelectorTiendas.tsx   (ARCHIVO NUEVO)
// Reemplaza el <select> de "Todas las tiendas": ventana centrada en computador y hoja inferior en celular.
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, Store, X } from 'lucide-react';

export type OpcionTienda = { valor: string; etiqueta: string };

type Props = {
  opciones: OpcionTienda[];     // solo las tiendas, sin "Todas"
  value: string;
  onChange: (valor: string) => void;
  valorTodas?: string;          // el valor que su filtro usa para "todas"
};

const limpiar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function SelectorTiendas({ opciones, value, onChange, valorTodas = '' }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');

  const todas: OpcionTienda = { valor: valorTodas, etiqueta: 'Todas las tiendas' };
  const actual = opciones.find((o) => o.valor === value) ?? todas;
  const lista = [todas, ...opciones].filter((o) => limpiar(o.etiqueta).includes(limpiar(busca.trim())));

  const cerrar = () => { setAbierto(false); setBusca(''); };

  useEffect(() => {
    if (!abierto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); setBusca(''); } };
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <>
      <style>{`
        .st-btn { display: inline-flex; align-items: center; gap: 10px; min-height: 46px; max-width: 100%; padding: 0 16px; border-radius: 14px; cursor: pointer; font: 600 14px/1.2 system-ui, sans-serif; color: #f4efdc; background: #0b2418; border: 1px solid rgba(240,214,128,.45); }
        .st-btn span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
        .st-btn svg { flex: 0 0 auto; color: #f0d680; }
        .st-fondo { position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
        .st-caja { display: flex; flex-direction: column; gap: 12px; width: min(420px, 100%); max-height: min(560px, 90dvh); padding: 18px; border-radius: 24px; color: #f4efdc; background: linear-gradient(165deg, #11301f, #06180f); border: 1px solid rgba(240,214,128,.4); box-shadow: 0 30px 80px rgba(0,0,0,.6); animation: st-sube .25s ease both; }
        @keyframes st-sube { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
        .st-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .st-cab b { font-size: 17px; }
        .st-x { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 50%; cursor: pointer; color: #f0d680; background: rgba(255,255,255,.07); }
        .st-busca { display: flex; align-items: center; gap: 8px; padding: 0 14px; border-radius: 12px; color: #9fb1a5; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); }
        .st-busca input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; font-size: 16px; color: #f4efdc; background: transparent; }
        .st-busca:focus-within { border-color: #e0b73f; }
        .st-lista { display: flex; flex-direction: column; gap: 7px; min-height: 0; overflow-y: auto; }
        .st-op { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 14px; border-radius: 14px; cursor: pointer; text-align: left; font: 600 14px/1.3 system-ui, sans-serif; color: #e7eee9; background: rgba(255,255,255,.045); border: 1px solid transparent; }
        .st-op:hover { border-color: rgba(240,214,128,.5); }
        .st-op i { flex: 0 0 38px; height: 38px; display: grid; place-items: center; border-radius: 11px; color: #f0d680; background: rgba(224,183,63,.14); }
        .st-op span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
        .st-op[aria-pressed="true"] { color: #f0d680; border-color: #e0b73f; background: rgba(224,183,63,.12); }
        .st-nada { margin: 0; padding: 20px; text-align: center; font-size: 13px; color: #9fb1a5; }
        @media (max-width: 600px) {
          .st-btn { width: 100%; }
          .st-fondo { align-items: flex-end; padding: 0; }
          .st-caja { width: 100%; max-height: 82dvh; border-radius: 24px 24px 0 0; padding-bottom: calc(18px + env(safe-area-inset-bottom)); }
        }
        @media (prefers-reduced-motion: reduce) { .st-caja { animation: none; } }
      `}</style>

      <button type="button" className="st-btn" aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(true)}>
        <Store size={18} aria-hidden />
        <span>{actual.etiqueta}</span>
        <ChevronDown size={17} aria-hidden />
      </button>

      {abierto && createPortal(
        <div className="st-fondo" onClick={cerrar}>
          <div className="st-caja" role="dialog" aria-modal="true" aria-label="Elegir tienda" onClick={(e) => e.stopPropagation()}>
            <div className="st-cab">
              <b>Elegir tienda</b>
              <button type="button" className="st-x" aria-label="Cerrar" onClick={cerrar}><X size={18} aria-hidden /></button>
            </div>

            {opciones.length > 5 && (
              <label className="st-busca">
                <Search size={17} aria-hidden />
                <input value={busca} placeholder="Buscar tienda…" aria-label="Buscar tienda" onChange={(e) => setBusca(e.target.value)} />
              </label>
            )}

            <div className="st-lista">
              {lista.map((o) => (
                <button key={o.valor} type="button" className="st-op" aria-pressed={o.valor === actual.valor}
                  onClick={() => { onChange(o.valor); cerrar(); }}>
                  <i><Store size={18} aria-hidden /></i>
                  <span>{o.etiqueta}</span>
                  {o.valor === actual.valor && <Check size={18} aria-hidden />}
                </button>
              ))}
              {lista.length === 0 && <p className="st-nada">No hay tiendas con ese nombre.</p>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}