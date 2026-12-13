// 📁 RUTA: src/app/dashboard/caja/layout.tsx  (CREA O REEMPLAZA TODO EL ARCHIVO)
import "./caja.css";

export default function CajaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="caja">
      <div className="caja-centro">{children}</div>
    </div>
  );
}