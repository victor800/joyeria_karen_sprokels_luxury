// 📁 RUTA: src/lib/foto-url.ts   (REEMPLAZA TODO EL ARCHIVO)
const PATRON = /\/f\/([A-Za-z0-9_-]{8})$/;

export function codigoDeUrl(url: string | undefined | null): string | null {
  return url?.match(PATRON)?.[1] ?? null;
}

/** Ruta para <img>: las fotos antiguas (/f/código) van relativas; las de Vercel Blob se devuelven tal cual. */
export function rutaFoto(url: string | undefined | null): string {
  const c = codigoDeUrl(url);
  return c ? `/f/${c}` : (url ?? '');
}