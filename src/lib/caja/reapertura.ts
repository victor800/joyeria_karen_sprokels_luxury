// 📁 RUTA: src/lib/caja/reapertura.ts  (ARCHIVO NUEVO)
import { actualizar, agregar, leer } from "./sheets";
import { HttpError } from "./http";

const CIERRES = [
  "fecha", "base", "nVentas", "totalVentas", "efectivo", "transferencia", "tarjeta",
  "comisiones", "esperado", "contado", "diferencia", "cerradoPor", "nota", "ts",
];

/** Guarda copia del cierre en Caja_Reaperturas y vacía la fila, para poder volver a cerrar */
export async function reabrirCaja(fecha: string, autoriza: string) {
  const f = (await leer("Caja_Cierres", CIERRES)).find((x) => x.fecha === fecha);
  if (!f) throw new HttpError(409, "La caja de hoy no está cerrada");
  await agregar("Caja_Reaperturas", [...CIERRES, "reabiertoPor", "reabiertoTs"], {
    ...f, reabiertoPor: autoriza, reabiertoTs: new Date().toISOString(),
  });
  await actualizar("Caja_Cierres", CIERRES, f._row, {});
}