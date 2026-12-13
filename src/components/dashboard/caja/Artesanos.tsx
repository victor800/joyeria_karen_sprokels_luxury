"use client";

import { useCallback, useEffect, useState } from "react";
import { cop, hoyISO, inicioMes } from "@/lib/caja/calc";
import type { Artesano, Venta } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Badge, Btn, Card, Field, PageHeader, Vacio, inputCls, tdCls, thCls } from "./ui";

interface Fila extends Artesano {
  pct: string; // valor editable
  sucio: boolean;
}

export default function Artesanos() {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState("");
  const [nuevo, setNuevo] = useState({ nombre: "", pct: "" });

  const cargar = useCallback(async () => {
    try {
      const [a, v] = await Promise.all([
        api<Artesano[]>("/api/caja/artesanos"),
        api<Venta[]>(`/api/caja/ventas?desde=${inicioMes(hoyISO())}&hasta=${hoyISO()}`),
      ]);
      setFilas(a.map((x) => ({ ...x, pct: String(x.comisionPct), sucio: false })));
      setVentas(v);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const editar = (nombre: string, patch: Partial<Fila>) =>
    setFilas((p) => p.map((f) => (f.nombre === nombre ? { ...f, ...patch, sucio: true } : f)));

  async function guardar(nombre: string, pct: string, activo: boolean) {
    setGuardando(nombre);
    try {
      await enviar("/api/caja/artesanos", "PUT", { nombre, comisionPct: Number(pct), activo });
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando("");
    }
  }

  async function agregar() {
    await guardar(nuevo.nombre, nuevo.pct || "0", true);
    setNuevo({ nombre: "", pct: "" });
  }

  const delMes = (nombre: string) => {
    const v = ventas.filter((x) => x.artesano === nombre);
    return { n: v.length, total: v.reduce((a, x) => a + x.precioFinal, 0), com: v.reduce((a, x) => a + x.comision, 0) };
  };

  return (
    <div>
      <PageHeader
        titulo="Artesanos y comisiones"
        subtitulo="Porcentaje base de cada artesano. Se suma al excedente sobre el precio base."
      />
      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}

      <Card className="!p-0 overflow-hidden mb-space-lg">
        {filas.length === 0 ? (
          <Vacio>Cargando…</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-outline-variant/40">
                  <th className={thCls}>Artesano</th>
                  <th className={thCls}>Comisión %</th>
                  <th className={`${thCls} text-right`}>Ventas del mes</th>
                  <th className={`${thCls} text-right`}>Vendido</th>
                  <th className={`${thCls} text-right`}>Comisión del mes</th>
                  <th className={thCls}>Estado</th>
                  <th className={thCls}></th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => {
                  const m = delMes(f.nombre);
                  return (
                    <tr key={f.nombre} className="border-b border-outline-variant/20">
                      <td className={tdCls}>{f.nombre}</td>
                      <td className={tdCls}>
                        <input type="number" min={0} max={100} step="0.5" className={`${inputCls} !w-24`}
                          value={f.pct} onChange={(e) => editar(f.nombre, { pct: e.target.value })} />
                      </td>
                      <td className={`${tdCls} text-right`}>{m.n}</td>
                      <td className={`${tdCls} text-right`}>{cop(m.total)}</td>
                      <td className={`${tdCls} text-right text-primary`}>{cop(m.com)}</td>
                      <td className={tdCls}>
                        <button onClick={() => editar(f.nombre, { activo: !f.activo })}>
                          <Badge tono={f.activo ? "ok" : "neutro"}>{f.activo ? "Activo" : "Inactivo"}</Badge>
                        </button>
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <Btn variant="ghost" disabled={!f.sucio || guardando === f.nombre}
                          onClick={() => guardar(f.nombre, f.pct, f.activo)}>
                          {guardando === f.nombre ? "…" : "Guardar"}
                        </Btn>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="max-w-xl">
        <h2 className="font-title-md text-title-md text-on-surface mb-space-md">Agregar artesano</h2>
        <div className="grid grid-cols-[1fr_120px_auto] gap-space-md items-end">
          <Field label="Nombre">
            <input className={inputCls} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
          </Field>
          <Field label="Comisión %">
            <input type="number" min={0} max={100} step="0.5" className={inputCls} value={nuevo.pct}
              onChange={(e) => setNuevo({ ...nuevo, pct: e.target.value })} />
          </Field>
          <Btn disabled={!nuevo.nombre.trim()} onClick={agregar}>Agregar</Btn>
        </div>
      </Card>
    </div>
  );
}