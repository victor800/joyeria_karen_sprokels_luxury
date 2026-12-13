// Utilidades puras (sirven en cliente y servidor)
import type { ItemVenta, ResumenDia, Venta } from "./types";

export const ZONA = "America/Bogota";

export function hoyISO(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);
}

export function horaActual(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function aUTC(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function sumarDias(iso: string, n: number): string {
  const dt = aUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

/** Lunes de la semana a la que pertenece la fecha */
export function lunesDe(iso: string): string {
  const dow = (aUTC(iso).getUTCDay() + 6) % 7; // lunes = 0
  return sumarDias(iso, -dow);
}

export function inicioMes(iso: string): string {
  return iso.slice(0, 8) + "01";
}

export function finMes(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export const cop = (n: number): string =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

export function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(aUTC(iso));
}

interface EntradaCalculo {
  gramos: number;
  precioGramo: number;
  items: ItemVenta[];
  precioFinal?: number; // precio manual (opcional)
  comisionPct: number;
}

/**
 * Precio base = gramos × precio del gramo + suma de partes/piezas.
 * Excedente = lo que el precio final supere al base.
 * Comisión = % del artesano sobre el base + excedente completo.
 */
export function calcularVenta(e: EntradaCalculo) {
  const partes = (e.items || []).reduce(
    (a, i) => a + (Number(i.cantidad) || 0) * (Number(i.precio) || 0),
    0
  );
  const precioBase = Math.round((e.gramos || 0) * (e.precioGramo || 0) + partes);
  const manual = e.precioFinal && e.precioFinal > 0 ? Math.round(e.precioFinal) : 0;
  const precioFinal = manual || precioBase;
  const excedente = Math.max(0, precioFinal - precioBase);
  const comision = Math.round((precioBase * (e.comisionPct || 0)) / 100 + excedente);
  return { precioBase, precioFinal, excedente, comision };
}

export function resumir(ventas: Venta[], base: number): ResumenDia {
  const v = ventas.filter((x) => !x.anulada);
  const suma = (arr: Venta[]) => arr.reduce((a, x) => a + x.precioFinal, 0);
  const efectivo = suma(v.filter((x) => x.metodo === "efectivo"));
  return {
    base,
    nVentas: v.length,
    totalVentas: suma(v),
    efectivo,
    transferencia: suma(v.filter((x) => x.metodo === "transferencia")),
    tarjeta: suma(v.filter((x) => x.metodo === "tarjeta")),
    comisiones: v.reduce((a, x) => a + x.comision, 0),
    esperadoEnCaja: base + efectivo,
  };
}