// 📁 RUTA: src/components/dashboard/ReintentarLectura.tsx   (ARCHIVO NUEVO)
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Se dibuja solo cuando la lectura falló: vuelve a pedir la página en unos segundos. */
export default function ReintentarLectura({ segundos = 5 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.refresh(), segundos * 1000);
    return () => clearTimeout(t);
  }, [router, segundos]);
  return null;
}