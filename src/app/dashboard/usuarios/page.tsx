// 📁 RUTA: src/app/dashboard/usuarios/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import UsuariosPanel from '@/components/dashboard/UsuariosPanel';
import { sesionAutorizada } from '@/lib/sesion';
import { correosDeVercel, listarUsuarios, type Usuario } from '@/lib/usuarios';
import { cambiarEstadoAction, cambiarRolAction, crearUsuarioAction, eliminarUsuarioAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const yo = await sesionAutorizada();
  if (!yo || yo.rol !== 'Administrador') {
    return (
      <main className="d-cont simple">
        <div className="d-cab">
          <div>
            <h1>Usuarios y roles</h1>
            <p>Solo un administrador puede ver y gestionar los usuarios del panel.</p>
          </div>
        </div>
      </main>
    );
  }

  let usuarios: Usuario[] = [];
  let aviso: string | undefined;
  try {
    usuarios = await listarUsuarios(true);
  } catch (e) {
    console.error('Usuarios', e);
    aviso = 'No se pudo leer la hoja Configuración en este momento. Revisa las variables de Google Sheets e intenta de nuevo.';
  }

  return (
    <UsuariosPanel
      usuarios={usuarios}
      principales={correosDeVercel()}
      aviso={aviso}
      onCrear={crearUsuarioAction}
      onRol={cambiarRolAction}
      onEstado={cambiarEstadoAction}
      onEliminar={eliminarUsuarioAction}
    />
  );
}