// 📁 RUTA: src/lib/caja/aperturas.ts  (ARCHIVO NUEVO)
import { actualizar, leer } from "./sheets";
import { HttpError } from "./http";

const TAB = "Caja_Aperturas";
const H = ["fecha", "base", "abiertoPor", "ts", "corregidoPor", "corregidoTs"];

export const listarAperturas = () => leer(TAB, H);

export async function corregirApertura(fecha: string, base: number, abre: string, corrige: string) {
  if (!(base >= 0)) throw new HttpError(400, "La base no es válida");
  const f = (await listarAperturas()).find((x) => x.fecha === fecha);
  if (!f) throw new HttpError(404, "La caja no está abierta");
  await actualizar(TAB, H, f._row, {
    ...f, base: Math.round(base), abiertoPor: abre, corregidoPor: corrige, corregidoTs: new Date().toISOString(),
  });
}