// 📁 RUTA: src/app/t/[slug]/TallerReparacionBloque.tsx
'use client';

import { useParams } from 'next/navigation';
import TallerReparacionForm from './TallerReparacionForm';

/**
 * "Taller de reparación" dentro de la sección del taller.
 * La solicitud se guarda en la hoja "Personalizados" con id TAL-… (no abre WhatsApp).
 * El slug se toma de la URL /t/[slug]; también se puede pasar por props.
 * (wa se acepta por compatibilidad con page.tsx, pero ya no se usa.)
 */
export default function TallerReparacionBloque({ slug }: { wa?: string; slug?: string }) {
  const params = useParams<{ slug: string }>();
  const tienda = slug ?? (typeof params?.slug === 'string' ? params.slug : '');

  return (
    <div className="mw-gris">
      <section className="mw-sec mw-dark" id="reparacion" aria-label="Taller de reparación">
        <div className="mw-wrap">
          <TallerReparacionForm slug={tienda} />
        </div>
      </section>
    </div>
  );
}