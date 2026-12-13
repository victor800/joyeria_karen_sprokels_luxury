"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { calcularVenta, cop } from "@/lib/caja/calc";
import type { Artesano, DiaResp, ItemVenta, Metodo, TipoVenta } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso, Btn, Card, Field, PageHeader, inputCls } from "./ui";

const itemVacio = (): ItemVenta => ({ codigo: "", descripcion: "", cantidad: 1, precio: 0 });
const vacio = {
  artesano: "",
  tipo: "inventario" as TipoVenta,
  descripcion: "",
  codigo: "",
  gramos: "",
  precioGramo: "",
  precioManual: "",
  metodo: "efectivo" as Metodo,
  cliente: "",
};

// Busca números "de precio" dentro de /api/hans/config (precio del oro 18k/24k, etc.)
function candidatos(obj: unknown, prefijo = ""): { k: string; v: number }[] {
  if (!obj || typeof obj !== "object") return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const num = typeof v === "string" ? Number(v) : v;
    if (typeof num === "number" && num > 1000) return [{ k: prefijo + k, v: num }];
    if (v && typeof v === "object") return candidatos(v, prefijo + k + ".");
    return [];
  });
}

export default function RegistrarVenta() {
  const [artesanos, setArtesanos] = useState<Artesano[]>([]);
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [f, setF] = useState(vacio);
  const [items, setItems] = useState<ItemVenta[]>([]);
  const [precios, setPrecios] = useState<{ k: string; v: number }[]>([]);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<Artesano[]>("/api/caja/artesanos").then((a) => setArtesanos(a.filter((x) => x.activo))).catch((e) => setError(e.message));
    api<DiaResp>("/api/caja/dia").then(setDia).catch(() => {});
    api<unknown>("/api/hans/config").then((c) => setPrecios(candidatos(c).slice(0, 4))).catch(() => {});
  }, []);

  const art = artesanos.find((a) => a.nombre === f.artesano);
  const calc = useMemo(
    () =>
      calcularVenta({
        gramos: Number(f.gramos) || 0,
        precioGramo: Number(f.precioGramo) || 0,
        items,
        precioFinal: f.precioManual ? Number(f.precioManual) : undefined,
        comisionPct: art?.comisionPct ?? 0,
      }),
    [f, items, art]
  );

  const set = (k: keyof typeof vacio, v: string) => setF((p) => ({ ...p, [k]: v }));
  const setItem = (i: number, patch: Partial<ItemVenta>) =>
    setItems((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function guardar() {
    setError("");
    setExito("");
    setEnviando(true);
    try {
      await enviar("/api/caja/ventas", "POST", {
        artesano: f.artesano,
        tipo: f.tipo,
        descripcion: f.descripcion,
        codigo: f.codigo,
        items,
        gramos: Number(f.gramos) || 0,
        precioGramo: Number(f.precioGramo) || 0,
        precioFinal: f.precioManual ? Number(f.precioManual) : undefined,
        metodo: f.metodo,
        cliente: f.cliente,
      });
      setExito(`Venta registrada por ${cop(calc.precioFinal)}`);
      setF({ ...vacio, precioGramo: f.precioGramo, artesano: f.artesano });
      setItems([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const bloqueada = dia && (!dia.apertura || !!dia.cierre);
  const puedeGuardar = !!f.artesano && !!f.descripcion.trim() && calc.precioFinal > 0 && !bloqueada && !enviando;

  return (
    <div>
      <PageHeader titulo="Registrar venta" subtitulo="La comisión se calcula automáticamente según el artesano" />

      {bloqueada && (
        <div className="mb-space-md">
          <Aviso>
            {dia?.cierre ? "La caja de hoy ya fue cerrada." : "Primero debes abrir la caja del día."}{" "}
            <Link href="/dashboard/caja" className="underline">Ir a Caja del día</Link>
          </Aviso>
        </div>
      )}
      {error && <div className="mb-space-md"><Aviso>{error}</Aviso></div>}
      {exito && <div className="mb-space-md"><Aviso tipo="ok">{exito}</Aviso></div>}

      <div className="grid lg:grid-cols-[1fr_340px] gap-space-lg items-start">
        <Card className="space-y-space-md">
          <div className="grid sm:grid-cols-2 gap-space-md">
            <Field label="Quién hizo la pieza">
              <select className={inputCls} value={f.artesano} onChange={(e) => set("artesano", e.target.value)}>
                <option value="">Selecciona…</option>
                {artesanos.map((a) => (
                  <option key={a.nombre} value={a.nombre}>{a.nombre} · {a.comisionPct}%</option>
                ))}
              </select>
            </Field>
            <Field label="Tipo de venta">
              <div className="flex rounded-lg border border-outline-variant overflow-hidden">
                {(["inventario", "medida"] as TipoVenta[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set("tipo", t)}
                    className={`flex-1 px-3 py-2 font-label-lg text-label-lg uppercase transition-colors ${
                      f.tipo === t ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    {t === "inventario" ? "Inventario" : "A medida"}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="grid sm:grid-cols-[1fr_160px] gap-space-md">
            <Field label="Descripción">
              <input className={inputCls} value={f.descripcion} onChange={(e) => set("descripcion", e.target.value)}
                placeholder={f.tipo === "medida" ? "Manilla diamantada con dije" : "Cadena cubana 50 cm"} />
            </Field>
            <Field label="Código (opcional)">
              <input className={inputCls} value={f.codigo} onChange={(e) => set("codigo", e.target.value)} />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-space-md">
            <Field label="Gramos">
              <input type="number" min={0} step="0.01" inputMode="decimal" className={inputCls}
                value={f.gramos} onChange={(e) => set("gramos", e.target.value)} />
            </Field>
            <Field label="Precio por gramo (COP)">
              <input type="number" min={0} inputMode="numeric" className={inputCls}
                value={f.precioGramo} onChange={(e) => set("precioGramo", e.target.value)} />
            </Field>
          </div>
          {precios.length > 0 && (
            <div className="flex flex-wrap gap-space-sm -mt-space-sm">
              {precios.map((p) => (
                <button key={p.k} type="button" onClick={() => set("precioGramo", String(p.v))}
                  className="rounded-full border border-outline-variant px-3 py-1 font-body-sm text-body-sm text-on-surface-variant hover:border-primary hover:text-primary">
                  {p.k}: {cop(p.v)}
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-md text-label-md uppercase text-on-surface-variant">
                {f.tipo === "medida" ? "Partes de la pieza (balines, dijes…)" : "Piezas del inventario"}
              </span>
              <Btn variant="ghost" type="button" onClick={() => setItems((p) => [...p, itemVacio()])}>+ Agregar</Btn>
            </div>
            {items.length === 0 && (
              <p className="font-body-sm text-body-sm text-on-surface-variant">Sin partes. Se usará solo gramos × precio.</p>
            )}
            <div className="space-y-space-sm">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-[90px_1fr_70px_110px_auto] gap-space-sm items-center">
                  <input className={inputCls} placeholder="Código" value={it.codigo} onChange={(e) => setItem(i, { codigo: e.target.value })} />
                  <input className={inputCls} placeholder="Descripción" value={it.descripcion} onChange={(e) => setItem(i, { descripcion: e.target.value })} />
                  <input type="number" min={1} className={inputCls} value={it.cantidad} onChange={(e) => setItem(i, { cantidad: Number(e.target.value) })} />
                  <input type="number" min={0} className={inputCls} placeholder="Precio" value={it.precio || ""} onChange={(e) => setItem(i, { precio: Number(e.target.value) })} />
                  <button type="button" aria-label="Quitar" onClick={() => setItems((p) => p.filter((_, j) => j !== i))}
                    className="px-2 text-on-surface-variant hover:text-error">✕</button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-space-md">
            <Field label="Precio final manual (opcional)" nota="Lo que exceda el precio base cuenta como comisión">
              <input type="number" min={0} inputMode="numeric" className={inputCls}
                value={f.precioManual} onChange={(e) => set("precioManual", e.target.value)} />
            </Field>
            <Field label="Método de pago">
              <select className={inputCls} value={f.metodo} onChange={(e) => set("metodo", e.target.value)}>
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="tarjeta">Tarjeta</option>
              </select>
            </Field>
          </div>

          <Field label="Cliente (opcional)">
            <input className={inputCls} value={f.cliente} onChange={(e) => set("cliente", e.target.value)} />
          </Field>
        </Card>

        <Card className="lg:sticky lg:top-space-lg">
          <h2 className="font-title-md text-title-md text-on-surface mb-space-md">Resumen</h2>
          <dl className="space-y-space-sm font-body-md text-body-md">
            <Fila k="Precio base" v={cop(calc.precioBase)} />
            <Fila k="Excedente" v={cop(calc.excedente)} />
            <Fila k={`Comisión (${art?.comisionPct ?? 0}% + excedente)`} v={cop(calc.comision)} acento />
          </dl>
          <div className="my-space-md border-t border-outline-variant/40" />
          <div className="flex items-baseline justify-between">
            <span className="font-label-md text-label-md uppercase text-on-surface-variant">Total</span>
            <span className="font-headline-md text-headline-md text-primary">{cop(calc.precioFinal)}</span>
          </div>
          <Btn className="w-full mt-space-lg" disabled={!puedeGuardar} onClick={guardar}>
            {enviando ? "Guardando…" : "Registrar venta"}
          </Btn>
        </Card>
      </div>
    </div>
  );
}

function Fila({ k, v, acento }: { k: string; v: string; acento?: boolean }) {
  return (
    <div className="flex justify-between gap-space-md">
      <dt className="text-on-surface-variant">{k}</dt>
      <dd className={acento ? "text-primary" : "text-on-surface"}>{v}</dd>
    </div>
  );
}