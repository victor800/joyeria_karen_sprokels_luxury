// 📁 RUTA: src/app/api/fotos/route.ts   (REEMPLAZA TODO EL ARCHIVO)
// Recibe { imagen: "data:image/jpeg;base64,..." } (ya comprimida en el navegador) y la guarda en Vercel Blob.
// Responde { codigo, url } igual que antes, pero la url ahora es la de Blob (sin el tope de 35 KB de Google Sheets).
import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_CHARS = 2_500_000;          // ~1.8 MB de imagen; el navegador la deja en ~300 KB
const PATRON = /^data:(image\/(?:jpeg|png|webp));base64,/;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Comprueba que los primeros bytes correspondan a una imagen real del tipo declarado */
function firmaOk(b: Buffer, mime: string) {
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  return b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
}

export async function POST(req: Request) {
  // ⚠️ Si alguna pantalla pública (no admin) sube fotos con este endpoint, quita estas dos líneas.
  if (!(await getAdmin())) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const imagen = (body as { imagen?: unknown } | null)?.imagen;
  if (typeof imagen !== 'string' || imagen.length > MAX_CHARS) {
    return NextResponse.json({ error: 'La imagen no es válida o pesa demasiado.' }, { status: 400 });
  }
  const m = PATRON.exec(imagen.slice(0, 40));
  if (!m) return NextResponse.json({ error: 'Formato no permitido. Usa JPG, PNG o WebP.' }, { status: 400 });

  const base64 = imagen.slice(m[0].length);
  if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return NextResponse.json({ error: 'La imagen no es válida.' }, { status: 400 });
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length < 100 || !firmaOk(buffer, m[1])) {
    return NextResponse.json({ error: 'La imagen no es válida.' }, { status: 400 });
  }

  try {
    const codigo = randomBytes(6).toString('base64url');
    const blob = await put(`joyeria/fotos/${Date.now()}-${codigo}.${EXT[m[1]]}`, buffer, {
      access: 'public',
      contentType: m[1],
      addRandomSuffix: true,
    });
    return NextResponse.json({ codigo, url: blob.url }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'No se pudo guardar la foto.' }, { status: 500 });
  }
}