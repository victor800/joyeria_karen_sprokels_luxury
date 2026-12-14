// 📁 RUTA: src/app/api/caja/catalogo/route.ts  (ARCHIVO NUEVO)
import { handle, ok } from "@/lib/caja/http";
import { listarVentas } from "@/lib/caja/store";
import { TEJIDOS } from "@/lib/caja/types";
import { leerConfig } from "@/lib/configuracion";
import { listarInventario } from "@/lib/inventario";
import { listarPrendas } from "@/lib/prendas";

export const dynamic = "force-dynamic";
const num = (v?: string) => Number(String(v ?? "").replace(/\D/g, "")) || 0;

export function GET() {
  return handle(async () => {
    const [cfg, inv, prendas] = await Promise.all([leerConfig(), listarInventario(), listarPrendas()]);
    const productos = [
      ...inv.map((i) => ({
        origen: "Inventario", codigo: i.id, nombre: i.nombre, categoria: i.categoria, medida: "",
        quilate: i.quilate, peso: i.peso, stock: i.existencias, foto: i.foto_url,
        precio: num(i.precio_manual) || i.precio,
      })),
      ...prendas.map((p) => ({
        origen: "Prendas", codigo: p.codigo, nombre: p.nombre, categoria: p.categoria, medida: p.tamano,
        quilate: p.quilate, peso: p.peso, stock: Number(p.stock) || 0, foto: p.foto_url, precio: p.precio,
      })),
    ];
    const usados = (await listarVentas()).map((v) => v.tejido ?? "").filter(Boolean);
    return ok({ tejidos: [...new Set([...TEJIDOS, ...usados])], productos, oro: { nacional: num(cfg.p18n), italiano: num(cfg.p18i), fecha: cfg.oro_actualizado || "" } });
  });
}