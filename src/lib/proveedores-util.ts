// 📁 RUTA: src/lib/proveedores-util.ts   (ARCHIVO NUEVO)
// Utilidades del panel de proveedores (se usan en el navegador, por eso NO lleva 'server-only').
// Fechas, filtros, exportación CSV, tickets 80 mm con QR e informes imprimibles (PDF).
import type { Compra, PagoCompra, Proveedor, TiendaTicket } from '@/types/proveedor';

/* ───────────── Formato ───────────── */

export const cop = (n: number) =>
  n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
export const horaAhora = (d: Date) =>
  d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Bogota' });

/** 2026-11-29 → 29/11/2026 */
export const fmtFecha = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—');

export function sumDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const inicioMes = (iso: string) => `${iso.slice(0, 8)}01`;
export function finMes(iso: string) {
  const [y, m] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
/** Días entre dos fechas AAAA-MM-DD (a − b) */
export const difDias = (a: string, b: string) =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);

export type Preset = 'todo' | 'hoy' | '7d' | '30d' | 'mes' | 'mespasado' | 'anio';
export const PRESETS: { id: Preset; t: string }[] = [
  { id: 'todo', t: 'Todo' },
  { id: 'hoy', t: 'Hoy' },
  { id: '7d', t: '7 días' },
  { id: '30d', t: '30 días' },
  { id: 'mes', t: 'Este mes' },
  { id: 'mespasado', t: 'Mes pasado' },
  { id: 'anio', t: 'Este año' },
];

export function rangoPreset(p: Preset): { desde: string; hasta: string } {
  const h = hoy();
  switch (p) {
    case 'hoy': return { desde: h, hasta: h };
    case '7d': return { desde: sumDias(h, -6), hasta: h };
    case '30d': return { desde: sumDias(h, -29), hasta: h };
    case 'mes': return { desde: inicioMes(h), hasta: finMes(h) };
    case 'mespasado': {
      const u = sumDias(inicioMes(h), -1);
      return { desde: inicioMes(u), hasta: u };
    }
    case 'anio': return { desde: `${h.slice(0, 4)}-01-01`, hasta: `${h.slice(0, 4)}-12-31` };
    default: return { desde: '', hasta: '' };
  }
}

export const textoRango = (desde: string, hasta: string) =>
  !desde && !hasta ? 'Todo el historial' : `${desde ? fmtFecha(desde) : 'inicio'} al ${hasta ? fmtFecha(hasta) : 'hoy'}`;

/* ───────────── Estado de las compras ───────────── */

export const saldoDe = (c: Compra) => (c.estado === 'anulada' ? 0 : c.total - c.pagado);
export const vencida = (c: Compra) => c.estado !== 'anulada' && saldoDe(c) > 0 && !!c.vence && c.vence < hoy();
export const diasVencida = (c: Compra) => (vencida(c) ? difDias(hoy(), c.vence) : 0);
export const estadoVisible = (c: Compra) => (vencida(c) ? 'vencida' : c.estado);
export const ETIQUETA: Record<string, string> = {
  pendiente: 'Pendiente', parcial: 'Con abono', pagado: 'Pagada', anulada: 'Anulada', vencida: 'Vencida',
  activo: 'Activo', inactivo: 'Inactivo',
};

export type StatsProv = {
  n: number; total: number; pagado: number; saldo: number; vencidas: number; ultima: string; promedio: number;
};
export function statsProveedor(idProv: string, compras: Compra[]): StatsProv {
  const mias = compras.filter((c) => c.proveedorId === idProv && c.estado !== 'anulada');
  const total = mias.reduce((s, c) => s + c.total, 0);
  const pagado = mias.reduce((s, c) => s + c.pagado, 0);
  return {
    n: mias.length,
    total,
    pagado,
    saldo: total - pagado,
    vencidas: mias.filter(vencida).length,
    ultima: mias.reduce((m, c) => (c.fecha > m ? c.fecha : m), ''),
    promedio: mias.length ? Math.round(total / mias.length) : 0,
  };
}

/* ───────────── WhatsApp ───────────── */

