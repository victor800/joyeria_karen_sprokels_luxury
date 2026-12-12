// 📁 RUTA: src/app/dashboard/configuracion/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import { leerConfigFresca, urlTienda, origenSitio } from '@/lib/configuracion';
import ConfiguracionForm from './ConfiguracionForm';

export const dynamic = 'force-dynamic';

export default async function Page() {
  // Lectura directa a Google: siempre muestra lo último guardado (p18n, p18i, etc.)
  const cfg = await leerConfigFresca();
  const inicial = { ...cfg, url_tienda: urlTienda(origenSitio(), cfg.slug) };
  return <ConfiguracionForm inicial={inicial} />;
}