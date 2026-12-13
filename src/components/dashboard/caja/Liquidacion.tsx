"use client";

import { useCallback, useEffect, useState } from "react";
import { cop, hoyISO, lunesDe, sumarDias } from "@/lib/caja/calc";
import type { FilaLiquidacion } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Badge, Btn, Card, Kpi, PageHeader, Vacio, tdCls, thCls } from "./ui";

interface Resp {
  semana: string;
  hasta: string;
  filas: FilaLiquidacion[];
}

export default function Liquidacion() {
  const [semana, setSemana] = useState(lunesDe(hoyISO()));
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState("");
  const [confirmar, setConfirmar] = useState("");

  const cargar = useCallback(async () => {
    try {
      setData(await api<Resp>(`/api/caja/liquidacion?semana=${semana}`));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [semana]);

  useEffect(() => {
    setData(null);
    cargar();
  }, [cargar]);

  async function pagar(artesano: string) {
    try {
      await enviar("/api/caja/liquidacion", "POST", { semana, artesano });
      setConfirmar("");
      await cargar();
    } catch (e) {
      setError((e as Error).message);
      setConfirmar("");
    }
  }

  const filas = data?.filas ?? [];
  const totalCom = filas.reduce((a, f) => a + f.comision, 0);
  const pendiente = filas.filter((f) => !f.pagado).reduce((a, f) => a + f.comision, 0);

  return (
    <div>
      <PageHeader
        titulo="Liquidación semanal"
        subtitulo={data ? `Del ${data.semana} al ${data.hasta}` : "Cargando…"}
        acciones={
          <>
            <Btn variant="ghost" onClick={() => setSemana(sumarDias(semana, -7))}>← Anterior</Btn>
            <Btn variant="ghost" onClick={() => setSemana(lunesDe(hoyISO()))}>Esta semana</Btn>
            <Btn variant="ghost" onClick={() => setSemana(sumarDias(semana, 7))}>Siguiente →</Btn>
          </>
        }
      />

      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}

      <div className="grid grid-cols-2 gap-space-md mb-space-lg">
        <Kpi label="Comisiones de la semana" valor={cop(totalCom)} />
        <Kpi label="Pendiente por pagar" valor={cop(pendiente)} acento />
      </div>

      <Card className="!p-0 overflow-hidden">
        {!data ? (
          <Vacio>Cargando…</Vacio>
        ) : filas.length === 0 ? (
          <Vacio>No hay ventas en esta semana.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-outline-variant/40">
                  <th className={thCls}>Artesano</th>
                  <th className={`${thCls} text-right`}>Ventas</th>
                  <th className={`${thCls} text-right`}>Vendido</th>
                  <th className={`${thCls} text-right`}>A pagar</th>
                  <th className={thCls}>Estado</th>
                  <th className={thCls}></th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.artesano} className="border-b border-outline-variant/20">
                    <td className={tdCls}>{f.artesano}</td>
                    <td className={`${tdCls} text-right`}>{f.ventas}</td>
                    <td className={`${tdCls} text-right`}>{cop(f.totalVendido)}</td>
                    <td className={`${tdCls} text-right text-primary`}>{cop(f.comision)}</td>
                    <td className={tdCls}>
                      {f.pagado ? <Badge tono="ok">Pagado {f.fechaPago}</Badge> : <Badge tono="alerta">Pendiente</Badge>}
                    </td>
                    <td className={`${tdCls} text-right whitespace-nowrap`}>
                      {!f.pagado &&
                        (confirmar === f.artesano ? (
                          <span className="inline-flex gap-space-sm">
                            <Btn onClick={() => pagar(f.artesano)}>Confirmar pago</Btn>
                            <Btn variant="ghost" onClick={() => setConfirmar("")}>No</Btn>
                          </span>
                        ) : (
                          <Btn variant="ghost" onClick={() => setConfirmar(f.artesano)}>Marcar pagado</Btn>
                        ))}
                    </td>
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