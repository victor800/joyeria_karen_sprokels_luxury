// 📁 RUTA: src/lib/contadores.ts   (REEMPLAZA TODO EL ARCHIVO)
import 'server-only';
import { listarPrendas } from './prendas';
import { listarInventario } from './inventario';
import { listar as listarDomiciliarios } from './domiciliarios-store';
import { listar as listarClientes } from './clientes-store';
import { listarHans } from './hans';
import { joyeriaActual } from './joyeria';
import { leerPedidos } from './pedidos';
import { listarPersonalizados } from './personalizados';
import { listarApartados } from './apartados';
import { listar as listarPromociones } from './promociones-store';
import { listarProveedores, listarCompras } from './proveedores-store';

/** Fecha de hoy en Colombia (AAAA-MM-DD), para comparar con desde/hasta */
const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

/**
 * Números que aparecen en los círculos del menú lateral.
 * Para sumar uno nuevo agrega una línea aquí: clave → función que devuelve la cantidad.
 * Esa misma clave se pone en el ítem del menú: contador: 'clave'.
 */
const FUENTES: Record<string, () => Promise<number>> = {
  prendas: async () => (await listarPrendas()).length,
  hans: async () => (await listarHans()).length,
  inventario: async () => (await listarInventario()).length,
  domiciliarios: async () => (await listarDomiciliarios()).length,
  clientes: async () => (await listarClientes()).length,

  // Proveedores activos. Para contar TODOS: return lista.length;
  proveedores: async () => (await listarProveedores()).filter((p) => p.estado === 'activo').length,

  // Compras a proveedores con saldo por pagar (pendientes o con abono parcial; las anuladas no cuentan).
  // Si prefieres que el círculo del menú muestre esto, usa contador: 'proveedoresPorPagar'.
  proveedoresPorPagar: async () =>
    (await listarCompras()).filter((c) => c.estado === 'pendiente' || c.estado === 'parcial').length,

  // Compras vencidas (con saldo y fecha de vencimiento anterior a hoy).
  // Útil si quieres un círculo de alerta: contador: 'proveedoresVencidas'.
  proveedoresVencidas: async () => {
    const hoy = hoyBogota();
    return (await listarCompras()).filter(
      (c) => (c.estado === 'pendiente' || c.estado === 'parcial') && !!c.vence && c.vence < hoy,
    ).length;
  },

  // Pedidos activos: todos menos entregados/cancelados (columna Estado = índice 5).
  // Para contar TODOS: return filas.length;
  pedidos: async () => {
    const filas = await leerPedidos(await joyeriaActual());
    return filas.filter((f) => {
      const c = f[5];
      const e = (typeof c === 'string' ? c : c?.chip ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return !/entregad|complet|cancel|anulad/.test(e);
    }).length;
  },

  // Personalizados + taller: todo lo que no se ha entregado.
  // Para contar solo los que nadie ha revisado: p.estado === 'nuevo'
  personalizados: async () =>
    (await listarPersonalizados()).filter((p) => (p.estado || 'nuevo') !== 'entregado').length,

  // Apartados vigentes: solicitados (sin abono aún) + activos (ya separados).
  apartados: async () =>
    (await listarApartados()).filter((a) => a.estado === 'solicitado' || a.estado === 'activo').length,

  // Promociones vigentes hoy: activas, dentro de las fechas y con usos disponibles (usosMax 0 = ilimitado).
  promociones: async () => {
    const hoy = hoyBogota();
    return (await listarPromociones()).filter(
      (p) =>
        p.activa &&
        (!p.desde || p.desde <= hoy) &&
        (!p.hasta || p.hasta >= hoy) &&
        (p.usosMax === 0 || p.usos < p.usosMax),
    ).length;
  },
};

let cache: { t: number; datos: Record<string, number> } | null = null;

/** Caché de 8 s: aunque haya varias pestañas abiertas, Google Sheets se consulta poco */
export async function leerContadores(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.t < 8000) return cache.datos;

  const claves = Object.keys(FUENTES);
  const res = await Promise.allSettled(claves.map((k) => FUENTES[k]()));

  // Si una fuente falla, conserva su último valor y no tumba a las demás
  const datos: Record<string, number> = { ...(cache?.datos ?? {}) };
  res.forEach((r, i) => {
    if (r.status === 'fulfilled') datos[claves[i]] = Math.max(0, Number(r.value) || 0);
  });

  cache = { t: Date.now(), datos };
  return datos;
}