export function numeroWa(p?: Proveedor | null): string | null {
  if (!p) return null;
  for (const raw of [p.contacto, p.telefono]) {
    const d = (raw || '').replace(/\D/g, '');
    if (d.length === 10 && d.startsWith('3')) return `57${d}`;
    if (d.length === 12 && d.startsWith('57')) return d;
  }
  return null;
}
export const waLink = (p?: Proveedor | null, texto?: string) => {
  const n = numeroWa(p);
  return n ? `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}` : null;
};
export function textoWaCompra(c: Compra, t: TiendaTicket | null) {
  return [
    `Hola, te comparto el detalle de la compra ${c.id}${t?.nombre ? ` de ${t.nombre}` : ''}:`,
    `Fecha: ${fmtFecha(c.fecha)}${c.factura ? ` · Factura ${c.factura}` : ''}`,
    ...c.items.map((i) => `• ${i.d}: ${i.c} x ${cop(i.v)} = ${cop(Math.round(i.c * i.v))}`),
    `Total: ${cop(c.total)}`,
    `Pagado: ${cop(c.pagado)}`,
    `Saldo: ${cop(saldoDe(c))}${c.vence ? ` (vence ${fmtFecha(c.vence)})` : ''}`,
  ].join('\n');
}

/* ───────────── Exportar a CSV (se abre directo en Excel) ───────────── */

export type Celda = string | number;

