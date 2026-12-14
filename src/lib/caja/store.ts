// 📁 RUTA: src/lib/caja/store.ts  (REEMPLAZA TODO EL ARCHIVO)
import { agregar, actualizar, leer, type Fila } from "./sheets";
import { calcularVenta, horaActual, hoyISO, lunesDe, resumir, sumarDias } from "./calc";
import { HttpError } from "./http";
import { moverStock } from "./stock";
import { listarMovimientos, totalSalidas } from "./movimientos";
import type {
  Apertura, Artesano, Cierre, FilaLiquidacion, ItemVenta, Metodo, ResumenDia, TipoVenta, Venta,
} from "./types";
import { VENDEDORES } from "./types";

const T = {
  ap: "Caja_Aperturas",
  ve: "Caja_Ventas",
  ar: "Caja_Artesanos",
  ci: "Caja_Cierres",
  li: "Caja_Liquidaciones",
};
const HA = ["fecha", "base", "abiertoPor", "ts"];
const HV = [
  "id", "fecha", "hora", "artesano", "tipo", "descripcion", "codigo", "items", "gramos",
  "precioGramo", "precioBase", "precioFinal", "excedente", "comisionPct", "comision",
  "metodo", "cliente", "anulada", "semana", "tipoOro", "tejido", "balines", "valorTejido",
];
const HR = ["nombre", "comisionPct", "activo"];
const HC = [
  "fecha", "base", "nVentas", "totalVentas", "efectivo", "transferencia", "tarjeta",
  "comisiones", "esperado", "contado", "diferencia", "cerradoPor", "nota", "ts",
];
const HL = ["semana", "artesano", "ventas", "totalVendido", "comision", "fechaPago", "pagadoPor"];

const n = (s?: string) => Number(s) || 0;
const METODOS: Metodo[] = ["efectivo", "transferencia", "tarjeta"];

// ───────────── Artesanos ─────────────
const ARTESANOS_INICIALES = ["Hans", "Karen", "Leidy", "Chuky", "Alonso"];

export async function listarArtesanos(): Promise<Artesano[]> {
  let filas = await leer(T.ar, HR);
  if (filas.length === 0) {
    for (const nombre of ARTESANOS_INICIALES) {
      await agregar(T.ar, HR, { nombre, comisionPct: 0, activo: "SI" });
    }
    filas = await leer(T.ar, HR);
  }
  return filas.map((f) => ({
    nombre: f.nombre,
    comisionPct: n(f.comisionPct),
    activo: f.activo !== "NO",
  }));
}

export async function guardarArtesano(a: Artesano): Promise<Artesano> {
  const nombre = (a.nombre || "").trim();
  if (!nombre) throw new HttpError(400, "El nombre es obligatorio");
  const pct = Number(a.comisionPct);
  if (!(pct >= 0 && pct <= 100)) throw new HttpError(400, "La comisión debe estar entre 0 y 100");
  const filas = await leer(T.ar, HR);
  const existente = filas.find((f) => f.nombre.toLowerCase() === nombre.toLowerCase());
  const obj = { nombre, comisionPct: pct, activo: a.activo ? "SI" : "NO" };
  if (existente) await actualizar(T.ar, HR, existente._row, obj);
  else await agregar(T.ar, HR, obj);
  return { nombre, comisionPct: pct, activo: a.activo };
}

// ───────────── Apertura / Cierre ─────────────
export async function getApertura(fecha: string): Promise<Apertura | null> {
  const f = (await leer(T.ap, HA)).find((x) => x.fecha === fecha);
  return f ? { fecha: f.fecha, base: n(f.base), abiertoPor: f.abiertoPor, ts: f.ts } : null;
}

export async function abrirCaja(fecha: string, base: number, por: string): Promise<Apertura> {
  if (!(base >= 0)) throw new HttpError(400, "La base debe ser un número válido");
  if (await getApertura(fecha)) throw new HttpError(409, "La caja de este día ya fue abierta");
  const a: Apertura = { fecha, base: Math.round(base), abiertoPor: por, ts: new Date().toISOString() };
  await agregar(T.ap, HA, a as unknown as Record<string, unknown>);
  return a;
}

const aCierre = (f: Fila): Cierre => ({
  fecha: f.fecha,
  base: n(f.base),
  nVentas: n(f.nVentas),
  totalVentas: n(f.totalVentas),
  efectivo: n(f.efectivo),
  transferencia: n(f.transferencia),
  tarjeta: n(f.tarjeta),
  comisiones: n(f.comisiones),
  esperado: n(f.esperado),
  contado: n(f.contado),
  diferencia: n(f.diferencia),
  cerradoPor: f.cerradoPor,
  nota: f.nota,
  ts: f.ts,
});

export async function getCierre(fecha: string): Promise<Cierre | null> {
  const f = (await leer(T.ci, HC)).find((x) => x.fecha === fecha);
  return f ? aCierre(f) : null;
}

