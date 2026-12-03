// 📁 RUTA: src/app/t/[slug]/CompromisoSeccion.tsx   (REEMPLAZA TODO EL ARCHIVO)
// "Nuestro compromiso": fondo CREMA (sin foto de terciopelo, que ahora es solo del hero) + 4 tarjetas esmeralda con detalles dorados.
// Web: 4 columnas · Tablet y móvil: 2 columnas. Trae sus propios estilos.
import { BadgeCheck, MapPin, SearchCheck, ShieldCheck } from 'lucide-react';

export default function CompromisoSeccion({ direccion }: { direccion?: string }) {
  const items = [
    { Icono: BadgeCheck, t: 'Oro certificado', d: 'Piezas auténticas, elaboradas con dedicación.' },
    { Icono: ShieldCheck, t: 'Garantía de por vida', d: 'Respaldo en cada joya.' },
    { Icono: SearchCheck, t: 'Diagnóstico sin costo', d: 'Precio confirmado antes de empezar la reparación.' },
    { Icono: MapPin, t: 'Tienda física', d: direccion || 'C.C. San Andresito Principal, local 310.' },
  ];

  return (
    <section className="cmp" aria-labelledby="cmp-titulo">
      <style>{CSS}</style>
      <div className="cmp-in">
        <header className="cmp-head">
          <small>Respaldo en cada pieza</small>
          <h2 id="cmp-titulo">Nuestro <em>compromiso</em></h2>
          <i aria-hidden />
        </header>

        <ul className="cmp-grid">
          {items.map(({ Icono, t, d }) => (
            <li className="cmp-card" key={t}>
              <span aria-hidden><Icono size={26} strokeWidth={1.6} /></span>
              <b>{t}</b>
              <p>{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const CSS = `
.cmp { position: relative; padding: 84px 0; color: #14201a; border-top: 1px solid rgba(176,141,60,.35);
  background: radial-gradient(ellipse 60% 50% at 50% 0%, rgba(255,255,255,.7), transparent 70%), linear-gradient(180deg, #f6f4ee, #ece3cf); }
.cmp-in { max-width: 1180px; margin: 0 auto; padding: 0 28px; }

.cmp-head { text-align: center; margin-bottom: 38px; }
.cmp-head small { display: block; margin-bottom: 12px; font-size: 11px; font-weight: 600; letter-spacing: .34em; text-transform: uppercase; color: #9a7a2c; }
.cmp-head h2 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 400; font-size: clamp(30px, 4vw, 48px); line-height: 1.1; color: #0b4a2e; }
.cmp-head h2 em { font-weight: 500; color: #9a7a2c; }
.cmp-head i { display: block; width: 72px; height: 1px; margin: 18px auto 0; background: linear-gradient(90deg, transparent, #b08d3c, transparent); }

.cmp-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; }
.cmp-card { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 30px 18px 26px; border-radius: 20px;
  border: 1px solid rgba(240,214,128,.5); background: linear-gradient(170deg, #0f5236, #06241a 70%, #04170f);
  box-shadow: 0 16px 34px rgba(11,74,46,.28), inset 0 1px 0 rgba(255,255,255,.12); transition: transform .3s, box-shadow .3s; }
.cmp-card::after { content: ""; position: absolute; inset: 7px; border-radius: 14px; border: 1px solid rgba(240,214,128,.2); pointer-events: none; }
.cmp-card:hover { transform: translateY(-4px); box-shadow: 0 24px 44px rgba(11,74,46,.36); }
.cmp-card > span { width: 60px; height: 60px; display: grid; place-items: center; margin-bottom: 16px; border-radius: 50%; color: #f0d680;
  border: 1px solid #e0b73f; background: rgba(2,10,6,.55); box-shadow: 0 0 0 6px rgba(224,183,63,.1); }
.cmp-card b { margin-bottom: 8px; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 19px; line-height: 1.25; color: #fbf6e6; }
.cmp-card p { margin: 0; font-size: 13.5px; font-weight: 300; line-height: 1.6; color: #dbe7e0; }

@media (max-width: 960px) {
  .cmp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .cmp { padding: 52px 0; }
  .cmp-in { padding: 0 16px; }
  .cmp-head { margin-bottom: 26px; }
  .cmp-grid { gap: 10px; }
  .cmp-card { padding: 22px 12px 18px; border-radius: 16px; }
  .cmp-card::after { inset: 5px; border-radius: 12px; }
  .cmp-card > span { width: 48px; height: 48px; margin-bottom: 12px; }
  .cmp-card b { font-size: 15.5px; }
  .cmp-card p { font-size: 12px; line-height: 1.5; }
  .cmp-card:hover { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .cmp-card { transition: none; }
}
`;