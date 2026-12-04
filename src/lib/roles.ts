// 📁 RUTA: src/lib/roles.ts   (ARCHIVO NUEVO) — sin 'server-only': lo usan servidor y navegador
export const ROLES = ['Administrador', 'Vendedor', 'Bodega', 'Mensajero', 'Contador'] as const;
export type Rol = (typeof ROLES)[number];

export const DESC_ROL: Record<Rol, string> = {
  Administrador: 'Acceso total: configuración, usuarios, pedidos, prendas e inventario.',
  Vendedor: 'Pedidos, clientes y prendas.',
  Bodega: 'Inventario y prendas.',
  Mensajero: 'Entregas y pedidos asignados.',
  Contador: 'Ventas, pagos y reportes.',
};

export const esRol = (v: string): v is Rol => (ROLES as readonly string[]).includes(v);