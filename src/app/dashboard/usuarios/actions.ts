// 📁 RUTA: src/app/dashboard/usuarios/actions.ts   (REEMPLAZA TODO EL ARCHIVO)
'use server';
import { revalidatePath } from 'next/cache';
import { esRol } from '@/lib/roles';
import { sesionAutorizada, type Sesion } from '@/lib/sesion';
import { cambiarEstado, cambiarRol, correosDeVercel, crearUsuario, eliminarUsuario, ErrorUsuario } from '@/lib/usuarios';

type Resultado = { ok: boolean; error?: string };

const CORREO = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const normCorreo = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** Solo un Administrador con sesión vigente puede gestionar usuarios */
async function requerirAdmin(): Promise<Sesion> {
  const s = await sesionAutorizada();
  if (!s || s.rol !== 'Administrador') throw new ErrorUsuario('Solo un administrador puede gestionar usuarios.');
  return s;
}

async function ejecutar(fn: (yo: Sesion) => Promise<void>, errorGenerico: string): Promise<Resultado> {
  try {
    const yo = await requerirAdmin();
    await fn(yo);
    revalidatePath('/dashboard/usuarios');
    return { ok: true };
  } catch (e) {
    if (e instanceof ErrorUsuario) return { ok: false, error: e.message };
    console.error('usuarios', e);
    return { ok: false, error: errorGenerico };
  }
}

export async function crearUsuarioAction(d: Record<string, string>): Promise<Resultado> {
  const correo = normCorreo(d.correo);
  const rol = String(d.rol ?? '');
  const nombre = String(d.nombre ?? '').trim().replace(/^[=+\-@]+/, '').slice(0, 80);
  if (!CORREO.test(correo)) return { ok: false, error: 'Escribe un correo válido (el de Google con el que entrará).' };
  if (!esRol(rol)) return { ok: false, error: 'Elige un rol.' };
  return ejecutar(() => crearUsuario({ correo, rol, nombre }), 'No se pudo guardar en la hoja. Intenta de nuevo.');
}

export async function cambiarRolAction(correo: string, rol: string): Promise<Resultado> {
  const c = normCorreo(correo);
  if (!esRol(rol)) return { ok: false, error: 'Rol no válido.' };
  if (correosDeVercel().includes(c)) return { ok: false, error: 'El administrador principal no se puede cambiar.' };
  return ejecutar(async (yo) => {
    if (c === yo.email) throw new ErrorUsuario('No puedes cambiar tu propio rol.');
    await cambiarRol(c, rol);
  }, 'No se pudo cambiar el rol.');
}

export async function cambiarEstadoAction(correo: string, activo: boolean): Promise<Resultado> {
  const c = normCorreo(correo);
  if (correosDeVercel().includes(c)) return { ok: false, error: 'El administrador principal no se puede desactivar.' };
  return ejecutar(async (yo) => {
    if (c === yo.email) throw new ErrorUsuario('No puedes desactivar tu propio usuario.');
    await cambiarEstado(c, !!activo);
  }, 'No se pudo cambiar el estado.');
}

export async function eliminarUsuarioAction(correo: string): Promise<Resultado> {
  const c = normCorreo(correo);
  if (correosDeVercel().includes(c)) return { ok: false, error: 'El administrador principal no se puede eliminar.' };
  return ejecutar(async (yo) => {
    if (c === yo.email) throw new ErrorUsuario('No puedes eliminar tu propio usuario.');
    await eliminarUsuario(c);
  }, 'No se pudo eliminar el usuario.');
}