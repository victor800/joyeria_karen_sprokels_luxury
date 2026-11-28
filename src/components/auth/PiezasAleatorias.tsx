// 📁 RUTA: src/components/auth/PiezasAleatorias.tsx   (ARCHIVO NUEVO)
'use client';

import { useEffect, useState } from 'react';
import AnilloPiezas from '@/components/auth/AnilloPiezas';

/** Fisher-Yates: mezcla imparcial. */
function mezclar<T>(lista: T[]): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Muestra las piezas en un orden distinto en cada visita (se mezcla en el navegador,
 * así no depende de cuándo se construyó la página).
 * `maximo`: cuántas piezas se muestran a la vez. Súbalo (por ejemplo 99) para mostrar todas.
 */
export default function PiezasAleatorias({
  piezas,
  fijas = [],
  maximo = 12,
}: {
  piezas: string[];
  /** Imágenes que SIEMPRE aparecen (por ejemplo los logos); se mezclan con el resto. */
  fijas?: string[];
  maximo?: number;
}) {
  const [orden, setOrden] = useState<string[] | null>(null);
  const clave = `${fijas.join('|')}#${piezas.join('|')}`;

  useEffect(() => {
    const cupo = Math.max(0, maximo - fijas.length);
    setOrden(mezclar([...fijas, ...mezclar(piezas).slice(0, cupo)]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, maximo]);

  if (!orden || orden.length === 0) return null;
  return <AnilloPiezas piezas={orden} />;
}