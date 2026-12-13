"use client";

import { useCallback, useEffect, useState } from "react";
import { cop, fechaLarga } from "@/lib/caja/calc";
import type { Cierre, DiaResp } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Badge, Btn, Card, Field, Kpi, PageHeader, Vacio, inputCls, tdCls, thCls } from "./ui";

export default function Cierres() {
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [historial, setHistorial] = useState<Cierre[]>([]);
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [d, h] = await Promise.all([api<DiaResp>("/api/caja/dia"), api<Cierre[]>("/api/caja/cierres")]);
      setDia(d);
      setHistorial(h);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cerrar() {
    setEnviando(true);
    try {
      await enviar("/api/caja/cierres", "POST", { contado: Number(contado), nota });
      setContado("");
      setNota("");
      setConfirmar(false);
      await cargar();
    } catch (e) {
      setError((e as Error).message);
      setConfirmar(false);
    } finally {
      setEnviando(false);
    }
  }

  const r = dia?.resumen;
  const diferencia = r && contado !== "" ? Number(contado) - r.esperadoEnCaja : null;

  return (
    <div>
      <PageHeader titulo="Cierres de caja" subtitulo={dia ? fechaLarga(dia.fecha) : "Cargando…"} />
      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}

      {dia && (
        <div className="mb-space-lg">
          {!dia.apertura ? (
            <Aviso>La caja de hoy aún no se ha abierto.</Aviso>
          ) : dia.cierre ? (
            <Aviso tipo="ok">La caja de hoy ya fue cerrada por {dia.cierre.cerradoPor}.</Aviso>
          ) : (
            r && (
              <Card>
                <h2 className="font-title-md text-title-md text-on-surface mb-space-md">Cerrar caja de hoy</h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
                  <Kpi label="Base" valor={cop(r.base)} />
                  <Kpi label="Ventas totales" valor={cop(r.totalVentas)} nota={`${r.nVentas} ventas`} />
                  <Kpi label="Efectivo esperado" valor={cop(r.esperadoEnCaja)} acento />
                  <Kpi label="Comisiones" valor={cop(r.comisiones)} />
                </div>
                <div className="grid sm:grid-cols-2 gap-space-md max-w-2xl">
                  <Field label="Efectivo contado (COP)">
                    <input type="number" min={0} inputMode="numeric" className={inputCls} value={contado}
                      onChange={(e) => { setContado(e.target.value); setConfirmar(false); }} />
                  </Field>
                  <Field label="Diferencia">
                    <div className={`${inputCls} ${diferencia === null ? "" : diferencia === 0 ? "text-primary" : "text-error"}`}>
                      {diferencia === null ? "—" : `${diferencia > 0 ? "+" : ""}${cop(diferencia)}`}
                    </div>
                  </Field>
                </div>
                <div className="mt-space-md max-w-2xl">
                  <Field label="Nota (opcional)">
                    <textarea className={inputCls} rows={2} value={nota} onChange={(e) => setNota(e.target.value)} />
                  </Field>
                </div>
                <div className="mt-space-md flex gap-space-sm">
                  {confirmar ? (
                    <>
                      <Btn onClick={cerrar} disabled={enviando}>{enviando ? "Cerrando…" : "Confirmar cierre"}</Btn>
                      <Btn variant="ghost" onClick={() => setConfirmar(false)}>Cancelar</Btn>
                    </>
                  ) : (
                    <Btn disabled={contado === ""} onClick={() => setConfirmar(true)}>Cerrar caja</Btn>
                  )}
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-space-sm">
                  Al cerrar ya no podrás registrar ni anular ventas de hoy.
                </p>
              </Card>
            )
          )}
        </div>
      )}

      <Card className="!p-0 overflow-hidden">
        <div className="px-space-lg py-space-md border-b border-outline-variant/40">
          <h2 className="font-title-md text-title-md text-on-surface">Historial</h2>
        </div>
        {historial.length === 0 ? (
          <Vacio>Aún no hay cierres.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-outline-variant/40">
                  <th className={thCls}>Fecha</th>
                  <th className={`${thCls} text-right`}>Ventas</th>
                  <th className={`${thCls} text-right`}>Esperado</th>
                  <th className={`${thCls} text-right`}>Contado</th>
                  <th className={thCls}>Diferencia</th>
                  <th className={thCls}>Cerró</th>
                  <th className={thCls}>Nota</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((c) => (
                  <tr key={c.fecha} className="border-b border-outline-variant/20">
                    <td className={`${tdCls} whitespace-nowrap`}>{c.fecha}</td>
                    <td className={`${tdCls} text-right`}>{cop(c.totalVentas)}</td>
                    <td className={`${tdCls} text-right`}>{cop(c.esperado)}</td>
                    <td className={`${tdCls} text-right`}>{cop(c.contado)}</td>
                    <td className={tdCls}>
                      <Badge tono={c.diferencia === 0 ? "ok" : "alerta"}>
                        {c.diferencia > 0 ? "+" : ""}{cop(c.diferencia)}
                      </Badge>
                    </td>
                    <td className={tdCls}>{c.cerradoPor}</td>
                    <td className={`${tdCls} text-on-surface-variant`}>{c.nota}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}