export function descargarCSV(nombre: string, filas: Celda[][]) {
  const celda = (v: Celda) => {
    const t = String(v ?? '');
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  // BOM + separador ";" → Excel en español lo abre con columnas y tildes correctas
  const csv = '\uFEFF' + filas.map((f) => f.map(celda).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const dec = (n: number) => String(n).replace('.', ',');

export const csvCompras = (cs: Compra[]): Celda[][] => [
  ['ID', 'Fecha', 'Proveedor', 'Factura', 'Concepto', 'Ítems', 'Total', 'Pagado', 'Saldo', 'Vence', 'Método', 'Estado', 'Nota'],
  ...cs.map((c) => [
    c.id, c.fecha, c.proveedor, c.factura, c.concepto, c.items.length, c.total, c.pagado, saldoDe(c),
    c.vence, c.metodo, ETIQUETA[estadoVisible(c)] ?? estadoVisible(c), c.nota,
  ]),
];

export const csvItems = (cs: Compra[]): Celda[][] => [
  ['Compra', 'Fecha', 'Proveedor', 'Factura', 'Descripción', 'Cantidad', 'Valor unitario', 'Subtotal'],
  ...cs.flatMap((c) =>
    c.items.map((i) => [c.id, c.fecha, c.proveedor, c.factura, i.d, dec(i.c), i.v, Math.round(i.c * i.v)] as Celda[]),
  ),
];

export const csvAbonos = (cs: Compra[]): Celda[][] => [
  ['Compra', 'Proveedor', 'Factura', 'Fecha abono', 'Valor', 'Método', 'Nota'],
  ...cs.flatMap((c) => c.pagos.map((p) => [c.id, c.proveedor, c.factura, p.f, p.v, p.m, p.n] as Celda[])),
];

export const csvProveedores = (ps: Proveedor[], todas: Compra[]): Celda[][] => [
  ['ID', 'Nombre', 'NIT', 'Categoría', 'Contacto', 'Teléfono', 'Correo', 'Ciudad', 'Dirección', 'Qué le compras',
    'Condiciones', 'Días crédito', 'Estado', 'N° compras', 'Total comprado', 'Pagado', 'Por pagar', 'Última compra'],
  ...ps.map((p) => {
    const s = statsProveedor(p.id, todas);
    return [
      p.id, p.nombre, p.nit, p.categoria, p.contacto, p.telefono, p.correo, p.ciudad, p.direccion, p.producto,
      p.condiciones === 'credito' ? 'Crédito' : 'Contado', p.diasCredito, ETIQUETA[p.estado], s.n, s.total, s.pagado, s.saldo, s.ultima,
    ] as Celda[];
  }),
];

/* ───────────── Impresión ───────────── */

export function imprimir(html: string, ancho = 440, alto = 760) {
  const w = window.open('', '_blank', `width=${ancho},height=${alto}`);
  if (!w) {
    alert('Permite las ventanas emergentes de este sitio para poder imprimir.');
    return;
  }
  w.document.write(html);
  w.document.close();
}

const documento = (titulo: string, css: string, cuerpo: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${css}</style></head><body>${cuerpo}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`;

const igUsuario = (u: string) => {
  const m = (u || '').match(/instagram\.com\/([^/?#\s]+)/i);
  return m ? `@${m[1]}` : u || '';
};

/* ───────────── Ticket 80 mm con QR ───────────── */

const CSS_TICKET = `
@page{size:80mm auto;margin:3mm}
*{box-sizing:border-box}
body{font-family:'Courier New',monospace;font-size:12px;width:72mm;margin:0 auto;color:#000;line-height:1.35}
.c{text-align:center}.r{display:flex;justify-content:space-between;gap:6px}
h1{font-size:15px;margin:4px 0 0;text-align:center;letter-spacing:.5px}
.s{font-size:10.5px;text-align:center}
hr{border:0;border-top:1px dashed #000;margin:6px 0}
.t{font-weight:bold;text-align:center;letter-spacing:1px;margin:2px 0}
.it{margin:3px 0}.it .r{font-size:11.5px}
.big{font-size:14px;font-weight:bold}
.sello{border:2px solid #000;display:block;text-align:center;font-weight:bold;letter-spacing:2px;padding:3px;margin:6px 0}
img.logo{display:block;margin:0 auto 3px;max-width:34mm;max-height:20mm;object-fit:contain}
img.qr{display:block;margin:4px auto;width:30mm;height:30mm}
`;

function cabeceraTienda(t: TiendaTicket | null) {
  if (!t) return '';
  return `${t.logo ? `<img class="logo" src="${esc(t.logo)}" alt=""/>` : ''}
    <h1>${esc(t.nombre)}</h1>
    ${t.encabezado ? `<div class="s">${esc(t.encabezado)}</div>` : ''}
    ${t.nit ? `<div class="s">NIT ${esc(t.nit)}</div>` : ''}
    ${t.direccion ? `<div class="s">${esc(t.direccion)}</div>` : ''}
    ${t.telefono ? `<div class="s">Tel. ${esc(t.telefono)}</div>` : ''}
    ${t.instagram ? `<div class="s">${esc(igUsuario(t.instagram))}</div>` : ''}`;
}

function pieQR(t: TiendaTicket | null) {
  if (!t?.qr) return '';
  return `<hr/><img class="qr" src="${t.qr}" alt="QR"/>
    <div class="s">Escanea y visita nuestra tienda</div>
    ${t.url ? `<div class="s" style="word-break:break-all">${esc(t.url.replace(/^https?:\/\//, ''))}</div>` : ''}`;
}

export function ticketCompra(c: Compra, t: TiendaTicket | null, p?: Proveedor | null) {
  const estado = estadoVisible(c);
  const items = c.items
    .map(
      (i) => `<div class="it"><div>${esc(i.d)}</div><div class="r"><span>${i.c} x ${cop(i.v)}</span><b>${cop(Math.round(i.c * i.v))}</b></div></div>`,
    )
    .join('');
  const abonos = c.pagos.length
    ? `<hr/><div class="t">ABONOS</div>${c.pagos
        .map((x) => `<div class="r"><span>${fmtFecha(x.f)} · ${esc(x.m)}</span><span>${cop(x.v)}</span></div>`)
        .join('')}`
    : '';
  const cuerpo = `
    ${cabeceraTienda(t)}
    <hr/><div class="t">COMPRA A PROVEEDOR</div>
    <div class="r"><span>N°</span><b>${esc(c.id)}</b></div>
    <div class="r"><span>Fecha</span><span>${fmtFecha(c.fecha)}</span></div>
    ${c.factura ? `<div class="r"><span>Factura</span><span>${esc(c.factura)}</span></div>` : ''}
    <div class="r"><span>Proveedor</span><span style="text-align:right">${esc(c.proveedor)}</span></div>
    ${p?.nit ? `<div class="r"><span>NIT</span><span>${esc(p.nit)}</span></div>` : ''}
    ${c.concepto ? `<div>${esc(c.concepto)}</div>` : ''}
    <hr/>${items}<hr/>
    <div class="r big"><span>TOTAL</span><span>${cop(c.total)}</span></div>
    <div class="r"><span>Pagado</span><span>${cop(c.pagado)}</span></div>
    <div class="r big"><span>SALDO</span><span>${cop(saldoDe(c))}</span></div>
    ${c.vence && saldoDe(c) > 0 ? `<div class="r"><span>Vence</span><span>${fmtFecha(c.vence)}</span></div>` : ''}
    <span class="sello">${esc((ETIQUETA[estado] ?? estado).toUpperCase())}</span>
    ${abonos}
    ${c.nota ? `<hr/><div class="s">${esc(c.nota)}</div>` : ''}
    ${pieQR(t)}
    <hr/><div class="s">Impreso ${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</div>`;
  return documento(`Compra ${c.id}`, CSS_TICKET, cuerpo);
}

export function ticketPago(c: Compra, pago: PagoCompra, t: TiendaTicket | null, p?: Proveedor | null) {
  const saldoTras = c.total - c.pagos.filter((x) => x.f <= pago.f).reduce((s, x) => s + x.v, 0);
  const cuerpo = `
    ${cabeceraTienda(t)}
    <hr/><div class="t">COMPROBANTE DE PAGO</div>
    <div class="r"><span>Abono</span><b>${esc(pago.id)}</b></div>
    <div class="r"><span>Fecha</span><span>${fmtFecha(pago.f)}</span></div>
    <div class="r"><span>Proveedor</span><span style="text-align:right">${esc(c.proveedor)}</span></div>
    ${p?.nit ? `<div class="r"><span>NIT</span><span>${esc(p.nit)}</span></div>` : ''}
    <div class="r"><span>Compra</span><span>${esc(c.id)}${c.factura ? ` · ${esc(c.factura)}` : ''}</span></div>
    <hr/>
    <div class="r big"><span>VALOR PAGADO</span><span>${cop(pago.v)}</span></div>
    <div class="r"><span>Método</span><span>${esc(pago.m)}</span></div>
    ${pago.n ? `<div>${esc(pago.n)}</div>` : ''}
    <hr/>
    <div class="r"><span>Total compra</span><span>${cop(c.total)}</span></div>
    <div class="r"><span>Saldo tras abono</span><b>${cop(Math.max(0, saldoTras))}</b></div>
    <br/><br/><div class="c">______________________</div><div class="s">Firma de quien recibe</div>
    ${pieQR(t)}`;
  return documento(`Pago ${pago.id}`, CSS_TICKET, cuerpo);
}

/* ───────────── Informes imprimibles (A4 / PDF) ───────────── */

const CSS_A4 = `
@page{size:A4;margin:14mm}
body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1c2a24}
.cab{display:flex;align-items:center;gap:14px;border-bottom:2px solid #0f3326;padding-bottom:10px;margin-bottom:12px}
.cab img{height:54px;object-fit:contain}.cab h1{margin:0;font-size:20px;color:#0f3326}.cab p{margin:2px 0;color:#555}
.kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}
.kp div{background:#eef4f0;border:1px solid #cddfd6;border-radius:8px;padding:8px}.kp b{display:block;font-size:15px}
h2{font-size:13px;margin:16px 0 6px;color:#0f3326}
table{width:100%;border-collapse:collapse}th{background:#0f3326;color:#fff;text-align:left;padding:5px 6px;font-size:10px}
td{padding:5px 6px;border-bottom:1px solid #e3e3dc;vertical-align:top}td.n,th.n{text-align:right}
tfoot td{font-weight:bold;background:#f5f1e3}.sm{color:#666;font-size:9.5px}
.pie{margin-top:14px;color:#777;font-size:9.5px;text-align:center}
`;

function cabeceraA4(t: TiendaTicket | null, titulo: string, sub: string) {
  return `<div class="cab">${t?.logo ? `<img src="${esc(t.logo)}" alt=""/>` : ''}
    <div><h1>${esc(titulo)}</h1><p>${esc(t?.nombre ?? '')}${t?.nit ? ` · NIT ${esc(t.nit)}` : ''}</p><p>${esc(sub)}</p></div></div>`;
}

export function informeHTML(o: {
  rango: string; filtros: string[]; compras: Compra[]; proveedores: Proveedor[]; tienda: TiendaTicket | null;
}) {
  const act = o.compras.filter((c) => c.estado !== 'anulada');
  const total = act.reduce((s, c) => s + c.total, 0);
  const pagado = act.reduce((s, c) => s + c.pagado, 0);
  const porProv = new Map<string, { n: string; t: number; p: number; k: number }>();
  act.forEach((c) => {
    const x = porProv.get(c.proveedorId) ?? { n: c.proveedor, t: 0, p: 0, k: 0 };
    x.t += c.total; x.p += c.pagado; x.k += 1;
    porProv.set(c.proveedorId, x);
  });
  const filas = o.compras
    .map(
      (c) => `<tr><td>${fmtFecha(c.fecha)}</td><td>${esc(c.id)}</td><td>${esc(c.proveedor)}</td><td>${esc(c.factura)}</td>
      <td class="n">${cop(c.total)}</td><td class="n">${cop(c.pagado)}</td><td class="n">${cop(saldoDe(c))}</td>
      <td>${c.vence ? fmtFecha(c.vence) : '—'}</td><td>${esc(ETIQUETA[estadoVisible(c)])}</td></tr>`,
    )
    .join('');
  const resumen = [...porProv.values()]
    .sort((a, b) => b.t - a.t)
    .map((x) => `<tr><td>${esc(x.n)}</td><td class="n">${x.k}</td><td class="n">${cop(x.t)}</td><td class="n">${cop(x.p)}</td><td class="n">${cop(x.t - x.p)}</td></tr>`)
    .join('');
  const cuerpo = `
    ${cabeceraA4(o.tienda, 'Informe de compras a proveedores', `Período: ${o.rango}${o.filtros.length ? ' · ' + o.filtros.join(' · ') : ''}`)}
    <div class="kp">
      <div>Compras<b>${act.length}</b></div><div>Total comprado<b>${cop(total)}</b></div>
      <div>Pagado<b>${cop(pagado)}</b></div><div>Por pagar<b>${cop(total - pagado)}</b></div>
    </div>
    <h2>Resumen por proveedor</h2>
    <table><thead><tr><th>Proveedor</th><th class="n">Compras</th><th class="n">Comprado</th><th class="n">Pagado</th><th class="n">Por pagar</th></tr></thead>
    <tbody>${resumen || '<tr><td colspan="5">Sin datos</td></tr>'}</tbody></table>
    <h2>Detalle de compras</h2>
    <table><thead><tr><th>Fecha</th><th>Compra</th><th>Proveedor</th><th>Factura</th><th class="n">Total</th><th class="n">Pagado</th><th class="n">Saldo</th><th>Vence</th><th>Estado</th></tr></thead>
    <tbody>${filas || '<tr><td colspan="9">Sin compras en este filtro</td></tr>'}</tbody>
    <tfoot><tr><td colspan="4">TOTALES (sin anuladas)</td><td class="n">${cop(total)}</td><td class="n">${cop(pagado)}</td><td class="n">${cop(total - pagado)}</td><td colspan="2"></td></tr></tfoot></table>
    <div class="pie">Generado el ${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</div>`;
  return documento('Informe de compras', CSS_A4, cuerpo);
}

export function estadoCuentaHTML(p: Proveedor, compras: Compra[], t: TiendaTicket | null) {
  const mias = compras.filter((c) => c.proveedorId === p.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const s = statsProveedor(p.id, compras);
  const filas = mias
    .map((c) => {
      const abonos = c.pagos.length
        ? `<div class="sm">${c.pagos.map((x) => `Abono ${fmtFecha(x.f)} · ${esc(x.m)} · ${cop(x.v)}`).join('<br>')}</div>`
        : '';
      return `<tr><td>${fmtFecha(c.fecha)}</td><td>${esc(c.id)}${c.factura ? `<div class="sm">Fact. ${esc(c.factura)}</div>` : ''}</td>
        <td>${esc(c.concepto || c.items.map((i) => i.d).join(', '))}${abonos}</td>
        <td class="n">${cop(c.total)}</td><td class="n">${cop(c.pagado)}</td><td class="n">${cop(saldoDe(c))}</td>
        <td>${esc(ETIQUETA[estadoVisible(c)])}${c.vence ? `<div class="sm">Vence ${fmtFecha(c.vence)}</div>` : ''}</td></tr>`;
    })
    .join('');
  const cuerpo = `
    ${cabeceraA4(t, `Estado de cuenta · ${p.nombre}`, `${p.nit ? 'NIT ' + p.nit + ' · ' : ''}${p.contacto} ${p.telefono} ${p.correo}`.trim())}
    <div class="kp">
      <div>Compras<b>${s.n}</b></div><div>Total comprado<b>${cop(s.total)}</b></div>
      <div>Pagado<b>${cop(s.pagado)}</b></div><div>Saldo por pagar<b>${cop(s.saldo)}</b></div>
    </div>
    <table><thead><tr><th>Fecha</th><th>Compra</th><th>Concepto / abonos</th><th class="n">Total</th><th class="n">Pagado</th><th class="n">Saldo</th><th>Estado</th></tr></thead>
    <tbody>${filas || '<tr><td colspan="7">Sin compras</td></tr>'}</tbody>
    <tfoot><tr><td colspan="3">TOTALES (sin anuladas)</td><td class="n">${cop(s.total)}</td><td class="n">${cop(s.pagado)}</td><td class="n">${cop(s.saldo)}</td><td></td></tr></tfoot></table>
    <div class="pie">Generado el ${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</div>`;
  return documento(`Estado de cuenta ${p.nombre}`, CSS_A4, cuerpo);
}