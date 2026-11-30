// 📁 RUTA: src/lib/refrescar-tienda.ts   (ARCHIVO NUEVO)
import 'server-only';
import { revalidatePath } from 'next/cache';

/**
 * Limpia la caché de la tienda pública (página + datos leídos al generarla).
 * Llamar después de crear, editar, publicar o borrar un producto de Hans o de Karen.
 * El siguiente visitante ya ve el cambio, sin esperar los 60 s.
 */
export function refrescarTienda() {
  revalidatePath('/t/[slug]', 'page');
}