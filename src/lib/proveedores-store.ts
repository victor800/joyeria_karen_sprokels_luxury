// 📁 RUTA: src/lib/proveedores-store.ts   (REEMPLAZA TODO EL ARCHIVO)
// Guarda proveedores y compras en Google Sheets. Las pestañas se crean solas con sus encabezados.
//   "Proveedores"          A..P
//   "Compras_Proveedores"  A..P  (items y pagos se guardan como JSON)
import 'server-only';
import { hojas, SHEET_ID } from './google-sheets';
import {
  CATEGORIAS,
  type Compra,
  type Condicion,
  type EstadoCompra,
  type ItemCompra,
  type PagoCompra,
  type Proveedor,
} from '@/types/proveedor';

export const HOJA_PROV = 'Proveedores';
export const HOJA_COMP = 'Compras_Proveedores';

const ENC_PROV = [
  'id', 'creado', 'nombre', 'nit', 'contacto', 'telefono', 'correo', 'direccion',
  'ciudad', 'categoria', 'producto', 'condiciones', 'dias_credito', 'estado', 'nota', 'actualizado',
];
const ENC_COMP = [
  'id', 'creado', 'fecha', 'proveedor_id', 'proveedor', 'factura', 'concepto', 'items',
  'total', 'pagado', 'vence', 'metodo', 'estado', 'nota', 'pagos', 'actualizado',
];

/** Error de validación: la API responde 400 con este mensaje */
export class ErrorProveedor extends Error {}

type Entrada = Record<string, unknown>;

/* ───────────────────────── Utilidades ───────────────────────── */

