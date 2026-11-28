// 📁 RUTA: src/app/dashboard/reporte/page.tsx   (ARCHIVO NUEVO)
import Link from 'next/link';
import { MARCA } from '@/lib/marca';
import { cop } from '@/lib/datos-dashboard';
import { obtenerResumen } from '@/lib/resumen-dashboard';
import Image from 'next/image';
import { BotonImprimir } from '@/components/dashboard/ReporteCliente';
import './reporte.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: `Reporte mensual · ${MARCA.nombre}` };

const TZ = 'America/Bogota';
const ESTADO: Record<string, string> = {
  nuevo: 'Nuevo',
  recibido: 'Recibido',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
const dinero = (n: number) => (n > 0 ? cop(n) : '$0');
const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default async function Reporte() {
  const r = await obtenerResumen();
  const k = r.kpis;

  const ahora = new Date();
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(ahora).split('-').map(Number);
  const mes = mayus(new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: TZ }).format(ahora));
  const generado = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: TZ }).format(ahora);
  const n = r.semana.length;
  const dia = (i: number) =>
    mayus(new Date(Date.UTC(a, m - 1, d - (n - 1 - i))).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }));
  const totalSemana = r.semana.reduce((s, x) => s + x.total, 0);

  return (
    <main className="rp">
      <div className="rp-barra">
        <Link href="/dashboard">← Volver al panel</Link>
        <BotonImprimir />
      </div>

      <article className="rp-hoja">
        <header className="rp-cab">
          <Image src={MARCA.logo} alt="" width={84} height={56} priority className="rp-logo" />
          <div>
            <h1>{MARCA.nombre}</h1>
            <p>Reporte mensual · {mes}</p>
          </div>
          <small>Generado el {generado}</small>
        </header>

        <h2>Resumen del mes</h2>
        <table className="rp-tabla">
          <tbody>
            <tr><th>Ventas del mes</th><td>{dinero(k.ventasMes)}</td></tr>
            <tr><th>Pedidos del mes</th><td>{k.pedidosMes}</td></tr>
            <tr><th>Ticket promedio</th><td>{dinero(k.ticket)}</td></tr>
            <tr><th>Ventas de hoy</th><td>{dinero(k.ventasHoy)} ({k.pedidosHoy} {k.pedidosHoy === 1 ? 'pedido' : 'pedidos'})</td></tr>
            <tr><th>Pedidos activos / por despachar</th><td>{k.activos} / {k.porDespachar}</td></tr>
            <tr><th>Domicilios en ruta / sin asignar</th><td>{k.enRuta} / {k.sinAsignar}</td></tr>
            <tr><th>Artículos con stock bajo</th><td>{k.stockBajo}</td></tr>
          </tbody>
        </table>

        {r.oro && (
          <>
            <h2>Precio del gramo de oro (hoy)</h2>
            <table className="rp-tabla">
              <tbody>
                <tr><th>24K</th><td>{r.oro.k24 ? cop(r.oro.k24) : '—'}</td></tr>
                <tr><th>18K</th><td>{r.oro.k18 ? cop(r.oro.k18) : '—'}</td></tr>
              </tbody>
            </table>
          </>
        )}

        <h2>Ventas de los últimos {n} días</h2>
        <table className="rp-tabla rp-num">
          <thead><tr><th>Día</th><th>Ventas</th></tr></thead>
          <tbody>
            {r.semana.map((x, i) => (
              <tr key={i}><td>{dia(i)}</td><td>{dinero(x.total)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><th>Total</th><th>{dinero(totalSemana)}</th></tr></tfoot>
        </table>

        {r.categorias.length > 0 && (
          <>
            <h2>Catálogo por categoría</h2>
            <table className="rp-tabla rp-num">
              <thead><tr><th>Categoría</th><th>Prendas</th><th>Participación</th></tr></thead>
              <tbody>
                {r.categorias.map((c) => (
                  <tr key={c.nombre}><td>{c.nombre}</td><td>{c.n}</td><td>{c.pct}%</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <h2>Pedidos recientes</h2>
        {r.recientes.length === 0 ? (
          <p className="rp-nota">No hay pedidos registrados.</p>
        ) : (
          <table className="rp-tabla rp-num rp-cards">
            <thead><tr><th>Código</th><th>Cliente</th><th>Fecha</th><th>Estado</th><th>Total</th></tr></thead>
            <tbody>
              {r.recientes.map((p) => (
                <tr key={p.id}>
                  <td data-label="Código">{p.codigo}</td>
                  <td data-label="Cliente">{p.cliente || 'Cliente'}</td>
                  <td data-label="Fecha">{p.cuando}</td>
                  <td data-label="Estado">{ESTADO[p.estado] ?? p.estado}</td>
                  <td data-label="Total">{dinero(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {r.fallos.length > 0 && (
          <p className="rp-nota">Atención: no se pudo leer {r.fallos.join(', ')}; las cifras pueden estar incompletas.</p>
        )}
        <footer className="rp-pie">Cifras tomadas del sistema de {MARCA.nombre}. Documento informativo.</footer>
      </article>
    </main>
  );
}