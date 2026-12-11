// 📁 RUTA: src/lib/caja-calculos.ts   (ARCHIVO NUEVO)
// Tipos y cálculos de Caja. Solo funciones puras: no leen el reloj ni la red,
// así sirven igual en el servidor, en el navegador y con cacheComponents.
// Quien las llama pasa la fecha ("ahora") como argumento.

/* ───────── Tipos ───────── */
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';
export const METODOS: { id: MetodoPago; t: string }[] = [
  { id: 'efectivo', t: 'Efectivo' },
  { id: 'transferencia', t: 'Transferencia' },
  { id: 'tarjeta', t: 'Tarjeta' },
  { id: 'otro', t: 'Otro' },
];

export interface Artesano {
  id: string;
  nombre: string;
  /** % del excedente que gana el artesano (0-100). Editable en "Artesanos y comisiones". */
  comisionPct: number;
  activo: boolean;
}

/** Punto de partida: los porcentajes están en 0 hasta que los definas en la pantalla de artesanos. */
export const ARTESANOS_INICIALES: Artesano[] = [
  { id: 'hans', nombre: 'Hans', comisionPct: 0, activo: true },
  { id: 'karen', nombre: 'Karen', comisionPct: 0, activo: true },
  { id: 'leidy', nombre: 'Leídy', comisionPct: 0, activo: true },
  { id: 'chuky', nombre: 'Chuky', comisionPct: 0, activo: true },
  { id: 'alonso', nombre: 'Alonso', comisionPct: 0, activo: true },
];

/** Parte del inventario que lleva una pieza (ej. 10 balines y 1 dije). Se descuenta del stock al vender. */
export interface ParteVenta {
  inventarioId: string;
  nombre?: string;
  cantidad: number;
}

export type TipoVenta = 'inventario' | 'medida';

export interface VentaCaja {
  id: string;
  fecha: string; // AAAA-MM-DD (Bogotá)
  hora: string; // HH:mm
  cajaId: string; // id de la apertura del día
  tipo: TipoVenta; // 'inventario' = pieza existente · 'medida' = pieza armada en el momento
  descripcion: string;
  artesanoId: string;
  gramos: number;
  precioGramo: number;
  precioBase: number;
  precioFinal: number;
  excedente: number;
  comisionPct: number; // porcentaje vigente al momento de la venta (queda congelado)
  comision: number;
  metodo: MetodoPago;
  cliente: string;
  partes: ParteVenta[];
  estado: 'activa' | 'anulada';
}

export interface AperturaCaja {
  id: string;
  fecha: string;
  base: number;
  abiertaPor: string;
  estado: 'abierta' | 'cerrada';
  contado?: number; // efectivo contado al cierre
  esperado?: number;
  diferencia?: number;
  cerradaPor?: string;
  nota?: string;
}

/* ───────── Dinero ───────── */
/** Pesos colombianos enteros (sin decimales); cualquier valor no numérico cuenta como 0. */
export const peso = (n: unknown): number => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v) : 0;
};

export interface EntradaVenta {
  gramos: number;
  precioGramo: number;
  /** Precio que escribe el vendedor. */
  precioFinal: number;
  comisionPct: number;
  /** Para piezas del inventario con precio fijo: reemplaza gramos × precioGramo. */
  precioBaseFijo?: number;
}

export interface ResultadoVenta {
  precioBase: number;
  precioFinal: number;
  /** Lo que se cobra por encima del precio base (nunca negativo). */
  excedente: number;
  comision: number;
  /** true si el precio final quedó por debajo del base (conviene avisar antes de guardar). */
  bajoBase: boolean;
}

/**
 * Precio base = gramos × precio del gramo (o un precio fijo).
 * Excedente = precio final − base (si es positivo). La comisión del artesano es su % del excedente.
 */
export function calcularVenta(e: EntradaVenta): ResultadoVenta {
  const base =
    e.precioBaseFijo !== undefined ? peso(e.precioBaseFijo) : peso(Math.max(0, Number(e.gramos) || 0) * (Number(e.precioGramo) || 0));
  const final = peso(Math.max(0, Number(e.precioFinal) || 0));
  const excedente = Math.max(0, final - base);
  const pct = Math.min(100, Math.max(0, Number(e.comisionPct) || 0));
  return {
    precioBase: base,
    precioFinal: final,
    excedente,
    comision: peso((excedente * pct) / 100),
    bajoBase: base > 0 && final < base,
  };
}

