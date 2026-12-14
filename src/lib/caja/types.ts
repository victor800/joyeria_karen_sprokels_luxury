// 📁 RUTA: src/lib/caja/types.ts  (REEMPLAZA TODO EL ARCHIVO)
export type Metodo = "efectivo" | "transferencia" | "tarjeta";
export type TipoVenta = "inventario" | "medida" | "cliente";
export type TipoMovimiento = "gasto" | "retiro";

/** Personas que pueden abrir la caja y autorizar egresos */
export const AUTORIZAN = ["Karen", "Hans"];

/** Quienes venden piezas del catálogo */
export const VENDEDORES = ["Karen", "Hans", "Leidy"];

export const TEJIDOS = [
  "Macramé sencillo", "Macramé doble", "Zigzag", "Rolex", "Romano triple carril",
  "Romano doble", "Guayas pulsera", "Guayas collar", "Camándulas", "Serpiente",
];

export interface ItemVenta {
  codigo: string;
  descripcion: string;
  cantidad: number;
  precio: number; // precio unitario
}

export interface Venta {
  id: string;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm
  artesano: string;
  tipo: TipoVenta;
  descripcion: string;
  codigo: string;
  items: ItemVenta[];
  gramos: number;
  precioGramo: number;
  precioBase: number;
  precioFinal: number;
  excedente: number;
  comisionPct: number;
  comision: number;
  metodo: Metodo;
  cliente: string;
  tipoOro?: string;
  tejido?: string;
  valorTejido?: number;
  anulada: boolean;
  semana: string; // lunes de la semana
}

export interface Movimiento {
  id: string;
  fecha: string;
  hora: string;
  tipo: TipoMovimiento;
  concepto: string;
  valor: number;
  por: string; // quien autoriza
  recibe: string; // a quién se entrega
}

export interface Apertura {
  fecha: string;
  base: number;
  abiertoPor: string;
  ts: string;
}

export interface Artesano {
  nombre: string;
  comisionPct: number;
  activo: boolean;
}

export interface ResumenDia {
  base: number;
  nVentas: number;
  totalVentas: number;
  efectivo: number;
  transferencia: number;
  tarjeta: number;
  comisiones: number;
  esperadoEnCaja: number; // base + efectivo - salidas
  salidas?: number;
}

export interface Cierre {
  fecha: string;
  base: number;
  nVentas: number;
  totalVentas: number;
  efectivo: number;
  transferencia: number;
  tarjeta: number;
  comisiones: number;
  esperado: number;
  contado: number;
  diferencia: number;
  cerradoPor: string;
  nota: string;
  ts: string;
}

export interface FilaLiquidacion {
  artesano: string;
  ventas: number;
  totalVendido: number;
  comision: number;
  pagado: boolean;
  fechaPago: string;
}

export interface DiaResp {
  fecha: string;
  apertura: Apertura | null;
  cierre: Cierre | null;
  ventas: Venta[];
  movimientos: Movimiento[];
  resumen: ResumenDia;
}