export async function listarCierres(): Promise<Cierre[]> {
  return (await leer(T.ci, HC)).map(aCierre).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 90);
}

export async function cerrarCaja(
  fecha: string,
  contado: number,
  nota: string,
  por: string
): Promise<Cierre> {
  const apertura = await getApertura(fecha);
  if (!apertura) throw new HttpError(409, "No hay apertura de caja para este día");
  if (await getCierre(fecha)) throw new HttpError(409, "Este día ya fue cerrado");
  if (!(contado >= 0)) throw new HttpError(400, "El efectivo contado debe ser un número válido");
  const r = resumir(await listarVentas({ desde: fecha, hasta: fecha }), apertura.base);
  // Los gastos y retiros salen del efectivo de la caja
  r.esperadoEnCaja -= totalSalidas(await listarMovimientos(fecha));
  const cierre: Cierre = {
    fecha,
    base: r.base,
    nVentas: r.nVentas,
    totalVentas: r.totalVentas,
    efectivo: r.efectivo,
    transferencia: r.transferencia,
    tarjeta: r.tarjeta,
    comisiones: r.comisiones,
    esperado: r.esperadoEnCaja,
    contado: Math.round(contado),
    diferencia: Math.round(contado) - r.esperadoEnCaja,
    cerradoPor: por,
    nota: nota || "",
    ts: new Date().toISOString(),
  };
  await agregar(T.ci, HC, cierre as unknown as Record<string, unknown>);
  return cierre;
}

// ───────────── Ventas ─────────────
function aVenta(f: Fila): Venta {
  let items: ItemVenta[] = [];
  try {
    items = JSON.parse(f.items || "[]");
  } catch {
    items = [];
  }
  return {
    id: f.id,
    fecha: f.fecha,
    hora: f.hora,
    artesano: f.artesano,
    tipo: (f.tipo as TipoVenta) || "inventario",
    descripcion: f.descripcion,
    codigo: f.codigo,
    items,
    gramos: n(f.gramos),
    precioGramo: n(f.precioGramo),
    precioBase: n(f.precioBase),
    precioFinal: n(f.precioFinal),
    excedente: n(f.excedente),
    comisionPct: n(f.comisionPct),
    comision: n(f.comision),
    metodo: (f.metodo as Metodo) || "efectivo",
    cliente: f.cliente,
    tipoOro: f.tipoOro,
    tejido: f.tejido,
    valorTejido: n(f.valorTejido),
    anulada: f.anulada === "SI",
    semana: f.semana,
  };
}

export interface FiltroVentas {
  desde?: string;
  hasta?: string;
  artesano?: string;
  metodo?: string;
  incluirAnuladas?: boolean;
}

export async function listarVentas(fl: FiltroVentas = {}): Promise<Venta[]> {
  return (await leer(T.ve, HV))
    .map(aVenta)
    .filter(
      (v) =>
        (!fl.desde || v.fecha >= fl.desde) &&
        (!fl.hasta || v.fecha <= fl.hasta) &&
        (!fl.artesano || v.artesano === fl.artesano) &&
        (!fl.metodo || v.metodo === fl.metodo) &&
        (fl.incluirAnuladas || !v.anulada)
    )
    .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
}

export interface VentaInput {
  artesano: string;
  tipo: TipoVenta;
  descripcion: string;
  codigo?: string;
  items?: ItemVenta[];
  gramos?: number;
  precioGramo?: number;
  precioFinal?: number;
  metodo: Metodo;
  cliente?: string;
  tipoOro?: string;
  tejido?: string;
}

