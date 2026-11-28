// 📁 RUTA: src/app/dashboard/personalizados/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import PersonalizadosPanel from './PersonalizadosPanel';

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
        <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.15 }}>Pedidos personalizados</h1>
        <p style={{ margin: '8px 0 0', opacity: 0.7, fontSize: 14 }}>
          Encargos a medida, grabados y estado de fabricación.
        </p>
      </header>

      {/* Sin "tienda" muestra los encargos de todas las tiendas.
          Para una sola tienda: <PersonalizadosPanel tienda="el-slug-de-la-tienda" /> */}
      <PersonalizadosPanel />
    </div>
  );
}