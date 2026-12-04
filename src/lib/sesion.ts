// 📁 RUTA: src/lib/sesion.ts   (ARCHIVO NUEVO)
// Quién está dentro del panel ahora: lee la cookie de sesión y vuelve a comprobar que el correo siga autorizado.
import 'server-only';
import { cookies } from 'next/headers';
import { adminAuth } from '@/lib/firebase/admin';
import { SESSION_COOKIE } from '@/lib/auth';
import { correoAutorizado } from '@/lib/usuarios';

export type Sesion = { email: string; rol: string };

/** null si no hay sesión, si venció, o si el correo ya no está autorizado (desactivado o eliminado) */
export async function sesionAutorizada(): Promise<Sesion | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const d = await adminAuth.verifySessionCookie(token);
    const email = (d.email ?? '').toLowerCase();
    const a = await correoAutorizado(email);
    return a.ok ? { email, rol: a.rol ?? 'Vendedor' } : null;
  } catch {
    return null;
  }
}