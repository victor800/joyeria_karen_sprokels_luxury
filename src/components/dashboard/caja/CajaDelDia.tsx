"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cop, fechaLarga } from "@/lib/caja/calc";
import type { DiaResp } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Badge, Btn, Card, Field, Kpi, PageHeader, Vacio, inputCls, tdCls, thCls } from "./ui";

export default function CajaDelDia() {
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [error, setError] = useState("");
  const [base, setBase] = useState("");
  const [abriendo, setAbriendo] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setDia(await api<DiaResp>("/api/caja/dia"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function abrir() {
    setAbriendo(true);
    try {
      await enviar("/api/caja/dia", "POST", { base: Number(base) });
      setBase("");
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAbriendo(false);
    }
  }

  if (!dia) {
    return error ? <Aviso>{error}</Aviso> : <Vacio>Cargando caja…</Vacio>;
  }

  const { apertura, cierre, resumen, ventas } = dia;
  const estado = cierre ? "Cerrada" : apertura ? "Abierta" : "Sin abrir";

  return (
    <div>
      <PageHeader
        titulo="Caja del día"
        subtitulo={fechaLarga(dia.fecha)}
        acciones={
          <>
            <Badge tono={cierre ? "neutro" : apertura ? "ok" : "alerta"}>{estado}</Badge>
            {apertura && !cierre && (
              <Link href="/dashboard/caja/registrar">
                <Btn>Registrar venta</Btn>
              </Link>
            )}
          </>
        }
      />

      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}

      {!apertura ? (
        <Card className="max-w-md">
          <h2 className="font-title-md text-title-md text-on-surface mb-space-md">Abrir caja</h2>
          <Field label="Base de dinero (COP)" nota="Efectivo con el que arranca la caja hoy">
            <input
              type="number"
              min={0}
              inputMode="numeric"
              className={inputCls}
              value={base}
              onChange={(e) => setBase(e.target.value)}
              placeholder="200000"
            />
          </Field>
          <Btn className="mt-space-md" onClick={abrir} disabled={abriendo || base === ""}>
            {abriendo ? "Abriendo…" : "Abrir caja"}
          </Btn>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
            <Kpi label="Base inicial" valor={cop(resumen.base)} nota={`Abrió ${apertura.abiertoPor}`} />
            <Kpi label="Ventas del día" valor={cop(resumen.totalVentas)} nota={`${resumen.nVentas} ventas`} acento />
            <Kpi label="Efectivo esperado" valor={cop(resumen.esperadoEnCaja)} nota="Base + ventas en efectivo" />
            <Kpi label="Comisiones" valor={cop(resumen.comisiones)} nota="Acumuladas hoy" />
          </div>

          <div className="grid grid-cols-3 gap-space-md mb-space-lg">
            <Kpi label="Efectivo" valor={cop(resumen.efectivo)} />
            <Kpi label="Transferencia" valor={cop(resumen.transferencia)} />
            <Kpi label="Tarjeta" valor={cop(resumen.tarjeta)} />
          </div>

          <Card className="!p-0 overflow-hidden">
            <div className="flex items-center justify-between px-space-lg py-space-md border-b border-outline-variant/40">
              <h2 className="font-title-md text-title-md text-on-surface">Ventas de hoy</h2>
              {!cierre && (
                <Link href="/dashboard/caja/cierres">
                  <Btn variant="ghost">Ir a cierre</Btn>
                </Link>
              )}
            </div>
            {ventas.length === 0 ? (
              <Vacio>Aún no hay ventas registradas hoy.</Vacio>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-outline-variant/40">
                      <th className={thCls}>Hora</th>
                      <th className={thCls}>Artesano</th>
                      <th className={thCls}>Descripción</th>
                      <th className={thCls}>Método</th>
                      <th className={`${thCls} text-right`}>Total</th>
                      <th className={`${thCls} text-right`}>Comisión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ventas.map((v) => (
                      <tr key={v.id} className={`border-b border-outline-variant/20 ${v.anulada ? "opacity-40 line-through" : ""}`}>
                        <td className={tdCls}>{v.hora}</td>
                        <td className={tdCls}>{v.artesano}</td>
                        <td className={tdCls}>{v.descripcion}</td>
                        <td className={`${tdCls} capitalize`}>{v.metodo}</td>
                        <td className={`${tdCls} text-right`}>{cop(v.precioFinal)}</td>
                        <td className={`${tdCls} text-right text-primary`}>{cop(v.comision)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}