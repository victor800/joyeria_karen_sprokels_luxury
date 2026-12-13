// 📁 RUTA: src/lib/caja/movimientos.ts  (REEMPLAZA TODO EL ARCHIVO)
import { agregar, leer } from "./sheets";
import { horaActual, hoyISO } from "./calc";
import { HttpError } from "./http";
import { AUTORIZAN, type Movimiento, type TipoMovimiento } from "./types";

const TAB = "Caja_Movimientos";
const H = ["id", "fecha", "hora", "tipo", "concepto", "valor", "por", "recibe"];

export async function listarMovimientos(fecha: string): Promise<Movimiento[]> {
  return (await leer(TAB, H))
    .filter((f) => f.fecha === fecha)
    .map((f) => ({
      id: f.id, fecha: f.fecha, hora: f.hora, tipo: f.tipo as TipoMovimiento,
      concepto: f.concepto, valor: Number(f.valor) || 0, por: f.por, recibe: f.recibe,
    }));
}

export const totalSalidas = (m: Movimiento[]) => m.reduce((a, x) => a + x.valor, 0);

export async function crearMovimiento(
  tipo: TipoMovimiento, concepto: string, valor: number, por: string, recibe: string
) {
  if (tipo !== "gasto" && tipo !== "retiro") throw new HttpError(400, "Tipo inválido");
  if (!concepto.trim()) throw new HttpError(400, "El concepto es obligatorio");
  if (!(valor > 0)) throw new HttpError(400, "El valor debe ser mayor a 0");
  if (!AUTORIZAN.includes(por)) throw new HttpError(400, "Selecciona quién autoriza");
  const m: Movimiento = {
    id: `E-${Date.now().toString(36)}`.toUpperCase(),
    fecha: hoyISO(),
    hora: horaActual(),
    tipo,
    concepto: concepto.trim(),
    valor: Math.round(valor),
    por,
    recibe: recibe.trim(),
  };
  await agregar(TAB, H, m as unknown as Record<string, unknown>);
  return m;
}