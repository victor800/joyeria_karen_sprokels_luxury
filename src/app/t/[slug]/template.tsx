// 📁 RUTA: src/app/t/[slug]/template.tsx   (ARCHIVO NUEVO)
// Envuelve la tienda y le suma los efectos sin tocar page.tsx.
import EfectosLuxury from './EfectosLuxury';

export default function PlantillaTienda({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <EfectosLuxury />
    </>
  );
}