export async function registrarVenta(inp: VentaInput): Promise<Venta> {
  const fecha = hoyISO();
  if (!(await getApertura(fecha))) throw new HttpError(409, "Primero abre la caja del día");
  if (await getCierre(fecha)) throw new HttpError(409, "La caja de hoy ya fue cerrada");
  if (!inp.descripcion?.trim()) throw new HttpError(400, "La descripción es obligatoria");
  if (!METODOS.includes(inp.metodo)) throw new HttpError(400, "Método de pago inválido");
  if (!["inventario", "medida", "cliente"].includes(inp.tipo)) throw new HttpError(400, "Tipo de venta inválido");

  // Catálogo: registra el vendedor (sin % de artesano). A la medida: el artesano que hizo la pieza.
  let art: { nombre: string; comisionPct: number };
  if (inp.tipo === "inventario") {
    if (!VENDEDORES.includes(inp.artesano)) throw new HttpError(400, "Selecciona el vendedor");
    art = { nombre: inp.artesano, comisionPct: 0 };
  } else {
    const a = (await listarArtesanos()).find((x) => x.nombre === inp.artesano);
    if (!a || !a.activo) throw new HttpError(400, "Selecciona un artesano activo");
    art = a;
  }

  const items = (inp.items || [])
    .map((i) => ({
      codigo: (i.codigo || "").trim(),
      descripcion: (i.descripcion || "").trim(),
      cantidad: Number(i.cantidad) || 0,
      precio: Number(i.precio) || 0,
    }))
    .filter((i) => i.descripcion && i.cantidad > 0 && i.precio >= 0);

  const gramos = Math.max(0, Number(inp.gramos) || 0);
  const precioGramo = Math.max(0, Number(inp.precioGramo) || 0);
  const c = calcularVenta({
    gramos,
    precioGramo,
    items,
    precioFinal: Number(inp.precioFinal) || undefined,
    comisionPct: art.comisionPct,
  });
  if (c.precioFinal <= 0) throw new HttpError(400, "El valor de la venta debe ser mayor a 0");

  const venta: Venta = {
    id: `V-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase(),
    fecha,
    hora: horaActual(),
    artesano: art.nombre,
    tipo: inp.tipo,
    descripcion: inp.descripcion.trim(),
    codigo: (inp.codigo || "").trim(),
    items,
    gramos,
    precioGramo,
    precioBase: c.precioBase,
    precioFinal: c.precioFinal,
    excedente: c.excedente,
    comisionPct: art.comisionPct,
    // Solo hay comisión sobre la mano de obra de un trabajo de taller
    comision: inp.tipo === "inventario" ? 0 : Math.round((items.find((i) => i.descripcion === "Mano de obra")?.precio ?? 0) * art.comisionPct / 100),
    metodo: inp.metodo,
    cliente: (inp.cliente || "").trim(),
    tipoOro: (inp.tipoOro || "").trim(),
    tejido: (inp.tejido || "").trim(),
    anulada: false,
    semana: lunesDe(fecha),
  };
  await moverStock(items, -1); // falla antes de guardar si no alcanza el stock
  const balines = items
    .filter((i) => inp.tipo !== "inventario" && i.codigo)
    .map((i) => `${i.cantidad} x ${i.descripcion}`)
    .join(", ");
  try {
    await agregar(T.ve, HV, { ...venta, items: JSON.stringify(items), anulada: "", balines,
      valorTejido: items.find((i) => i.descripcion.startsWith("Tejido "))?.precio ?? "",
    });
  } catch (e) {
    await moverStock(items, 1);
    throw e;
  }
  return venta;
}

export async function anularVenta(id: string): Promise<void> {
  const filas = await leer(T.ve, HV);
  const f = filas.find((x) => x.id === id);
  if (!f) throw new HttpError(404, "Venta no encontrada");
  if (await getCierre(f.fecha)) throw new HttpError(409, "No se puede anular: ese día ya está cerrado");
  if (f.anulada === "SI") throw new HttpError(409, "Esta venta ya está anulada");
  await actualizar(T.ve, HV, f._row, { ...f, anulada: "SI" });
  await moverStock(aVenta(f).items, 1);
}

export async function resumenDia(fecha: string): Promise<{
  apertura: Apertura | null;
  cierre: Cierre | null;
  ventas: Venta[];
  resumen: ResumenDia;
}> {
  const [apertura, cierre, ventas] = await Promise.all([
    getApertura(fecha),
    getCierre(fecha),
    listarVentas({ desde: fecha, hasta: fecha, incluirAnuladas: true }),
  ]);
  return { apertura, cierre, ventas, resumen: resumir(ventas, apertura?.base ?? 0) };
}

// ───────────── Liquidación semanal ─────────────
export async function liquidacionSemana(fecha: string): Promise<{
  semana: string;
  hasta: string;
  filas: FilaLiquidacion[];
}> {
  const semana = lunesDe(fecha);
  const hasta = sumarDias(semana, 6);
  const [ventas, pagos] = await Promise.all([listarVentas({ desde: semana, hasta }), leer(T.li, HL)]);
  const mapa = new Map<string, FilaLiquidacion>();
  for (const v of ventas) {
    const fila =
      mapa.get(v.artesano) ||
      { artesano: v.artesano, ventas: 0, totalVendido: 0, comision: 0, pagado: false, fechaPago: "" };
    fila.ventas += 1;
    fila.totalVendido += v.precioFinal;
    fila.comision += v.comision;
    mapa.set(v.artesano, fila);
  }
  for (const p of pagos.filter((x) => x.semana === semana)) {
    const fila = mapa.get(p.artesano);
    if (fila) {
      fila.pagado = true;
      fila.fechaPago = p.fechaPago;
    }
  }
  return { semana, hasta, filas: [...mapa.values()].sort((a, b) => b.comision - a.comision) };
}

export async function pagarLiquidacion(semana: string, artesano: string, por: string) {
  const liq = await liquidacionSemana(semana);
  const fila = liq.filas.find((f) => f.artesano === artesano);
  if (!fila) throw new HttpError(404, "Ese artesano no tiene ventas en la semana");
  if (fila.pagado) throw new HttpError(409, "Esta liquidación ya fue pagada");
  await agregar(T.li, HL, {
    semana: liq.semana,
    artesano,
    ventas: fila.ventas,
    totalVendido: fila.totalVendido,
    comision: fila.comision,
    fechaPago: hoyISO(),
    pagadoPor: por,
  });
}