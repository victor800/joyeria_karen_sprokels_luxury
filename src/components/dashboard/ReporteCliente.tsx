// 📁 RUTA: src/components/dashboard/ReporteCliente.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

export function BotonImprimir() {
  return (
    <button type="button" className="rp-btn" onClick={() => window.print()}>
      Descargar PDF / Imprimir
    </button>
  );
}