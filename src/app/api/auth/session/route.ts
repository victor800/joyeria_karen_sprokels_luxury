// 📁 RUTA: src/app/api/auth/session/route.ts   (REEMPLAZA TODO EL ARCHIVO)
// Recibe el token de Firebase (correo/clave, Google o Apple), verifica que el correo esté autorizado
// (variable ADMIN_EMAILS de Vercel O correo con estado TRUE en la hoja Configuración) y crea la cookie de sesión.
// DELETE = cerrar sesión.
import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase/admin';
import { SESSION_COOKIE } from '@/lib/auth';
import { correoAutorizado, registrarAcceso } from '@/lib/usuarios';

export const runtime = 'nodejs';

// 14 días es el máximo que permite Firebase para una cookie de sesión
const CATORCE_DIAS = 60 * 60 * 24 * 14;

/** Lee ADMIN_EMAILS tolerando espacios, saltos de línea, comillas, mayúsculas y separadores , ; */
function correosAdminVercel(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(/[,;\s]+/)
    .map((c) => c.trim().replace(/^["']|["']$/g, '').toLowerCase())
    .filter(Boolean);
}

export async function POST(req: NextRequest) {
  try {
    const { idToken, recordar = true } = await req.json();
    if (!idToken) return NextResponse.json({ error: 'Falta el token.' }, { status: 400 });

    const decoded = await adminAuth.verifyIdToken(idToken, true);

    // Solo se acepta un inicio de sesión recién hecho (evita reutilizar tokens viejos)
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60)
      return NextResponse.json({ error: 'Vuelva a iniciar sesión.' }, { status: 401 });

    const email = (decoded.email ?? '').trim().toLowerCase();

    // 1) Primero ADMIN_EMAILS de Vercel, leído de forma tolerante (aunque tenga espacios)
    // 2) Si no está ahí, se consulta la hoja Configuración como antes
    const esAdminVercel = !!email && correosAdminVercel().includes(email);
    const acceso = esAdminVercel
      ? ({ ok: true, origen: 'vercel' } as const)
      : await correoAutorizado(email);

    // Los correos de la hoja exigen correo verificado (con Google siempre lo está); los de Vercel funcionan como antes
    if (!acceso.ok || (acceso.origen === 'hoja' && !decoded.email_verified)) {
      console.warn('[POST /api/auth/session] correo no autorizado:', email, '| admins en Vercel:', correosAdminVercel().length);
      return NextResponse.json({ error: 'Este correo no tiene acceso al panel. Pida al administrador que lo autorice.' }, { status: 403 });
    }

    const cookie = await adminAuth.createSessionCookie(idToken, { expiresIn: CATORCE_DIAS * 1000 });

    // Guarda la fecha del último acceso para TODOS (hoja y Vercel). No falla el login si la hoja no responde
    try { await registrarAcceso(email); } catch (e) { console.error('[registrarAcceso]', e); }

    const res = NextResponse.json({ ok: true, redirect: '/dashboard' });
    res.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      // "Recordar credencial" desmarcado → la sesión termina al cerrar el navegador
      ...(recordar ? { maxAge: CATORCE_DIAS } : {}),
    });
    return res;
  } catch (err) {
    console.error('[POST /api/auth/session]', err);
    return NextResponse.json({ error: 'No se pudo iniciar sesión.' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  // Revoca la sesión en Firebase (cierra también otros dispositivos) y borra la cookie
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const d = await adminAuth.verifySessionCookie(token);
      await adminAuth.revokeRefreshTokens(d.sub);
    } catch { /* cookie vencida o inválida: solo se borra */ }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}