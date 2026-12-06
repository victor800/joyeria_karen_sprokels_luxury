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

// Caché corta para no consultar la hoja Configuración en cada navegación
const CACHE_MS = 60_000;
const cache = new Map<string, { ok: boolean; hasta: number }>();

/** Misma regla que /api/auth/session: ADMIN_EMAILS (Vercel) O correo activo en la hoja Configuración */
export async function emailTieneAcceso(email: string, verificado: boolean): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!e) return false;
  if (esAdminEmail(e)) return true;

  const llave = `${e}|${verificado}`;
  const previo = cache.get(llave);
  if (previo && previo.hasta > Date.now()) return previo.ok;

  let ok = false;
  try {
    const { correoAutorizado } = await import('@/lib/usuarios');
    const acceso = await correoAutorizado(e);
    ok = acceso.ok && (acceso.origen !== 'hoja' || verificado);
  } catch (err) {
    console.error('[emailTieneAcceso]', err);
    return false; // no se guarda en caché: un fallo de la hoja no debe bloquear 60 s
  }
  cache.set(llave, { ok, hasta: Date.now() + CACHE_MS });
  return ok;
}

export async function getAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const d = await adminAuth.verifySessionCookie(token, true);
    const email = (d.email ?? '').trim().toLowerCase();
    if (!(await emailTieneAcceso(email, !!d.email_verified))) {
      console.warn('[getAdmin] correo sin acceso:', email);
      return null;
    }
    return { email, nombre: d.name ?? '', foto: d.picture ?? '' };
  } catch (e) {
    console.error('[getAdmin]', e);
    return null;
  }
}