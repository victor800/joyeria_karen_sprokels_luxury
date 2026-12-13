// 📁 RUTA: src/lib/caja/stock.ts  (ARCHIVO NUEVO)
import { actualizarItem, listarInventario } from "@/lib/inventario";
import { actualizarPrenda, listarPrendas } from "@/lib/prendas";
import { HttpError } from "./http";
import type { ItemVenta } from "./types";

/** signo -1 descuenta (venta); signo 1 devuelve (anulación). Valida todo antes de escribir. */
export async function moverStock(items: ItemVenta[], signo: 1 | -1) {
  const usados = new Map<string, number>();
  for (const i of items) if (i.codigo) usados.set(i.codigo, (usados.get(i.codigo) ?? 0) + i.cantidad);
  if (!usados.size) return;

  const [inv, prendas] = await Promise.all([listarInventario(), listarPrendas()]);
  const cambios: (() => Promise<unknown>)[] = [];

  for (const [codigo, n] of usados) {
    const i = inv.find((x) => x.id === codigo);
    const p = prendas.find((x) => x.codigo === codigo);
    if (!i && !p) continue; // código escrito a mano
    const nuevo = (i ? i.existencias : Number(p!.stock) || 0) + signo * n;
    if (nuevo < 0) throw new HttpError(409, `No hay suficiente stock de ${i?.nombre ?? p!.nombre}`);
    cambios.push(() =>
      i ? actualizarItem(i.id, { existencias: nuevo }) : actualizarPrenda(p!.id, { stock: String(nuevo) })
    );
  }
  for (const cambiar of cambios) await cambiar();
}