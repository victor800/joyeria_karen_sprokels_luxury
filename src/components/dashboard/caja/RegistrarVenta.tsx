// 📁 RUTA: src/components/dashboard/caja/RegistrarVenta.tsx  (REEMPLAZA TODO EL ARCHIVO)
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { calcularVenta, cop } from "@/lib/caja/calc";
import type { Artesano, DiaResp, ItemVenta, Metodo, TipoVenta } from "@/lib/caja/types";
import { api, enviar } from "./api";
import { Aviso } from "./ui";
import { TEJIDOS, VENDEDORES } from "@/lib/caja/types";

type Producto = {
  origen: string; codigo: string; nombre: string; categoria: string; medida: string;
  quilate: string; peso: string; stock: number; foto: string; precio: number;
};
type Catalogo = { productos: Producto[]; oro: { nacional: number; italiano: number; fecha: string } };

const vacio = { artesano: "", tipo: "inventario" as TipoVenta, descripcion: "", gramos: "", precioGramo: "", precioManual: "", tipoOro: "", tejido: "", valorTejido: "", metodo: "efectivo" as Metodo, cliente: "" };
const unicos = (l: string[]) => [...new Set(l.filter(Boolean))].sort();

export default function RegistrarVenta() {
  const [artesanos, setArtesanos] = useState<Artesano[]>([]);
  const [dia, setDia] = useState<DiaResp | null>(null);
  const [cat, setCat] = useState<Catalogo | null>(null);
  const [f, setF] = useState(vacio);
  const [items, setItems] = useState<ItemVenta[]>([]);
  const [filtro, setFiltro] = useState({ q: "", categoria: "", medida: "", origen: "Inventario" });
  const [abierto, setAbierto] = useState(false);
  const [balinSel, setBalinSel] = useState("");
  const [cant, setCant] = useState("");
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<Artesano[]>("/api/caja/artesanos").then((a) => setArtesanos(a.filter((x) => x.activo))).catch((e) => setError(e.message));
    api<DiaResp>("/api/caja/dia").then(setDia).catch((e) => setError(e.message));
    api<Catalogo>("/api/caja/catalogo").then(setCat).catch((e) => setError(e.message));
  }, []);

  const art = artesanos.find((a) => a.nombre === f.artesano);
  // El valor del tejido entra como una línea más de la venta
  // A la medida se cobra por peso: los balines solo descuentan inventario
  const piezas = f.tipo === "medida" ? items.map((i) => ({ ...i, precio: 0 })) : items;
  const lineas: ItemVenta[] = f.tipo === "medida" && f.tejido && Number(f.valorTejido) > 0
    ? [...piezas, { codigo: "", descripcion: `Tejido ${f.tejido}`, cantidad: 1, precio: Number(f.valorTejido) }]
    : piezas;
  // Suma del peso de los balines; si escribes un peso a mano, manda ese
  const pesoBalines = f.tipo !== "medida" ? 0 : Math.round(items.reduce((a, i) => {
    const peso = cat?.productos.find((p) => p.codigo === i.codigo)?.peso ?? "";
    return a + i.cantidad * (Number(String(peso).replace(",", ".")) || 0);
  }, 0) * 1000) / 1000;
  const gramos = Number(f.gramos) || pesoBalines;
  const calc = calcularVenta({
    gramos, precioGramo: Number(f.precioGramo) || 0, items: lineas,
    precioFinal: f.precioManual ? Number(f.precioManual) : undefined, comisionPct: art?.comisionPct ?? 0,
  });
  const set = (k: keyof typeof vacio, v: string) => setF((p) => ({ ...p, [k]: v }));

  const delOrigen = (cat?.productos ?? []).filter((p) => p.origen === filtro.origen);
  const lista = delOrigen.filter((p) =>
    (!filtro.categoria || p.categoria === filtro.categoria) &&
    (!filtro.medida || p.medida === filtro.medida) &&
    `${p.nombre} ${p.codigo}`.toLowerCase().includes(filtro.q.toLowerCase()));
  const medidas = unicos(delOrigen.map((p) => p.medida));

  const balines = (cat?.productos ?? []).filter((p) =>
    p.origen === "Inventario" && /bal[ií]n/i.test(`${p.nombre} ${p.categoria}`));
  const tipoDe = (nombre: string) => (/liso/i.test(nombre) ? "liso" : /diamant/i.test(nombre) ? "diamant" : "");
  const usados = (codigo: string) => items.find((i) => i.codigo === codigo)?.cantidad ?? 0;
  const totalBalines = items.filter((i) => /bal[ií]n/i.test(i.descripcion)).reduce((a, i) => a + i.cantidad, 0);

  function elegirOro(tipo: string) {
    const v = tipo === "18K Nacional" ? cat?.oro.nacional : tipo === "18K Italiano" ? cat?.oro.italiano : 0;
    setF((p) => ({ ...p, tipoOro: tipo, precioGramo: v ? String(v) : "" }));
  }

  function elegir(p: Producto, n = 1) {
    const total = usados(p.codigo) + n;
    if (n < 1 || !Number.isInteger(n) || total > p.stock) return setError(`De ${p.nombre} solo quedan ${p.stock}`);
    setError("");
    setItems((l) => [...l.filter((i) => i.codigo !== p.codigo), { codigo: p.codigo, descripcion: p.nombre, cantidad: total, precio: p.precio }]);
    if (!f.descripcion && f.tipo === "inventario") set("descripcion", p.nombre);
    setAbierto(false);
  }

  function agregarBalin() {
    const p = balines.find((x) => x.codigo === balinSel);
    if (!p) return;
    elegir(p, Number(cant));
    setCant("");
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setExito("");
    setEnviando(true);
    try {
      await enviar("/api/caja/ventas", "POST", {
        ...f, codigo: items[0]?.codigo ?? "", items: lineas, tejido: f.tipo === "medida" ? f.tejido : "", gramos,
        precioGramo: Number(f.precioGramo) || 0, precioFinal: f.precioManual ? Number(f.precioManual) : undefined,
      });
      setExito(`Venta registrada por ${cop(calc.precioFinal)}`);
      setF({ ...vacio, artesano: f.artesano });
      setItems([]);
      setCant("");
      setBalinSel("");
      api<Catalogo>("/api/caja/catalogo").then(setCat).catch(() => {});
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
        {([["18K Nacional", cat?.oro.nacional], ["18K Italiano", cat?.oro.italiano]] as const).map(([t, v]) => (
          <button type="button" key={t} disabled={!v} aria-pressed={f.tipoOro === t} onClick={() => elegirOro(t)}>
            <span>Oro {t}, por gramo</span>
            <strong>{v ? cop(v) : "Sin precio"}</strong>
            <small>Desde Configuración. Toca para usarlo</small>
          </button>
        ))}
      </div>

      <form className="cj-venta" onSubmit={guardar}>
        <section className="cj-caja cj-form">
          <fieldset>
            <label>{f.tipo === "medida" ? "Quién hizo la pieza" : "Vendedor"}
              <select required value={f.artesano} onChange={(e) => set("artesano", e.target.value)}>
                <option value="">Selecciona…</option>
                {f.tipo === "medida"
                  ? artesanos.map((a) => <option key={a.nombre} value={a.nombre}>{a.nombre} ({a.comisionPct}%)</option>)
                  : VENDEDORES.map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
            <label>Tipo de venta
              <select value={f.tipo} onChange={(e) => { setF((p) => ({ ...p, tipo: e.target.value as TipoVenta, artesano: "", tejido: "", valorTejido: "", descripcion: "" })); setItems([]); }}>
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
                        <span><b>{p.nombre}</b><small>{p.codigo}, {p.quilate === '18I' ? '18K Italiano' : p.quilate === '18' ? '18K Nacional' : `${p.quilate}K`}, {p.peso} g {p.medida}, quedan {p.stock}</small></span>
                        <b>{cop(p.precio)}</b>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <label>Tipo de oro
              <select value={f.tipoOro} onChange={(e) => elegirOro(e.target.value)}>
                <option value="">Selecciona…</option>
                <option>18K Nacional</option><option>18K Italiano</option>
              </select>
            </label>
            {f.tipo === "medida" && (
              <>
                <label>Tipo de tejido
                  <select value={f.tejido} onChange={(e) => set("tejido", e.target.value)}>
                    <option value="">Selecciona…</option>
                    {TEJIDOS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label>Valor del tejido
                  <input type="number" min={0} inputMode="numeric" value={f.valorTejido} disabled={!f.tejido}
                    onChange={(e) => set("valorTejido", e.target.value)} />
                </label>
                <label>Balinería
                  <select value={balinSel} onChange={(e) => setBalinSel(e.target.value)}>
                    <option value="">{cat ? "Selecciona…" : "Cargando inventario…"}</option>
                    {[["Liso", "liso"], ["Diamantado", "diamant"], ["Otros", ""]].map(([grupo, clave]) => (
                      <optgroup key={grupo} label={grupo}>
                        {balines.filter((p) => tipoDe(p.nombre) === clave).map((p) => (
                          <option key={p.codigo} value={p.codigo} disabled={p.stock - usados(p.codigo) < 1}>
                            {p.nombre} (quedan {p.stock - usados(p.codigo)})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label>Cantidad de balines
                  <span className="cj-junto">
                    <input type="number" min={1} inputMode="numeric" value={cant} onChange={(e) => setCant(e.target.value)} />
                    <button type="button" className="cj-btn" disabled={!balinSel || !cant} onClick={agregarBalin}>Agregar</button>
                  </span>
                </label>
              </>
            )}

            {items.map((it, i) => (
              <div key={i} className="ancho cj-fila">
                <span>{it.cantidad} x {it.descripcion}</span>
                <span>{f.tipo === "medida" ? "" : cop(it.precio * it.cantidad)} <button type="button" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>Quitar</button></span>
              </div>
            ))}

            <label className="ancho">Descripción
              <input required value={f.descripcion} onChange={(e) => set("descripcion", e.target.value)} />
            </label>
            <label>{f.tipo === "medida" ? (pesoBalines ? `Peso total (g), balines suman ${pesoBalines}` : "Peso total de la pieza (g)") : "Gramos adicionales"}
              <input type="number" min={0} step="0.01" required={f.tipo === "medida" && !pesoBalines} placeholder={pesoBalines ? String(pesoBalines) : ""} value={f.gramos} onChange={(e) => set("gramos", e.target.value)} />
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
          <div className="cj-fila"><span>Balines usados</span><span>{totalBalines}</span></div>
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