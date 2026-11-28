// 📁 RUTA: src/components/dashboard/ReporteCliente.tsx   (ARCHIVO NUEVO)
'use client';

export function BotonImprimir() {
  return (
    <button type="button" className="rp-btn" onClick={() => window.print()}>
      Descargar PDF / Imprimir
    </button>
  );
}

/** Muestra /public/logo.png; si el archivo no existe, se oculta sin romper el reporte. */
export function LogoMarca() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt=""
      className="rp-logo"
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}