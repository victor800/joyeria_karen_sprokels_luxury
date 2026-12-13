// 📁 RUTA: src/components/dashboard/caja/RegistrarVenta.tsx  (REEMPLAZA TODO EL ARCHIVO)
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { calcularVenta, cop } from "@/lib/caja/calc";
import type { Artesano, DiaResp, ItemVenta, Metodo, TipoVenta } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso } from "./ui";

type Producto = {
  origen: string; codigo: string; nombre: string; categoria: string; medida: string;
  quilate: string; peso: string; stock: number; foto: string; precio: number;
};
type Catalogo = { productos: Producto[]; oro: { nacional: number; italiano: number; fecha: string } };

const vacio = { artesano: "", tipo: "inventario" as TipoVenta, descripcion: "", gramos: "", precioGramo: "", precioManual: "", metodo: "efectivo" as Metodo, cliente: "" };
const unicos = (l: string[]) => [...new Set(l.filter(Boolean))].sort();

export default function RegistrarVenta() {
  const [artesanos, setArtesanos] = useState<Artesano[]>([]);
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [cat, setCat] = useState<Catalogo | null>(null);
  const [f, setF] = useState(vacio);
  const [items, setItems] = useState<ItemVenta[]>([]);
  const [filtro, setFiltro] = useState({ q: "", categoria: "", medida: "", origen: "Inventario" });
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<Artesano[]>("/api/caja/artesanos").then((a) => setArtesanos(a.filter((x) => x.activo))).catch((e) => setError(e.message));
    api<DiaResp>("/api/caja/dia").then(setDia).catch((e) => setError(e.message));
    api<Catalogo>("/api/caja/catalogo").then(setCat).catch((e) => setError(e.message));
  }, []);

  const art = artesanos.find((a) => a.nombre === f.artesano);
  const calc = calcularVenta({
    gramos: Number(f.gramos) || 0, precioGramo: Number(f.precioGramo) || 0, items,
    precioFinal: f.precioManual ? Number(f.precioManual) : undefined, comisionPct: art?.comisionPct ?? 0,
  });
  const set = (k: keyof typeof vacio, v: string) => setF((p) => ({ ...p, [k]: v }));

  const delOrigen = (cat?.productos ?? []).filter((p) => p.origen === filtro.origen);
  const lista = delOrigen.filter((p) =>
    (!filtro.categoria || p.categoria === filtro.categoria) &&
    (!filtro.medida || p.medida === filtro.medida) &&
    `${p.nombre} ${p.codigo}`.toLowerCase().includes(filtro.q.toLowerCase()));
  const medidas = unicos(delOrigen.map((p) => p.medida));

  function elegir(p: Producto) {
    setItems((l) => [...l, { codigo: p.codigo, descripcion: p.nombre, cantidad: 1, precio: p.precio }]);
    if (!f.descripcion) set("descripcion", p.nombre);
    setAbierto(false);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setExito("");
    setEnviando(true);
    try {
      await enviar("/api/caja/ventas", "POST", {
        ...f, codigo: items[0]?.codigo ?? "", items, gramos: Number(f.gramos) || 0,
        precioGramo: Number(f.precioGramo) || 0, precioFinal: f.precioManual ? Number(f.precioManual) : undefined,
      });
      setExito(`Venta registrada por ${cop(calc.precioFinal)}`);
      setF({ ...vacio, artesano: f.artesano });
      setItems([]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const bloqueada = dia && (!dia.apertura || !!dia.cierre);

  return (
    <div>
      <header className="cj-cab"><div><h1>Registrar venta</h1><p>Elige del catálogo o registra una pieza a la medida</p></div></header>
      {bloqueada && <Aviso>La caja no está abierta. <Link href="/dashboard/caja">Ir a Caja del día</Link></Aviso>}
      {error && <Aviso>{error}</Aviso>}
      {exito && <Aviso tipo="ok">{exito}</Aviso>}

      <div className="cj-kpis cj-oro">
        {([["Oro 18K Nacional", cat?.oro.nacional], ["Oro 18K Italiano", cat?.oro.italiano]] as const).map(([t, v]) => (
          <button type="button" key={t} disabled={!v} aria-pressed={!!v && f.precioGramo === String(v)} onClick={() => set("precioGramo", String(v))}>
            <span>{t}, por gramo</span>
            <strong>{v ? cop(v) : "Sin precio"}</strong>
            <small>Desde Configuración. Toca para usarlo</small>
          </button>
        ))}
      </div>

      <form className="cj-venta" onSubmit={guardar}>
        <section className="cj-caja cj-form">
          <fieldset>
            <label>Quién hizo la pieza
              <select required value={f.artesano} onChange={(e) => set("artesano", e.target.value)}>
                <option value="">Selecciona…</option>
                {artesanos.map((a) => <option key={a.nombre} value={a.nombre}>{a.nombre} ({a.comisionPct}%)</option>)}
              </select>
            </label>
            <label>Tipo de venta
              <select value={f.tipo} onChange={(e) => { set("tipo", e.target.value); setItems([]); }}>
                <option value="inventario">Del catálogo</option>
                <option value="medida">A la medida</option>
              </select>
            </label>

            {f.tipo === "inventario" && (
              <div className="ancho">
                <label>Buscar producto
                  <input placeholder="Nombre o código" value={filtro.q} onFocus={() => setAbierto(true)}
                    onChange={(e) => { setFiltro({ ...filtro, q: e.target.value }); setAbierto(true); }} />
                </label>
                <div className="cj-filtros">
                  <select aria-label="Origen" value={filtro.origen} onChange={(e) => setFiltro({ q: filtro.q, categoria: "", medida: "", origen: e.target.value })}>
                    <option>Inventario</option><option>Prendas</option>
                  </select>
                  <select aria-label="Categoría" value={filtro.categoria} onChange={(e) => { setFiltro({ ...filtro, categoria: e.target.value }); setAbierto(true); }}>
                    <option value="">Todas las categorías</option>
                    {unicos(delOrigen.map((p) => p.categoria)).map((c) => <option key={c}>{c}</option>)}
                  </select>
                  {medidas.length > 0 && (
                    <select aria-label="Medida" value={filtro.medida} onChange={(e) => { setFiltro({ ...filtro, medida: e.target.value }); setAbierto(true); }}>
                      <option value="">Todas las medidas</option>
                      {medidas.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  )}
                  <button type="button" onClick={() => setAbierto(!abierto)}>{abierto ? "Cerrar lista" : "Ver lista"}</button>
                </div>
                {abierto && (
                  <div className="cj-lista">
                    {!cat && <p>Cargando catálogo…</p>}
                    {cat && lista.length === 0 && <p>No hay productos con esos filtros.</p>}
                    {lista.map((p) => (
                      <button type="button" key={p.codigo} disabled={p.stock < 1} onClick={() => elegir(p)}>
                        {p.foto ? <img src={p.foto} alt="" /> : <i />}
                        <span><b>{p.nombre}</b><small>{p.codigo}, {p.quilate}K, {p.peso} g {p.medida}, quedan {p.stock}</small></span>
                        <b>{cop(p.precio)}</b>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {items.map((it, i) => (
              <div key={i} className="ancho cj-fila">
                <span>{it.descripcion} ({it.codigo})</span>
                <span>{cop(it.precio)} <button type="button" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>Quitar</button></span>
              </div>
            ))}

            <label className="ancho">Descripción
              <input required value={f.descripcion} onChange={(e) => set("descripcion", e.target.value)} />
            </label>
            <label>Gramos{f.tipo === "inventario" && " adicionales"}
              <input type="number" min={0} step="0.01" value={f.gramos} onChange={(e) => set("gramos", e.target.value)} />
            </label>
            <label>Precio por gramo
              <input type="number" min={0} value={f.precioGramo} onChange={(e) => set("precioGramo", e.target.value)} />
            </label>
            <label>Precio final manual (opcional)
              <input type="number" min={0} value={f.precioManual} onChange={(e) => set("precioManual", e.target.value)} />
            </label>
            <label>Método de pago
              <select value={f.metodo} onChange={(e) => set("metodo", e.target.value)}>
                <option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option>
              </select>
            </label>
            <label className="ancho">Cliente (opcional)
              <input value={f.cliente} onChange={(e) => set("cliente", e.target.value)} />
            </label>
          </fieldset>
        </section>

        <aside className="cj-caja">
          <h2>Resumen</h2>
          <div className="cj-fila"><span>Precio base</span><span>{cop(calc.precioBase)}</span></div>
          <div className="cj-fila"><span>Excedente</span><span>{cop(calc.excedente)}</span></div>
          <div className="cj-fila"><span>Comisión a pagar</span><span>{cop(calc.comision)}</span></div>
          <div className="cj-fila total"><span>Total</span><span>{cop(calc.precioFinal)}</span></div>
          <button className="cj-btn ancho-total" disabled={enviando || !!bloqueada || calc.precioFinal <= 0}>
            {enviando ? "Guardando…" : "Registrar venta"}
          </button>
        </aside>
      </form>
    </div>
  );
}