/** Devuelve el mensaje de error o null si la venta se puede guardar. */
export function validarVenta(v: {
  descripcion: string;
  artesanoId: string;
  precioFinal: number;
  metodo: string;
  partes?: ParteVenta[];
}): string | null {
  if (!v.descripcion.trim()) return 'Escribe qué se vendió';
  if (!v.artesanoId) return 'Elige quién hizo la pieza';
  if (!(peso(v.precioFinal) > 0)) return 'El precio final debe ser mayor a 0';
  if (!METODOS.some((m) => m.id === v.metodo)) return 'Elige el método de pago';
  for (const p of v.partes ?? []) {
    if (!p.inventarioId) return 'Hay una parte sin artículo del inventario';
    if (!Number.isInteger(p.cantidad) || p.cantidad <= 0) return 'La cantidad de cada parte debe ser un entero mayor a 0';
  }
  return null;
}

/* ───────── Caja del día ───────── */
export interface TotalesDia {
  ventas: number; // cantidad de ventas activas
  totalVendido: number;
  porMetodo: Record<MetodoPago, number>;
  comisiones: number;
  /** Efectivo que debe haber en la caja: base + ventas en efectivo. */
  esperadoEnCaja: number;
}

export function totalesDelDia(base: number, ventas: Pick<VentaCaja, 'estado' | 'precioFinal' | 'metodo' | 'comision'>[]): TotalesDia {
  const porMetodo: Record<MetodoPago, number> = { efectivo: 0, transferencia: 0, tarjeta: 0, otro: 0 };
  let total = 0;
  let comisiones = 0;
  let n = 0;
  for (const v of ventas) {
    if (v.estado !== 'activa') continue;
    n++;
    total += v.precioFinal;
    comisiones += v.comision;
    porMetodo[v.metodo] = (porMetodo[v.metodo] ?? 0) + v.precioFinal;
  }
  return { ventas: n, totalVendido: total, porMetodo, comisiones, esperadoEnCaja: peso(base) + porMetodo.efectivo };
}

/** Cierre: diferencia = contado − esperado (positivo = sobra, negativo = falta). */
export function calcularCierre(esperado: number, contado: number) {
  const diferencia = peso(contado) - peso(esperado);
  return { esperado: peso(esperado), contado: peso(contado), diferencia, cuadra: diferencia === 0 };
}

/* ───────── Fechas (Bogotá) ───────── */
/** AAAA-MM-DD en hora de Colombia. El llamador pasa `new Date()`; aquí no se lee el reloj. */
export function fechaBogota(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d);
}

/** HH:mm en hora de Colombia. */
export function horaBogota(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}

const aIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Semana de lunes a domingo que contiene la fecha dada (AAAA-MM-DD). */
export function semanaDe(fecha: string): { inicio: string; fin: string } {
  const [y, m, d] = fecha.split('-').map(Number);
  const ms = Date.UTC(y, (m || 1) - 1, d || 1);
  const dow = new Date(ms).getUTCDay(); // 0 = domingo
  const atras = (dow + 6) % 7; // días desde el lunes
  const inicio = ms - atras * 86_400_000;
  return { inicio: aIso(inicio), fin: aIso(inicio + 6 * 86_400_000) };
}

/* ───────── Liquidación semanal ───────── */
export interface LineaLiquidacion {
  artesanoId: string;
  nombre: string;
  piezas: number;
  totalVentas: number;
  excedente: number;
  comision: number;
}

/** Agrupa las ventas activas por artesano. Las ventas ya traen su comisión congelada. */
export function liquidarSemana(
  ventas: Pick<VentaCaja, 'estado' | 'artesanoId' | 'precioFinal' | 'excedente' | 'comision'>[],
  artesanos: Pick<Artesano, 'id' | 'nombre'>[],
): LineaLiquidacion[] {
  const nombres = new Map(artesanos.map((a) => [a.id, a.nombre]));
  const mapa = new Map<string, LineaLiquidacion>();
  for (const v of ventas) {
    if (v.estado !== 'activa') continue;
    const l =
      mapa.get(v.artesanoId) ??
      { artesanoId: v.artesanoId, nombre: nombres.get(v.artesanoId) ?? v.artesanoId, piezas: 0, totalVentas: 0, excedente: 0, comision: 0 };
    l.piezas++;
    l.totalVentas += v.precioFinal;
    l.excedente += v.excedente;
    l.comision += v.comision;
    mapa.set(v.artesanoId, l);
  }
  return Array.from(mapa.values()).sort((a, b) => b.comision - a.comision);
}