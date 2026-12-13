"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { cop, hoyISO, inicioMes, lunesDe } from "@/lib/caja/calc";
import type { Artesano, Venta } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Btn, Card, Field, Kpi, PageHeader, Vacio, inputCls, tdCls, thCls } from "./ui";

export default function VentasReportes() {
  const hoy = hoyISO();
  const [desde, setDesde] = useState(inicioMes(hoy));
  const [hasta, setHasta] = useState(hoy);
  const [artesano, setArtesano] = useState("");
  const [metodo, setMetodo] = useState("");
  const [q, setQ] = useState("");
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [artesanos, setArtesanos] = useState<Artesano[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [confirmar, setConfirmar] = useState("");

  useEffect(() => {
    api<Artesano[]>("/api/caja/artesanos").then(setArtesanos).catch(() => {});
  }, []);

  const params = useMemo(() => {
    const p = new URLSearchParams({ desde, hasta });
    if (artesano) p.set("artesano", artesano);
    if (metodo) p.set("metodo", metodo);
    return p;
  }, [desde, hasta, artesano, metodo]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setVentas(await api<Venta[]>(`/api/caja/ventas?${params}`));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, [params]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtradas = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return ventas;
    return ventas.filter((v) =>
      [v.descripcion, v.codigo, v.cliente, v.artesano].some((x) => x.toLowerCase().includes(t))
    );
  }, [ventas, q]);

  const total = filtradas.reduce((a, v) => a + v.precioFinal, 0);
  const comisiones = filtradas.reduce((a, v) => a + v.comision, 0);

  async function anular(id: string) {
    try {
      await enviar("/api/caja/ventas", "PATCH", { id });
      setConfirmar("");
      await cargar();
    } catch (e) {
      setError((e as Error).message);
      setConfirmar("");
    }
  }

  const rapido = (d: string, h: string) => {
    setDesde(d);
    setHasta(h);
  };
  const exportar = (periodo: "dia" | "semana" | "mes") =>
    `/api/caja/ventas/export?periodo=${periodo}&fecha=${hasta}`;

  return (
    <div>
      <PageHeader
        titulo="Ventas y reportes"
        subtitulo="Filtra, revisa y exporta las ventas"
        acciones={
          <>
            <a href={exportar("dia")}><Btn variant="ghost">CSV día</Btn></a>
            <a href={exportar("semana")}><Btn variant="ghost">CSV semana</Btn></a>
            <a href={exportar("mes")}><Btn variant="ghost">CSV mes</Btn></a>
          </>
        }
      />

      <Card className="mb-space-lg">
        <div className="flex flex-wrap gap-space-sm mb-space-md">
          <Btn variant="ghost" onClick={() => rapido(hoy, hoy)}>Hoy</Btn>
          <Btn variant="ghost" onClick={() => rapido(lunesDe(hoy), hoy)}>Esta semana</Btn>
          <Btn variant="ghost" onClick={() => rapido(inicioMes(hoy), hoy)}>Este mes</Btn>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-space-md">
          <Field label="Desde"><input type="date" className={inputCls} value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
          <Field label="Hasta"><input type="date" className={inputCls} value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
          <Field label="Artesano">
            <select className={inputCls} value={artesano} onChange={(e) => setArtesano(e.target.value)}>
              <option value="">Todos</option>
              {artesanos.map((a) => <option key={a.nombre}>{a.nombre}</option>)}
            </select>
          </Field>
          <Field label="Método">
            <select className={inputCls} value={metodo} onChange={(e) => setMetodo(e.target.value)}>
              <option value="">Todos</option>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </Field>
          <Field label="Buscar">
            <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Descripción, código, cliente" />
          </Field>
        </div>
      </Card>

      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}

      <div className="grid grid-cols-3 gap-space-md mb-space-lg">
        <Kpi label="Ventas" valor={String(filtradas.length)} />
        <Kpi label="Total vendido" valor={cop(total)} acento />
        <Kpi label="Comisiones" valor={cop(comisiones)} />
      </div>

      <Card className="!p-0 overflow-hidden">
        {cargando ? (
          <Vacio>Cargando…</Vacio>
        ) : filtradas.length === 0 ? (
          <Vacio>No hay ventas con esos filtros.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-outline-variant/40">
                  <th className={thCls}>Fecha</th>
                  <th className={thCls}>Artesano</th>
                  <th className={thCls}>Descripción</th>
                  <th className={thCls}>Método</th>
                  <th className={`${thCls} text-right`}>Total</th>
                  <th className={`${thCls} text-right`}>Comisión</th>
                  <th className={thCls}></th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((v) => (
                  <tr key={v.id} className="border-b border-outline-variant/20">
                    <td className={`${tdCls} whitespace-nowrap`}>{v.fecha} <span className="text-on-surface-variant">{v.hora}</span></td>
                    <td className={tdCls}>{v.artesano}</td>
                    <td className={tdCls}>
                      {v.descripcion}
                      {v.codigo && <span className="ml-2 text-on-surface-variant">#{v.codigo}</span>}
                    </td>
                    <td className={`${tdCls} capitalize`}>{v.metodo}</td>
                    <td className={`${tdCls} text-right`}>{cop(v.precioFinal)}</td>
                    <td className={`${tdCls} text-right text-primary`}>{cop(v.comision)}</td>
                    <td className={`${tdCls} text-right whitespace-nowrap`}>
                      {confirmar === v.id ? (
                        <span className="inline-flex gap-space-sm">
                          <Btn variant="danger" onClick={() => anular(v.id)}>Confirmar</Btn>
                          <Btn variant="ghost" onClick={() => setConfirmar("")}>No</Btn>
                        </span>
                      ) : (
                        <button className="text-on-surface-variant hover:text-error font-label-md text-label-md uppercase" onClick={() => setConfirmar(v.id)}>
                          Anular
                        </button>
                      )}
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