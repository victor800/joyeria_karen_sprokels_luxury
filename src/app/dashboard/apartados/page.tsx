// 📁 RUTA: src/app/dashboard/apartados/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import ApartadosPanel from './ApartadosPanel';

export default function Page() {
  return (
    <div
      style={{
        display: 'grid',
        gap: 20,
        width: '100%',
        maxWidth: 1480,
        margin: '0 auto',
        padding: 'clamp(18px, 3vw, 36px) clamp(16px, 3.2vw, 40px) 56px',
        boxSizing: 'border-box',
      }}
    >
      <header>
        <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.15 }}>Apartados</h1>
        <p style={{ margin: '8px 0 0', opacity: 0.7, fontSize: 14 }}>
          Piezas separadas desde el catálogo, con abonos, saldos y vencimientos (20 a 30 días).
        </p>
      </header>

      {/* Sin "tienda" muestra los apartados de todas las tiendas. */}
      <ApartadosPanel />
    </div>
  );
}