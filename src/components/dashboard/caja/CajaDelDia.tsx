// 📁 RUTA: src/components/dashboard/caja/CajaDelDia.tsx  (REEMPLAZA TODO EL ARCHIVO)
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cop, fechaLarga } from "@/lib/caja/calc";
import type { DiaResp } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Vacio } from "./ui";

function Fila({ k, v, total }: { k: string; v: string; total?: boolean }) {
  return (
    <div className={total ? "cj-fila total" : "cj-fila"}>
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

export default function CajaDelDia() {
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [error, setError] = useState("");
  const [base, setBase] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const [nombre, setNombre] = useState("");
  const [mov, setMov] = useState({ tipo: "gasto", concepto: "", valor: "", por: "" });
  const [guardando, setGuardando] = useState(false);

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
      await enviar("/api/caja/dia", "POST", { base: Number(base), usuario: nombre.trim() });
      setBase("");
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAbriendo(false);
    }
  }

  async function guardarMov() {
    setGuardando(true);
    try {
      await enviar("/api/caja/movimientos", "POST", { ...mov, valor: Number(mov.valor) });
      setMov({ ...mov, concepto: "", valor: "" });
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  if (!dia) {
    return error ? <Aviso>{error}</Aviso> : <Vacio>Cargando caja…</Vacio>;
  }

  const { apertura, cierre, resumen, ventas, movimientos } = dia;
  const estado = cierre ? "Cerrada" : apertura ? "Abierta" : "Sin abrir";

  return (
    <div>
      <header className="cj-cab">
        <div>
          <h1>Caja del día</h1>
          <p>{fechaLarga(dia.fecha)}</p>
        </div>
        <span className={`cj-estado ${estado === "Sin abrir" ? "" : estado.toLowerCase()}`}>{estado}</span>
      </header>

      {error && <Aviso>{error}</Aviso>}

      {!apertura ? (
        <form
          className="cj-caja cj-abrir"
          onSubmit={(e) => {
            e.preventDefault();
            abrir();
          }}
        >
          <h2>Abrir caja</h2>
          <label htmlFor="nombre">Nombre de quien abre</label>
          <input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <label htmlFor="base">Efectivo con el que arranca la caja (COP)</label>
          <input id="base" type="number" min={0} inputMode="numeric" value={base} placeholder="200000"
            onChange={(e) => setBase(e.target.value)} />
          <button className="cj-btn" disabled={abriendo || base === "" || !nombre.trim()}>
            {abriendo ? "Abriendo…" : "Abrir caja"}
          </button>
        </form>
      ) : (
        <>
          <section className="cj-turno">
            <div>
              <span>Abierta por</span>
              <strong>{apertura.abiertoPor}</strong>
            </div>
            <div>
              <span>Hora de apertura</span>
              <strong>
                {new Date(apertura.ts).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" })}
              </strong>
            </div>
            {cierre && (
              <div>
                <span>Cerrada por</span>
                <strong>{cierre.cerradoPor}</strong>
              </div>
            )}
            <div className="grande">
              <span>Efectivo esperado en caja</span>
              <strong>{cop(resumen.esperadoEnCaja)}</strong>
            </div>
          </section>

          <div className="cj-dos">
            <section className="cj-caja">
              <h2>Efectivo en caja</h2>
              <Fila k="Base inicial" v={cop(resumen.base)} />
              <Fila k="Ventas en efectivo" v={cop(resumen.efectivo)} />
              <Fila k="Gastos y retiros" v={`- ${cop(resumen.salidas ?? 0)}`} />
              <Fila k="Efectivo esperado" v={cop(resumen.esperadoEnCaja)} total />
              {cierre && (
                <>
                  <Fila k="Efectivo contado" v={cop(cierre.contado)} />
                  <Fila k="Diferencia" v={cop(cierre.diferencia)} total />
                  {cierre.nota && <p>Nota del cierre: {cierre.nota}</p>}
                </>
              )}
            </section>

            <section className="cj-caja">
              <h2>Ventas por método de pago</h2>
              <Fila k="Efectivo" v={cop(resumen.efectivo)} />
              <Fila k="Transferencia" v={cop(resumen.transferencia)} />
              <Fila k="Tarjeta" v={cop(resumen.tarjeta)} />
              <Fila k={`Total (${resumen.nVentas} ventas)`} v={cop(resumen.totalVentas)} total />
              <Fila k="Comisiones de hoy" v={cop(resumen.comisiones)} />
            </section>
          </div>

          <section className="cj-caja">
            <h2>Gastos y retiros</h2>
            {movimientos.map((m) => (
              <Fila key={m.id} k={`${m.hora} · ${m.tipo === "gasto" ? "Gasto" : "Retiro"}: ${m.concepto} (${m.por})`} v={cop(m.valor)} />
            ))}
            {movimientos.length === 0 && <p>No hay salidas de dinero hoy.</p>}
            {!cierre && (
              <form className="cj-mov" onSubmit={(e) => { e.preventDefault(); guardarMov(); }}>
                <select aria-label="Tipo" value={mov.tipo} onChange={(e) => setMov({ ...mov, tipo: e.target.value })}>
                  <option value="gasto">Gasto</option>
                  <option value="retiro">Retiro</option>
                </select>
                <input aria-label="Concepto" placeholder="Concepto" required value={mov.concepto}
                  onChange={(e) => setMov({ ...mov, concepto: e.target.value })} />
                <input aria-label="Valor" placeholder="Valor" type="number" min={1} required value={mov.valor}
                  onChange={(e) => setMov({ ...mov, valor: e.target.value })} />
                <input aria-label="Registrado por" placeholder="Registrado por" required value={mov.por}
                  onChange={(e) => setMov({ ...mov, por: e.target.value })} />
                <button className="cj-btn" disabled={guardando}>{guardando ? "Guardando…" : "Registrar"}</button>
              </form>
            )}
          </section>

          <section className="cj-caja">
            <h2>Ventas de hoy</h2>
            {ventas.length === 0 ? (
              <Vacio>Aún no hay ventas registradas hoy.</Vacio>
            ) : (
              <div className="cj-tabla">
                <table>
                  <thead>
                    <tr>
                      <th>Hora</th><th>Artesano</th><th>Descripción</th><th>Método</th>
                      <th className="num">Total</th><th className="num">Comisión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ventas.map((v) => (
                      <tr key={v.id} className={v.anulada ? "anulada" : ""}>
                        <td>{v.hora}</td>
                        <td>{v.artesano}</td>
                        <td>{v.descripcion}</td>
                        <td>{v.metodo}</td>
                        <td className="num">{cop(v.precioFinal)}</td>
                        <td className="num">{cop(v.comision)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {!cierre && (
            <div className="cj-cab">
              <Link className="cj-btn" href="/dashboard/caja/registrar">Registrar venta</Link>
              <Link className="cj-btn" href="/dashboard/caja/cierres">Cerrar caja</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}