const letra = (n: number) => String.fromCharCode(64 + n); // 1 → A (hasta Z)
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function fechaValida(v: string) {
  if (!FECHA.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

const txt = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
/** Pesos colombianos: solo dígitos ("1.500.000" → 1500000) */
const pesos = (v: unknown) => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  return Math.round(Number(String(v ?? '').replace(/[^\d]/g, '')) || 0);
};
/** Cantidad: admite decimales con coma o punto ("3,5" → 3.5) */
const cantidad = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : 0;
};
const nuevoId = (pref: string) => `${pref}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

function json<T>(raw: string, def: T): T {
  try {
    const v = JSON.parse(raw || '');
    return (v ?? def) as T;
  } catch {
    return def;
  }
}

/* ───────────────────────── Lectura / escritura genérica ───────────────────────── */

type Fila = { fila: number; v: Record<string, string> };

const aseguradas = new Set<string>();

/** Crea la pestaña (si no existe) y deja los encabezados en la fila 1 */
async function asegurarHoja(hoja: string, enc: string[]) {
  if (aseguradas.has(hoja)) return;
  const api = hojas();
  const spreadsheetId = SHEET_ID();
  const meta = await api.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties(sheetId,title)' });
  const existe = (meta.data.sheets ?? []).some((s) => s.properties?.title === hoja);
  if (!existe) {
    await api.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: hoja } } }] },
    });
  }
  const cab = await api.spreadsheets.values.get({ spreadsheetId, range: `'${hoja}'!A1:${letra(enc.length)}1` });
  if (!cab.data.values?.[0]?.length) {
    await api.spreadsheets.values.update({
      spreadsheetId,
      range: `'${hoja}'!A1:${letra(enc.length)}1`,
      valueInputOption: 'RAW',
      requestBody: { values: [enc] },
    });
  }
  aseguradas.add(hoja);
}

async function leerTabla(hoja: string, enc: string[]): Promise<Fila[]> {
  await asegurarHoja(hoja, enc);
  const res = await hojas().spreadsheets.values.get({
    spreadsheetId: SHEET_ID(),
    range: `'${hoja}'!A:${letra(enc.length)}`,
  });
  const filas = res.data.values ?? [];
  const out: Fila[] = [];
  filas.slice(1).forEach((r, i) => {
    const v: Record<string, string> = {};
    enc.forEach((k, j) => {
      v[k] = String(r[j] ?? '');
    });
    if (v.id) out.push({ fila: i + 2, v });
  });
  return out;
}

async function agregarFila(hoja: string, enc: string[], valores: (string | number)[]) {
  await asegurarHoja(hoja, enc);
  await hojas().spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: `'${hoja}'!A:${letra(enc.length)}`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [valores] },
  });
}

async function escribirFila(hoja: string, enc: string[], fila: number, valores: (string | number)[]) {
  await hojas().spreadsheets.values.update({
    spreadsheetId: SHEET_ID(),
    range: `'${hoja}'!A${fila}:${letra(enc.length)}${fila}`,
    valueInputOption: 'RAW',
    requestBody: { values: [valores] },
  });
}

async function borrarFilaHoja(hoja: string, fila: number) {
  const api = hojas();
  const spreadsheetId = SHEET_ID();
  const meta = await api.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties(sheetId,title)' });
  const sheetId = (meta.data.sheets ?? []).find((s) => s.properties?.title === hoja)?.properties?.sheetId;
  if (sheetId == null) throw new ErrorProveedor('No se encontró la pestaña en la hoja.');
  await api.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: fila - 1, endIndex: fila } } }],
    },
  });
}

/* ───────────────────────── Proveedores ───────────────────────── */

function aProveedor(v: Record<string, string>): Proveedor {
  return {
    id: v.id,
    creado: v.creado,
    nombre: v.nombre,
    nit: v.nit,
    contacto: v.contacto,
    telefono: v.telefono,
    correo: v.correo,
    direccion: v.direccion,
    ciudad: v.ciudad,
    categoria: v.categoria,
    producto: v.producto,
    condiciones: v.condiciones === 'credito' ? 'credito' : 'contado',
    diasCredito: Number(v.dias_credito) || 0,
    estado: v.estado === 'inactivo' ? 'inactivo' : 'activo',
    nota: v.nota,
    actualizado: v.actualizado,
  };
}

const deProveedor = (p: Proveedor): (string | number)[] => [
  p.id, p.creado, p.nombre, p.nit, p.contacto, p.telefono, p.correo, p.direccion,
  p.ciudad, p.categoria, p.producto, p.condiciones, p.diasCredito, p.estado, p.nota, p.actualizado,
];

function limpiarProveedor(e: Entrada): Omit<Proveedor, 'id' | 'creado' | 'actualizado'> {
  const nombre = txt(e.nombre, 120);
  if (!nombre) throw new ErrorProveedor('El nombre del proveedor es obligatorio.');
  const condiciones: Condicion = e.condiciones === 'credito' ? 'credito' : 'contado';
  const categoria = (CATEGORIAS as readonly string[]).includes(String(e.categoria)) ? String(e.categoria) : 'Otro';
  const dias = Math.min(365, Math.max(0, Math.round(Number(e.diasCredito) || 0)));
  return {
    nombre,
    nit: txt(e.nit, 30),
    contacto: txt(e.contacto, 80),
    telefono: txt(e.telefono, 30),
    correo: txt(e.correo, 120),
    direccion: txt(e.direccion, 160),
    ciudad: txt(e.ciudad, 60),
    categoria,
    producto: txt(e.producto, 160),
    condiciones,
    diasCredito: condiciones === 'credito' ? dias : 0,
    estado: e.estado === 'inactivo' ? 'inactivo' : 'activo',
    nota: txt(e.nota, 500),
  };
}

export async function listarProveedores(): Promise<Proveedor[]> {
  const filas = await leerTabla(HOJA_PROV, ENC_PROV);
  return filas
    .map((f) => aProveedor(f.v))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export async function crearProveedor(e: Entrada): Promise<Proveedor> {
  const ahora = new Date().toISOString();
  const p: Proveedor = { id: nuevoId('PRV'), creado: ahora, actualizado: ahora, ...limpiarProveedor(e) };
  await agregarFila(HOJA_PROV, ENC_PROV, deProveedor(p));
  return p;
}

export async function actualizarProveedor(idProv: string, e: Entrada): Promise<Proveedor> {
  const filas = await leerTabla(HOJA_PROV, ENC_PROV);
  const f = filas.find((x) => x.v.id === idProv);
  if (!f) throw new ErrorProveedor('Proveedor no encontrado.');
  const actual = aProveedor(f.v);
  const p: Proveedor = { ...actual, ...limpiarProveedor(e), actualizado: new Date().toISOString() };
  await escribirFila(HOJA_PROV, ENC_PROV, f.fila, deProveedor(p));
  return p;
}

export async function eliminarProveedor(idProv: string): Promise<void> {
  const [filas, compras] = await Promise.all([leerTabla(HOJA_PROV, ENC_PROV), leerTabla(HOJA_COMP, ENC_COMP)]);
  const f = filas.find((x) => x.v.id === idProv);
  if (!f) throw new ErrorProveedor('Proveedor no encontrado.');
  if (compras.some((c) => c.v.proveedor_id === idProv)) {
    throw new ErrorProveedor('Este proveedor tiene compras registradas. Márcalo como inactivo en lugar de eliminarlo.');
  }
  await borrarFilaHoja(HOJA_PROV, f.fila);
}

/* ───────────────────────── Compras ───────────────────────── */

function aCompra(v: Record<string, string>): Compra {
  const pagos = json<PagoCompra[]>(v.pagos, []);
  const items = json<ItemCompra[]>(v.items, []);
  return {
    id: v.id,
    creado: v.creado,
    fecha: v.fecha,
    proveedorId: v.proveedor_id,
    proveedor: v.proveedor,
    factura: v.factura,
    concepto: v.concepto,
    items,
    total: Number(v.total) || 0,
    pagado: pagos.reduce((s, p) => s + (Number(p.v) || 0), 0),
    vence: v.vence,
    metodo: v.metodo,
    estado: (['pendiente', 'parcial', 'pagado', 'anulada'] as const).includes(v.estado as EstadoCompra)
      ? (v.estado as EstadoCompra)
      : 'pendiente',
    nota: v.nota,
    pagos,
    actualizado: v.actualizado,
  };
}

const deCompra = (c: Compra): (string | number)[] => [
  c.id, c.creado, c.fecha, c.proveedorId, c.proveedor, c.factura, c.concepto, JSON.stringify(c.items),
  c.total, c.pagado, c.vence, c.metodo, c.estado, c.nota, JSON.stringify(c.pagos), c.actualizado,
];

function estadoDe(total: number, pagado: number, actual?: EstadoCompra): EstadoCompra {
  if (actual === 'anulada') return 'anulada';
  if (pagado >= total && total > 0) return 'pagado';
  if (pagado > 0) return 'parcial';
  return 'pendiente';
}

function limpiarItems(raw: unknown): ItemCompra[] {
  const arr = Array.isArray(raw) ? raw : [];
  const items = arr
    .map((x) => {
      const o = (x ?? {}) as Entrada;
      return { d: txt(o.d, 160), c: cantidad(o.c), v: pesos(o.v) };
    })
    .filter((i) => i.d && i.c > 0);
  if (!items.length) throw new ErrorProveedor('Agrega al menos un ítem con descripción y cantidad.');
  return items;
}

const totalDe = (items: ItemCompra[]) => items.reduce((s, i) => s + Math.round(i.c * i.v), 0);

async function proveedorPorId(idProv: string): Promise<Proveedor> {
  const filas = await leerTabla(HOJA_PROV, ENC_PROV);
  const f = filas.find((x) => x.v.id === idProv);
  if (!f) throw new ErrorProveedor('Selecciona un proveedor válido.');
  return aProveedor(f.v);
}

export async function listarCompras(): Promise<Compra[]> {
  const filas = await leerTabla(HOJA_COMP, ENC_COMP);
  return filas
    .map((f) => aCompra(f.v))
    .sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado));
}

export async function crearCompra(e: Entrada): Promise<Compra> {
  const prov = await proveedorPorId(String(e.proveedorId ?? ''));
  const fecha = txt(e.fecha, 10) || hoyBogota();
  if (!fechaValida(fecha)) throw new ErrorProveedor('La fecha de la compra no es válida.');
  const items = limpiarItems(e.items);
  const total = totalDe(items);
  if (total <= 0) throw new ErrorProveedor('El total de la compra debe ser mayor que cero.');

  let vence = txt(e.vence, 10);
  if (vence && !fechaValida(vence)) throw new ErrorProveedor('La fecha de vencimiento no es válida.');
  if (!vence && prov.condiciones === 'credito' && prov.diasCredito > 0) vence = sumarDias(fecha, prov.diasCredito);

  const metodo = txt(e.metodo, 40);
  const ahora = new Date().toISOString();
  const pagos: PagoCompra[] = [];
  const inicial = pesos(e.pagoInicial);
  if (inicial > 0) {
    if (inicial > total) throw new ErrorProveedor('El pago inicial no puede superar el total.');
    pagos.push({ id: nuevoId('PAG'), f: fecha, v: inicial, m: metodo || 'Efectivo', n: '' });
  }
  const pagado = pagos.reduce((s, p) => s + p.v, 0);

  const c: Compra = {
    id: nuevoId('CMP'),
    creado: ahora,
    fecha,
    proveedorId: prov.id,
    proveedor: prov.nombre,
    factura: txt(e.factura, 60),
    concepto: txt(e.concepto, 200),
    items,
    total,
    pagado,
    vence,
    metodo,
    estado: estadoDe(total, pagado),
    nota: txt(e.nota, 500),
    pagos,
    actualizado: ahora,
  };
  await agregarFila(HOJA_COMP, ENC_COMP, deCompra(c));
  return c;
}

async function buscarCompra(idCmp: string) {
  const filas = await leerTabla(HOJA_COMP, ENC_COMP);
  const f = filas.find((x) => x.v.id === idCmp);
  if (!f) throw new ErrorProveedor('Compra no encontrada.');
  return { fila: f.fila, compra: aCompra(f.v) };
}

async function guardarCompra(fila: number, c: Compra) {
  c.pagado = c.pagos.reduce((s, p) => s + p.v, 0);
  c.estado = estadoDe(c.total, c.pagado, c.estado);
  c.actualizado = new Date().toISOString();
  await escribirFila(HOJA_COMP, ENC_COMP, fila, deCompra(c));
  return c;
}

export async function actualizarCompra(idCmp: string, e: Entrada): Promise<Compra> {
  const { fila, compra } = await buscarCompra(idCmp);
  if (compra.estado === 'anulada') throw new ErrorProveedor('Una compra anulada no se puede editar.');

  const prov = await proveedorPorId(String(e.proveedorId ?? compra.proveedorId));
  const fecha = txt(e.fecha, 10) || compra.fecha;
  if (!fechaValida(fecha)) throw new ErrorProveedor('La fecha de la compra no es válida.');
  const items = limpiarItems(e.items);
  const total = totalDe(items);
  if (total < compra.pagado) {
    throw new ErrorProveedor('El total no puede ser menor a lo ya pagado. Elimina primero algún abono.');
  }
  const vence = txt(e.vence, 10);
  if (vence && !fechaValida(vence)) throw new ErrorProveedor('La fecha de vencimiento no es válida.');

  return guardarCompra(fila, {
    ...compra,
    fecha,
    proveedorId: prov.id,
    proveedor: prov.nombre,
    factura: txt(e.factura, 60),
    concepto: txt(e.concepto, 200),
    items,
    total,
    vence,
    metodo: txt(e.metodo, 40),
    nota: txt(e.nota, 500),
  });
}

export async function anularCompra(idCmp: string): Promise<Compra> {
  const { fila, compra } = await buscarCompra(idCmp);
  return guardarCompra(fila, { ...compra, estado: 'anulada' });
}

export async function eliminarCompra(idCmp: string): Promise<void> {
  const { fila } = await buscarCompra(idCmp);
  await borrarFilaHoja(HOJA_COMP, fila);
}

export async function registrarPagoCompra(idCmp: string, e: Entrada): Promise<Compra> {
  const { fila, compra } = await buscarCompra(idCmp);
  if (compra.estado === 'anulada') throw new ErrorProveedor('No puedes abonar a una compra anulada.');
  const valor = pesos(e.v);
  if (valor <= 0) throw new ErrorProveedor('El valor del abono debe ser mayor que cero.');
  const saldo = compra.total - compra.pagado;
  if (valor > saldo) throw new ErrorProveedor('El abono supera el saldo pendiente.');
  const f = txt(e.f, 10) || hoyBogota();
  if (!fechaValida(f)) throw new ErrorProveedor('La fecha del abono no es válida.');
  const pago: PagoCompra = { id: nuevoId('PAG'), f, v: valor, m: txt(e.m, 40) || 'Efectivo', n: txt(e.n, 200) };
  return guardarCompra(fila, { ...compra, pagos: [...compra.pagos, pago] });
}

export async function quitarPagoCompra(idCmp: string, idPago: string): Promise<Compra> {
  const { fila, compra } = await buscarCompra(idCmp);
  if (!compra.pagos.some((p) => p.id === idPago)) throw new ErrorProveedor('Abono no encontrado.');
  return guardarCompra(fila, { ...compra, pagos: compra.pagos.filter((p) => p.id !== idPago) });
}