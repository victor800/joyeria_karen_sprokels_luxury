// 📁 RUTA: src/app/t/[slug]/ColeccionPrivadaPromos.tsx   (ARCHIVO NUEVO)
// Puente entre page.tsx (servidor) y ColeccionPrivada (cliente):
// convierte las promociones activas en "beneficios" y, al reservar, guarda el cupón que lee el carrito.
'use client';

import { useState } from 'react';
import ColeccionPrivada, { type Beneficio } from './ColeccionPrivada';
import type { PromoP } from './PromocionesPublicas';

const LS_CUPON = 'mw-cupon';       // mismo nombre que usa CatalogoPublico.tsx
const EV_CARRITO = 'mw-carrito';   // evento que hace que el carrito relea el cupón

export default function ColeccionPrivadaPromos({ promos, logo }: { promos: PromoP[]; logo?: string }) {
  const [aviso, setAviso] = useState('');

  const beneficios: Beneficio[] = promos.map((p) => ({
    id: p.id,
    titulo: p.nombre,
    etiqueta: 'Invitación',
    descripcion: p.descripcion,
    tipo: p.tipo,                       // 'porcentaje' | 'monto'
    monto: p.valor,
    imagen: p.fotoUrl || logo || '',
    validoHasta: p.hasta,               // ya viene como "YYYY-MM-DD"
    codigo: p.codigo,
    condiciones: [
      p.restantes !== null ? `Quedan ${p.restantes} usos disponibles.` : '',
      'Se aplica sobre el subtotal de tus joyas en el carrito.',
    ].filter(Boolean),
  }));

  const reservar = (b: Beneficio) => {
    const p = promos.find((x) => x.id === b.id);
    if (!p) return;
    try {
      localStorage.setItem(
        LS_CUPON,
        JSON.stringify({ codigo: p.codigo, nombre: p.nombre, tipo: p.tipo, valor: p.valor, hasta: p.hasta }),
      );
    } catch { /* modo privado: sin almacenamiento */ }
    window.dispatchEvent(new Event(EV_CARRITO));
    setAviso(`Beneficio ${p.codigo} reservado`);
    window.setTimeout(() => setAviso(''), 2200);
  };

  return (
    <div
      id="promociones"
      style={{
        scrollMarginTop: 68,
        borderTop: '1px solid rgba(224,183,63,.3)',
        background:
          'radial-gradient(ellipse 70% 60% at 50% 0%, rgba(20,100,64,.35), transparent 70%), linear-gradient(180deg, #04130d, #020805)',
      }}
    >
      <ColeccionPrivada beneficios={beneficios} onReservar={reservar} />
      {aviso && (
        <div
          role="status"
          style={{
            position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 1020,
            background: '#14201a', color: '#fff', fontSize: 13, padding: '9px 16px', borderRadius: 999,
          }}
        >
          {aviso}
        </div>
      )}
    </div>
  );
}