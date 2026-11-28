// 📁 RUTA: src/app/dashboard/personalizados/page.tsx
import PersonalizadosPanel from './PersonalizadosPanel';

export default function Page() {
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>Pedidos personalizados</h1>
        <p style={{ margin: '6px 0 0', opacity: 0.7, fontSize: 14 }}>
          Encargos a medida, grabados y estado de fabricación.
        </p>
      </header>

      {/* Sin "tienda" muestra los encargos de todas las tiendas.
          Para una sola tienda: <PersonalizadosPanel tienda="el-slug-de-la-tienda" /> */}
      <PersonalizadosPanel />
    </div>
  );
}