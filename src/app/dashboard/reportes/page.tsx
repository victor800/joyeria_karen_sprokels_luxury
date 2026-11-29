// 📁 RUTA: src/app/dashboard/reportes/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import { obtenerResumen } from '@/lib/resumen-dashboard';
import { leerPrendasPublicas } from '@/lib/prendas';
import { estadoAlmacen, generarDemo, leerEventos, resumirAnalitica } from '@/lib/analitica';
import { RANGOS, type Evento, type Rango, type VentasDatos } from '@/lib/analitica-tipos';
import ReportesPanel from './ReportesPanel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reportes y analítica' };

const TZ = 'America/Bogota';
const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Ventas y operación: salen del mismo resumen que usa el panel principal */
async function cargarVentas(): Promise<VentasDatos | null> {
  try {
    const r = await obtenerResumen();
    const k = r.kpis;
    const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()).split('-').map(Number);
    const n = r.semana.length;
    const dia = (i: number) =>
      mayus(new Date(Date.UTC(a, m - 1, d - (n - 1 - i))).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).replace('.', ''));
    return {
      kpis: {
        ventasMes: k.ventasMes, pedidosMes: k.pedidosMes, ticket: k.ticket, ventasHoy: k.ventasHoy, pedidosHoy: k.pedidosHoy,
        activos: k.activos, porDespachar: k.porDespachar, enRuta: k.enRuta, sinAsignar: k.sinAsignar, stockBajo: k.stockBajo,
      },
      semana: r.semana.map((x, i) => ({ f: dia(i), total: x.total })),
      categorias: r.categorias.map((c) => ({ nombre: c.nombre, n: c.n, pct: c.pct })),
      recientes: r.recientes.map((p) => ({ id: p.id, codigo: p.codigo, cliente: p.cliente || '', cuando: p.cuando, estado: p.estado, total: p.total })),
      oro: r.oro ? { k24: r.oro.k24 || 0, k18: r.oro.k18 || 0 } : null,
      fallos: r.fallos,
    };
  } catch {
    return null;
  }
}

/** Id → nombre de cada joya (para poner nombre a los me gusta acumulados). Si no se puede leer, se usa el código. */
async function cargarNombres(): Promise<Record<string, string>> {
  try {
    const crudas = (await leerPrendasPublicas()) as unknown[];
    const m: Record<string, string> = {};
    for (const c of crudas) {
      const o = (c ?? {}) as Record<string, unknown>;
      const id = String(o.id ?? o.ID ?? o.codigo ?? '');
      const nombre = String(o.nombre ?? o.Nombre ?? o.name ?? '');
      if (id && nombre) m[id] = nombre;
    }
    return m;
  } catch {
    return {};
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string; demo?: string }> }) {
  const sp = await searchParams;
  const rango = (RANGOS.some((x) => x.id === sp.r) ? sp.r : '30d') as Rango;
  const demo = sp.demo === '1';

  const [eventos, ventas, nombres] = await Promise.all([
    demo ? Promise.resolve(generarDemo()) : leerEventos().catch(() => [] as Evento[]),
    cargarVentas(),
    cargarNombres(),
  ]);

  return <ReportesPanel a={resumirAnalitica(eventos, rango)} nombres={nombres} ventas={ventas} almacen={estadoAlmacen()} demo={demo} />;
}