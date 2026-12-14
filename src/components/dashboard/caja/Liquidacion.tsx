// 📁 RUTA: src/components/dashboard/caja/Liquidacion.tsx  (REEMPLAZA TODO EL ARCHIVO)
"use client";

import { useCallback, useEffect, useState } from "react";
import { cop, hoyISO, lunesDe, sumarDias } from "@/lib/caja/calc";
import type { FilaLiquidacion } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Vacio } from "./ui";

type Resp = { semana: string; hasta: string; filas: FilaLiquidacion[] };

export default function Liquidacion() {
  const [semana, setSemana] = useState(lunesDe(hoyISO()));
  const [data, setData] = useState<Resp | null>(null);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("todos");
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
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setConfirmar("");
    }
  }

  const conComision = (data?.filas ?? []).filter((f) => f.comision > 0);
  const filas = conComision.filter((f) =>
    f.artesano.toLowerCase().includes(q.toLowerCase()) && (estado === "todos" || (estado === "pagado") === f.pagado));
  const suma = (l: FilaLiquidacion[]) => l.reduce((a, f) => a + f.comision, 0);

  return (
    <div>
      <header className="cj-cab">
        <div>
          <h1>Liquidación semanal</h1>
          <p>{data ? `Del ${data.semana} al ${data.hasta}` : "Cargando…"}</p>
        </div>
        <div className="cj-acciones">
          <button type="button" className="cj-btn" onClick={() => setSemana(sumarDias(semana, -7))}>Anterior</button>
          <button type="button" className="cj-btn" onClick={() => setSemana(lunesDe(hoyISO()))}>Esta semana</button>
          <button type="button" className="cj-btn" onClick={() => setSemana(sumarDias(semana, 7))}>Siguiente</button>
        </div>
      </header>

      {error && <Aviso>{error}</Aviso>}

      <section className="cj-caja cj-form">
        <fieldset>
          <label>Semana (elige cualquier día)
            <input type="date" value={semana} onChange={(e) => e.target.value && setSemana(lunesDe(e.target.value))} />
          </label>
          <label>Buscar artesano
            <input value={q} placeholder="Nombre" onChange={(e) => setQ(e.target.value)} />
          </label>
          <label>Estado
            <select value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="todos">Todos</option><option value="pendiente">Pendiente</option><option value="pagado">Pagado</option>
            </select>
          </label>
        </fieldset>
      </section>

      <div className="cj-kpis">
        <div><span>Comisiones de la semana</span><strong>{cop(suma(conComision))}</strong></div>
        <div><span>Pendiente por pagar</span><strong>{cop(suma(conComision.filter((f) => !f.pagado)))}</strong></div>
      </div>

      <section className="cj-caja">
        {!data ? <Vacio>Cargando…</Vacio> : filas.length === 0 ? <Vacio>No hay comisiones con esos filtros.</Vacio> : (
          <div className="cj-tabla">
            <table>
              <thead>
                <tr><th>Artesano</th><th className="num">Trabajos</th><th className="num">Vendido</th><th className="num">A pagar</th><th>Estado</th><th></th></tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.artesano}>
                    <td>{f.artesano}</td>
                    <td className="num">{f.ventas}</td>
                    <td className="num">{cop(f.totalVendido)}</td>
                    <td className="num"><b>{cop(f.comision)}</b></td>
                    <td><span className={`cj-estado ${f.pagado ? "abierta" : ""}`}>{f.pagado ? `Pagado ${f.fechaPago}` : "Pendiente"}</span></td>
                    <td className="num">
                      {!f.pagado && (confirmar === f.artesano
                        ? <><button type="button" className="cj-btn" onClick={() => pagar(f.artesano)}>Confirmar pago</button>{" "}
                            <button type="button" className="cj-btn" onClick={() => setConfirmar("")}>No</button></>
                        : <button type="button" className="cj-btn" onClick={() => setConfirmar(f.artesano)}>Marcar pagado</button>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}