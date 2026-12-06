// 📁 RUTA: src/lib/auth.ts   (REEMPLAZA TODO EL ARCHIVO)
import { cookies } from 'next/headers';
import { adminAuth } from '@/lib/firebase/admin';

export const SESSION_COOKIE = 'joyeria_session';

/** Lee ADMIN_EMAILS tolerando espacios, saltos de línea, comillas, mayúsculas y separadores , ; */
function correosAdminVercel(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(/[,;\s]+/)
    .map((e) => e.trim().replace(/^["']|["']$/g, '').toLowerCase())
    .filter(Boolean);
}

export function esAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return correosAdminVercel().includes(email.trim().toLowerCase());
}

export async function getAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const d = await adminAuth.verifySessionCookie(token, true);
    const email = (d.email ?? '').trim().toLowerCase();
    if (!email) return null;

    let autorizado = esAdminEmail(email);

    // Misma regla que /api/auth/session: si no está en Vercel, se revisa la hoja Configuración.
    // Import dinámico para evitar dependencias circulares con usuarios.ts
    if (!autorizado) {
      const { correoAutorizado } = await import('@/lib/usuarios');
      const acceso = await correoAutorizado(email);
      autorizado = acceso.ok && (acceso.origen !== 'hoja' || !!d.email_verified);
    }

    if (!autorizado) {
      console.warn('[getAdmin] correo sin acceso:', email);
      return null;
    }
    return { email, nombre: d.name ?? '', foto: d.picture ?? '' };
  } catch (e) {
    console.error('[getAdmin]', e);
    return null;
  }
}