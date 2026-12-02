'use client';

import { useMemo } from 'react';
import type { Compra, Proveedor } from '@/types/proveedor';
import { cop, difDias, fmtFecha, hoy, saldoDe, vencida } from '@/lib/proveedores-util';

type Dato = { k: string; v: number; sub?: string };

function Barras({ datos, vacio = 'Sin datos en este filtro.' }: { datos: Dato[]; vacio?: string }) {
  const max = Math.max(...datos.map((d) => d.v), 1);
  if (!datos.length) return <div className="pv-vacio">{vacio}</div>;
  return (
    <div className="pv-barras">
      {datos.map((d) => (
        <div key={d.k} className="pv-barra-fila">
          <div className="pv-barra-top">
            <span>{d.k}</span>
            <b>{cop(d.v)}</b>
          </div>
          <div className="pv-barra-riel"><div className="pv-barra-rell" style={{ width: `${Math.max(2, (d.v / max) * 100)}%` }} /></div>
          {d.sub && <span className="pv-sub">{d.sub}</span>}
        </div>
      ))}
    </div>
  );
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export default function ProveedoresResumen({
  compras, proveedores,
}: { compras: Compra[]; proveedores: Proveedor[] }) {
  const d = useMemo(() => {
    const act = compras.filter((c) => c.estado !== 'anulada');
    const provPorId = new Map(proveedores.map((p) => [p.id, p]));
    const total = act.reduce((s, c) => s + c.total, 0);
    const pagado = act.reduce((s, c) => s + c.pagado, 0);

    // Por mes (últimos 12 con datos)
    const mes = new Map<string, number>();
    act.forEach((c) => mes.set(c.fecha.slice(0, 7), (mes.get(c.fecha.slice(0, 7)) ?? 0) + c.total));
    const meses = [...mes.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12);

    // Top proveedores
    const prov = new Map<string, { n: string; v: number; k: number }>();
    act.forEach((c) => {
      const x = prov.get(c.proveedorId) ?? { n: c.proveedor, v: 0, k: 0 };
      x.v += c.total; x.k += 1;
      prov.set(c.proveedorId, x);
    });
    const topProv: Dato[] = [...prov.values()]
      .sort((a, b) => b.v - a.v).slice(0, 8)
      .map((x) => ({ k: x.n, v: x.v, sub: `${x.k} compra${x.k === 1 ? '' : 's'} · ${total ? Math.round((x.v / total) * 100) : 0}% del total` }));

    // Por categoría
    const cat = new Map<string, number>();
    act.forEach((c) => {
      const k = provPorId.get(c.proveedorId)?.categoria || 'Otro';
      cat.set(k, (cat.get(k) ?? 0) + c.total);
    });
    const porCat: Dato[] = [...cat.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v }));

    // Pagos por método
    const met = new Map<string, number>();
    act.forEach((c) => c.pagos.forEach((p) => met.set(p.m, (met.get(p.m) ?? 0) + p.v)));
    const porMetodo: Dato[] = [...met.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v }));

    // Antigüedad de saldos
    const h = hoy();
    const cub = { 'Al día / sin vencimiento': 0, 'Vencido 1–30 días': 0, 'Vencido 31–60 días': 0, 'Vencido 61–90 días': 0, 'Vencido +90 días': 0 };
    act.forEach((c) => {
      const s = saldoDe(c);
      if (s <= 0) return;
      const dv = c.vence ? difDias(h, c.vence) : 0;
      if (dv <= 0) cub['Al día / sin vencimiento'] += s;
      else if (dv <= 30) cub['Vencido 1–30 días'] += s;
      else if (dv <= 60) cub['Vencido 31–60 días'] += s;
      else if (dv <= 90) cub['Vencido 61–90 días'] += s;
      else cub['Vencido +90 días'] += s;
    });
    const aging: Dato[] = Object.entries(cub).map(([k, v]) => ({ k, v }));

    // Próximos vencimientos
    const prox = act
      .filter((c) => saldoDe(c) > 0 && c.vence)
      .sort((a, b) => a.vence.localeCompare(b.vence))
      .slice(0, 8);

    return { n: act.length, total, pagado, saldo: total - pagado, promedio: act.length ? Math.round(total / act.length) : 0, meses, topProv, porCat, porMetodo, aging, prox };
  }, [compras, proveedores]);

  const maxMes = Math.max(...d.meses.map((m) => m[1]), 1);
  const pct = d.total ? Math.round((d.pagado / d.total) * 100) : 0;
  const mesesLista: Dato[] = d.meses.map(([m, v]) => ({ k: `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`, v }));

  return (
    <div className="pv-resumen">
      <div className="pv-mini">
        <div><small>Compras</small><b>{d.n}</b></div>
        <div><small>Total comprado</small><b>{cop(d.total)}</b></div>
        <div><small>Compra promedio</small><b>{cop(d.promedio)}</b></div>
        <div><small>Pagado</small><b>{cop(d.pagado)}</b><em>{pct}% del total</em></div>
        <div><small>Por pagar</small><b>{cop(d.saldo)}</b></div>
      </div>

      <div className="pv-rejilla">
        <section className="pv-panel">
          <h3>Compras por mes</h3>
          {d.meses.length ? (
            <>
              {/* Escritorio: columnas */}
              <div className="pv-cols pv-desk">
                {d.meses.map(([m, v]) => (
                  <div key={m} className="pv-col" title={`${m}: ${cop(v)}`}>
                    <span className="pv-col-v">{cop(v).replace('COP', '').trim()}</span>
                    <div className="pv-col-b" style={{ height: `${Math.max(4, (v / maxMes) * 100)}%` }} />
                    <span className="pv-col-l">{MESES[Number(m.slice(5, 7)) - 1]} {m.slice(2, 4)}</span>
                  </div>
                ))}
              </div>
              {/* Móvil: barras horizontales (sin números encimados) */}
              <div className="pv-movil"><Barras datos={mesesLista} /></div>
            </>
          ) : <div className="pv-vacio">Sin datos en este filtro.</div>}
        </section>

        <section className="pv-panel"><h3>Antigüedad de saldos por pagar</h3><Barras datos={d.aging} /></section>
        <section className="pv-panel"><h3>Top proveedores</h3><Barras datos={d.topProv} /></section>
        <section className="pv-panel"><h3>Por categoría</h3><Barras datos={d.porCat} /></section>
        <section className="pv-panel"><h3>Pagos por método</h3><Barras datos={d.porMetodo} vacio="Aún no hay abonos." /></section>

        <section className="pv-panel">
          <h3>Próximos vencimientos</h3>
          {d.prox.length ? d.prox.map((c) => (
            <div key={c.id} className="pv-fila">
              <span style={{ minWidth: 0 }}>
                <b>{c.proveedor}</b>
                <span className="pv-sub">{c.id}{c.factura && ` · Fact. ${c.factura}`}</span>
              </span>
              <span style={{ textAlign: 'right' }}>
                <b>{cop(saldoDe(c))}</b>
                <span className={`pv-sub ${vencida(c) ? 'rojo' : ''}`}>
                  {vencida(c) ? `Vencida hace ${difDias(hoy(), c.vence)} d` : `Vence ${fmtFecha(c.vence)}`}
                </span>
              </span>
            </div>
          )) : <div className="pv-vacio">No hay saldos con fecha de vencimiento.</div>}
        </section>
      </div>
    </div>
  );
}