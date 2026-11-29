// 📁 RUTA: src/types/proveedor.ts   (ARCHIVO NUEVO)
// Tipos y listas compartidas entre el servidor (store/API) y el panel.

export const CATEGORIAS = ['Fabricante', 'Oro', 'Piedras', 'Empaques', 'Servicios', 'Otro'] as const;
export const METODOS = ['Efectivo', 'Transferencia', 'Nequi', 'Daviplata', 'Tarjeta', 'Oro en especie', 'Otro'] as const;

export type Condicion = 'contado' | 'credito';
export type EstadoProveedor = 'activo' | 'inactivo';
export type EstadoCompra = 'pendiente' | 'parcial' | 'pagado' | 'anulada';

export type Proveedor = {
  id: string;            // PRV-XXXXXX
  creado: string;        // ISO
  nombre: string;
  nit: string;
  contacto: string;      // persona de contacto
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  categoria: string;
  producto: string;      // qué le compras
  condiciones: Condicion;
  diasCredito: number;
  estado: EstadoProveedor;
  nota: string;
  actualizado: string;
};

/** Línea de la compra: descripción, cantidad (admite decimales, ej. gramos) y valor unitario */
export type ItemCompra = { d: string; c: number; v: number };

/** Abono a una compra */
export type PagoCompra = { id: string; f: string; v: number; m: string; n: string };

export type Compra = {
  id: string;            // CMP-XXXXXX
  creado: string;        // ISO
  fecha: string;         // AAAA-MM-DD (fecha de la compra)
  proveedorId: string;
  proveedor: string;     // nombre al momento de la compra
  factura: string;       // N° de factura / remisión del proveedor
  concepto: string;
  items: ItemCompra[];
  total: number;
  pagado: number;
  vence: string;         // AAAA-MM-DD (vacío = sin vencimiento)
  metodo: string;
  estado: EstadoCompra;
  nota: string;
  pagos: PagoCompra[];
  actualizado: string;
};

/** Datos de la tienda para el ticket (salen de la hoja Configuración) */
export type TiendaTicket = {
  nombre: string;
  encabezado: string;
  nit: string;
  telefono: string;
  correo: string;
  direccion: string;
  instagram: string;
  logo: string;
  url: string;
  qr: string;            // data:image/png;base64,... del enlace de la tienda
};

export type DatosProveedores = {
  proveedores: Proveedor[];
  compras: Compra[];
  tienda: TiendaTicket | null;
};