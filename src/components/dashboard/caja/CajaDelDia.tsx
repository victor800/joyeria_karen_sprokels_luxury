// 📁 RUTA: src/components/dashboard/caja/CajaDelDia.tsx  (REEMPLAZA TODO EL ARCHIVO)
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cop, fechaLarga } from "@/lib/caja/calc";
import { AUTORIZAN, type Cierre, type DiaResp } from "@/lib/caja/types";
import { api, enviar } from "./api";
import Historial from "./Historial";
import { Aviso, Vacio } from "./ui";

const egresoVacio = { tipo: "gasto", valor: "", concepto: "", por: "", recibe: "" };

function Fila({ k, v, total }: { k: string; v: string; total?: boolean }) {
  return (
    <div className={total ? "cj-fila total" : "cj-fila"}>
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

function Quien({ valor, cambiar }: { valor: string; cambiar: (v: string) => void }) {
  return (
    <select required value={valor} onChange={(e) => cambiar(e.target.value)}>
      <option value="">Selecciona…</option>
      {AUTORIZAN.map((n) => <option key={n}>{n}</option>)}
    </select>
  );
}

export default function CajaDelDia() {
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [ultimo, setUltimo] = useState<Cierre | null>(null);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [base, setBase] = useState("");
  const [nombre, setNombre] = useState("");
  const [eg, setEg] = useState(egresoVacio);
  const [ocupado, setOcupado] = useState(false);
  const [vista, setVista] = useState<"hoy" | "historial">("hoy");
  const [reabre, setReabre] = useState("");
  const [corr, setCorr] = useState<{ base: string; usuario: string; corrige: string } | null>(null);

  const cargar = useCallback(async () => {
    try {
      setDia(await api<DiaResp>("/api/caja/dia"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    cargar();
    api<Cierre[]>("/api/caja/cierres").then((c) => setUltimo(c[0] ?? null)).catch(() => {});
  }, [cargar]);

  async function mandar(url: string, datos: object, mensaje: string, limpiar: () => void, metodo: "POST" | "PATCH" | "PUT" = "POST") {
    setOcupado(true);
    setError("");
    setExito("");
    try {
      await enviar(url, metodo, datos);
      limpiar();
      setExito(mensaje);
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  if (!dia) {
    return error ? <Aviso>{error}</Aviso> : <Vacio>Cargando caja…</Vacio>;
  }

  const { apertura, cierre, resumen, ventas } = dia;
  const movimientos = dia.movimientos ?? [];
  const salidas = resumen.salidas ?? 0;
  const estado = cierre ? "Cerrada" : apertura ? "Abierta" : "Sin abrir";
  const activa = !!apertura && !cierre;

  const porArtesano = new Map<string, { n: number; total: number; com: number }>();
  for (const v of ventas.filter((x) => !x.anulada)) {
    const a = porArtesano.get(v.artesano) ?? { n: 0, total: 0, com: 0 };
    porArtesano.set(v.artesano, { n: a.n + 1, total: a.total + v.precioFinal, com: a.com + v.comision });
  }

  const tarjetas = [
    ["Base inicial", cop(resumen.base), apertura ? `Abrió ${apertura.abiertoPor}` : "Sin abrir"],
    ["Ventas del día", cop(resumen.totalVentas), `${resumen.nVentas} ventas`],
    ["Egresos", cop(salidas), `${movimientos.length} registros`],
    ["Efectivo en caja", cop(resumen.esperadoEnCaja), "Base + efectivo - egresos"],
  ];

  return (
    <div>
      <header className="cj-cab">
        <div>
          <h1>Caja del día</h1>
          <p>
            {fechaLarga(dia.fecha)}
            {apertura && `, abierta a las ${new Date(apertura.ts).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" })}`}
          </p>
        </div>
        <div className="cj-acciones">
          <span className={`cj-estado ${apertura ? estado.toLowerCase() : ""}`}>{estado}</span>
          {activa && (
            <>
              <Link className="cj-btn" href="/dashboard/caja/registrar">Registrar venta</Link>
              <a className="cj-btn" href="#egreso">Sacar dinero</a>
              <Link className="cj-btn" href="/dashboard/caja/cierres">Cerrar caja</Link>
            </>
          )}
        </div>
      </header>

      {error && <Aviso>{error}</Aviso>}
      {exito && <Aviso tipo="ok">{exito}</Aviso>}

      <nav className="cj-tabs">
        <button type="button" aria-pressed={vista === "hoy"} onClick={() => setVista("hoy")}>Hoy</button>
        <button type="button" aria-pressed={vista === "historial"} onClick={() => setVista("historial")}>Historial de cajas</button>
        {activa && (
          <button type="button" onClick={() => setCorr({ base: String(resumen.base), usuario: apertura.abiertoPor, corrige: "" })}>
            Corregir apertura
          </button>
        )}
      </nav>

      {vista === "historial" ? <Historial /> : (
      <>
      {corr && activa && (
        <form className="cj-caja cj-form" onSubmit={(e) => {
          e.preventDefault();
          mandar("/api/caja/dia", { ...corr, base: Number(corr.base) }, "Apertura corregida", () => setCorr(null), "PATCH");
        }}>
          <h2>Corregir apertura</h2>
          <fieldset disabled={ocupado}>
            <label>Base correcta
              <input type="number" min={0} required value={corr.base} onChange={(e) => setCorr({ ...corr, base: e.target.value })} />
            </label>
            <label>Abrió<Quien valor={corr.usuario} cambiar={(usuario) => setCorr({ ...corr, usuario })} /></label>
            <label>Corrige<Quien valor={corr.corrige} cambiar={(corrige) => setCorr({ ...corr, corrige })} /></label>
            <button className="cj-btn">Guardar cambio</button>
            <button type="button" className="cj-btn" onClick={() => setCorr(null)}>Cancelar</button>
          </fieldset>
        </form>
      )}

      {cierre && (
        <form className="cj-caja cj-form" onSubmit={(e) => {
          e.preventDefault();
          mandar("/api/caja/dia", { autoriza: reabre }, "Caja reabierta", () => setReabre(""), "PUT");
        }}>
          <h2>¿Hubo un error? Reabrir la caja de hoy</h2>
          <label>Autoriza<Quien valor={reabre} cambiar={setReabre} /></label>
          <button className="cj-btn" disabled={ocupado}>Reabrir caja</button>
        </form>
      )}

      <div className="cj-kpis">
        {tarjetas.map(([t, v, nota]) => (
          <div key={t}>
            <span>{t}</span>
            <strong>{v}</strong>
            <small>{nota}</small>
          </div>
        ))}
      </div>

      {!apertura && (
        <div className="cj-dos">
          <form
            className="cj-caja cj-form"
            onSubmit={(e) => {
              e.preventDefault();
              mandar("/api/caja/dia", { base: Number(base), usuario: nombre }, "Caja abierta", () => setBase(""));
            }}
          >
            <h2>Abrir caja</h2>
            <label>Quién abre<Quien valor={nombre} cambiar={setNombre} /></label>
            <label>Base en efectivo (COP)
              <input type="number" min={0} required value={base} onChange={(e) => setBase(e.target.value)} />
            </label>
            <button className="cj-btn" disabled={ocupado}>Abrir caja</button>
          </form>
          <section className="cj-caja">
            <h2>Último cierre</h2>
            {ultimo ? (
              <>
                <Fila k="Fecha" v={ultimo.fecha} />
                <Fila k="Cerró" v={ultimo.cerradoPor} />
                <Fila k="Efectivo contado" v={cop(ultimo.contado)} />
                <Fila k="Diferencia" v={cop(ultimo.diferencia)} total />
              </>
            ) : (
              <p>Todavía no hay cierres anteriores.</p>
            )}
          </section>
        </div>
      )}

      <div className="cj-dos">
        <form
          id="egreso"
          className="cj-caja cj-form"
          onSubmit={(e) => {
            e.preventDefault();
            mandar("/api/caja/movimientos", { ...eg, valor: Number(eg.valor) }, "Egreso registrado", () => setEg(egresoVacio));
          }}
        >
          <h2>Sacar dinero de la caja</h2>
          {!activa && <p>{cierre ? "La caja ya está cerrada." : "Abre la caja para registrar egresos."}</p>}
          <fieldset disabled={!activa || ocupado}>
            <label>Tipo
              <select value={eg.tipo} onChange={(e) => setEg({ ...eg, tipo: e.target.value })}>
                <option value="gasto">Gasto</option>
                <option value="retiro">Retiro</option>
              </select>
            </label>
            <label>Valor (COP)
              <input type="number" min={1} required value={eg.valor} onChange={(e) => setEg({ ...eg, valor: e.target.value })} />
            </label>
            <label className="ancho">Concepto
              <input required placeholder="Para qué se saca el dinero" value={eg.concepto}
                onChange={(e) => setEg({ ...eg, concepto: e.target.value })} />
            </label>
            <label>Autoriza<Quien valor={eg.por} cambiar={(por) => setEg({ ...eg, por })} /></label>
            <label>Se entrega a
              <input value={eg.recibe} onChange={(e) => setEg({ ...eg, recibe: e.target.value })} />
            </label>
            <button className="cj-btn ancho">Registrar egreso</button>
          </fieldset>
          <p>La fecha y la hora se guardan automáticamente.</p>
        </form>

        <section className="cj-caja">
          <h2>Cuadre de caja</h2>
          <Fila k="Base inicial" v={cop(resumen.base)} />
          <Fila k="Ventas en efectivo" v={cop(resumen.efectivo)} />
          <Fila k="Egresos" v={`- ${cop(salidas)}`} />
          <Fila k="Efectivo esperado" v={cop(resumen.esperadoEnCaja)} total />
          <Fila k="Transferencias" v={cop(resumen.transferencia)} />
          <Fila k="Tarjeta" v={cop(resumen.tarjeta)} />
          <Fila k="Comisiones de hoy" v={cop(resumen.comisiones)} />
          {cierre && (
            <>
              <Fila k="Cerrada por" v={cierre.cerradoPor} />
              <Fila k="Efectivo contado" v={cop(cierre.contado)} />
              <Fila k="Diferencia" v={cop(cierre.diferencia)} total />
              {cierre.nota && <p>Nota: {cierre.nota}</p>}
            </>
          )}
        </section>
      </div>

      <section className="cj-caja">
        <h2>Egresos de hoy</h2>
        {movimientos.length === 0 ? (
          <Vacio>No se ha sacado dinero hoy.</Vacio>
        ) : (
          <div className="cj-tabla">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th><th>Hora</th><th>Tipo</th><th>Concepto</th><th>Autoriza</th><th>Recibe</th>
                  <th className="num">Valor</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.id}>
                    <td>{m.fecha}</td><td>{m.hora}</td><td>{m.tipo === "gasto" ? "Gasto" : "Retiro"}</td>
                    <td>{m.concepto}</td><td>{m.por}</td><td>{m.recibe}</td>
                    <td className="num">{cop(m.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                    <td>{v.hora}</td><td>{v.artesano}</td><td>{v.descripcion}</td><td>{v.metodo}</td>
                    <td className="num">{cop(v.precioFinal)}</td><td className="num">{cop(v.comision)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {porArtesano.size > 0 && (
        <section className="cj-caja">
          <h2>Resumen por artesano</h2>
          {[...porArtesano].map(([n, a]) => (
            <Fila key={n} k={`${n}: ${a.n} ventas, ${cop(a.total)}`} v={`Comisión ${cop(a.com)}`} />
          ))}
        </section>
      )}
      </>
      )}
    </div>
  );
}