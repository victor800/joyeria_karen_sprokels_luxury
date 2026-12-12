// 📁 RUTA: src/lib/auth.ts   (REEMPLAZA TODO EL ARCHIVO)
import { cache as cacheReact } from 'react';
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

// ---------- Caché de acceso (para no leer la hoja en cada navegación) ----------
const CACHE_MS = 60_000; // resultado normal
const FALLO_MS = 15_000; // si Google falla: no se vuelve a intentar durante 15 s
const GRACIA_MS = 60 * 60_000; // si falla Google, quien ya tenía acceso lo conserva hasta 1 h

type Entrada = { ok: boolean; hasta: number; verificadoEn: number };
const cache = new Map<string, Entrada>();
/** Evita que varias peticiones simultáneas lean la hoja a la vez */
const enCurso = new Map<string, Promise<boolean>>();

/** Misma regla que /api/auth/session: ADMIN_EMAILS (Vercel) O correo activo en la hoja Configuración */
export async function emailTieneAcceso(email: string, verificado: boolean): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!e) return false;
  if (esAdminEmail(e)) return true;

  const llave = `${e}|${verificado}`;
  const previo = cache.get(llave);
  if (previo && previo.hasta > Date.now()) return previo.ok;

  const ya = enCurso.get(llave);
  if (ya) return ya;

  const p = (async () => {
    try {
      const { correoAutorizado } = await import('@/lib/usuarios');
      const acceso = await correoAutorizado(e);
      if (acceso.error) throw new Error('No se pudo leer la hoja de usuarios');
      const ok = acceso.ok && (acceso.origen !== 'hoja' || verificado);
      cache.set(llave, { ok, hasta: Date.now() + CACHE_MS, verificadoEn: Date.now() });
      return ok;
    } catch (err) {
      console.error('[emailTieneAcceso]', err);
      // Google falló (por ejemplo cuota): si hace poco tenía acceso, se mantiene; si no, se niega.
      const conservar = !!previo?.ok && Date.now() - previo.verificadoEn < GRACIA_MS;
      cache.set(llave, {
        ok: conservar,
        hasta: Date.now() + FALLO_MS,
        verificadoEn: previo?.verificadoEn ?? 0,
      });
      return conservar;
    } finally {
      enCurso.delete(llave);
    }
  })();

  enCurso.set(llave, p);
  return p;
}

async function leerAdmin() {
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

/** Dentro de un mismo render (layout + página) solo se valida una vez */
export const getAdmin = cacheReact(leerAdmin);