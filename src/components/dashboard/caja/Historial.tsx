// 📁 RUTA: src/components/dashboard/caja/Historial.tsx  (ARCHIVO NUEVO)
"use client";

import { useEffect, useState } from "react";
import { cop } from "@/lib/caja/calc";
import type { Cierre } from "@/lib/caja/types";
import { api } from "./api";
import { Aviso, Vacio } from "./ui";

type Turno = { fecha: string; base: number; abrio: string; abierta: string; corrigio: string; cierre: Cierre | null };
const hora = (ts?: string) =>
  ts ? new Date(ts).toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" }) : "";

export default function Historial() {
  const [filas, setFilas] = useState<Turno[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Turno[]>("/api/caja/historial").then(setFilas).catch((e) => setError(e.message));
  }, []);

  if (error) return <Aviso>{error}</Aviso>;
  if (!filas) return <Vacio>Cargando historial…</Vacio>;

  return (
    <section className="cj-caja">
      <h2>Historial de aperturas y cierres</h2>
      <div className="cj-tabla">
        <table>
          <thead>
            <tr>
              <th>Fecha</th><th>Apertura</th><th className="num">Base</th><th>Cierre</th>
              <th className="num">Ventas</th><th className="num">Contado</th><th className="num">Diferencia</th><th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.fecha}>
                <td>{f.fecha}</td>
                <td>{f.abrio}, {hora(f.abierta)}{f.corrigio && <small> (corrigió {f.corrigio})</small>}</td>
                <td className="num">{cop(f.base)}</td>
                <td>{f.cierre ? `${f.cierre.cerradoPor}, ${hora(f.cierre.ts)}` : ""}</td>
                <td className="num">{f.cierre ? cop(f.cierre.totalVentas) : ""}</td>
                <td className="num">{f.cierre ? cop(f.cierre.contado) : ""}</td>
                <td className="num">{f.cierre ? cop(f.cierre.diferencia) : ""}</td>
                <td><span className={`cj-estado ${f.cierre ? "cerrada" : "abierta"}`}>{f.cierre ? "Cerrada" : "Sin cerrar"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}