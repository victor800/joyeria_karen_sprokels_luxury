// 📁 RUTA: src/app/login/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
import fs from 'node:fs';
import path from 'node:path';
import { Suspense } from 'react';
import { connection } from 'next/server';
import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
import { Inter, Playfair_Display } from 'next/font/google';
import { MARCA } from '@/lib/marca';
import PanelAcceso from '@/components/auth/PanelAcceso';
import PiezasAleatorias from '@/components/auth/PiezasAleatorias';
import BovedaIntro from '@/components/auth/BovedaIntro';
import './login.css';

const sans = Inter({ subsets: ['latin'], variable: '--jks-sans', display: 'swap' });
const serif = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--jks-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: `Acceso · ${MARCA.nombre}`,
  description: `${MARCA.titulo} ${MARCA.acento}`,
};

/** Móvil: ocupa toda la pantalla (incluida la zona del notch) y la barra del navegador queda en negro. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
};

/** Cuántas piezas se muestran a la vez en la exhibición (se eligen al azar en cada visita).
 *  Ponga 99 para mostrar todas. */
const MAXIMO_PIEZAS = 12;

const EXT = /\.(png|jpe?g|webp|avif|gif|svg)$/i;
// Coincide con: pieza.jpeg, pieza1.jpeg, pieza2.jpeg ... pieza6.jpeg
const PIEZA = /^pieza(\d*)\.(png|jpe?g|webp|avif|gif|svg)$/i;

// Imágenes nuevas, con el nombre exacto del archivo en public/. Solo se usan las que existan.
const NUEVAS = [
  'anillobalin.webp',
  'balin solo.webp',
  'balines1.webp',
  'balines2.webp',
  'balinesconjunto.webp',
  'balinesconvinada.webp',
  'balines_diamantado.webp',
  'balin_negro.webp',
  'bb.webp',
  'mailla_balin_grande.webp',
  'mailla_diamantada.webp',
  'manilla_5balines.webp',
  'manilla_balin_bola.webp',
  'manilla_corona.webp',
  'manilla+dije.webp',
  'manilla_escala.webp',
  'manilla_intercalada.webp',
  'manilla_redonda.webp',
  'manilla_trebol.webp',
  'manillax3.webp',
  'pareja_manilla.webp',
  'tamano_manilla.webp',
];

/** Nombres base de los logos (sin extensión). Se busca la primera extensión que exista en public/. */
const LOGO_PRINCIPAL = 'logo-jks';
const LOGO_SECUNDARIO = 'hans';
const EXT_LOGO = ['webp', 'png', 'jpeg', 'jpg', 'avif', 'svg'];

/** Convierte carpeta + nombre en una URL válida (codifica espacios, "+", etc.). */
const url = (carpeta: string, nombre: string) =>
  '/' + [carpeta, nombre].filter(Boolean).map(encodeURIComponent).join('/');

/** Lee la raíz de public/ una sola vez. */
function leerPublic(): string[] {
  try {
    return fs.readdirSync(path.join(process.cwd(), 'public'));
  } catch {
    return [];
  }
}

/** Devuelve la URL del primer archivo "base.ext" que exista en public/, o null. */
function encontrarLogo(raiz: string[], base: string): string | null {
  for (const ext of EXT_LOGO) {
    const nombre = `${base}.${ext}`;
    if (raiz.includes(nombre)) return url('', nombre);
  }
  return null;
}

/**
 * Reúne las imágenes de la exhibición desde public/:
 *  1) pieza.jpeg, pieza1.jpeg, pieza2.jpeg ... (en la raíz)
 *  2) las de la lista NUEVAS (en la raíz)
 *  3) cualquier imagen dentro de public/piezas/  ← lo más cómodo para agregar más en el futuro
 */
function buscarPiezas(raiz: string[], logos: string[]): string[] {
  try {
    const pub = path.join(process.cwd(), 'public');

    const numeradas = raiz
      .map((n) => ({ n, m: n.match(PIEZA) }))
      .filter((x): x is { n: string; m: RegExpMatchArray } => x.m !== null)
      .sort((a, b) => Number(a.m[1] || 0) - Number(b.m[1] || 0))
      .map((x) => url('', x.n));

    const nuevas = NUEVAS.filter((n) => raiz.includes(n)).map((n) => url('', n));

    let enCarpeta: string[] = [];
    try {
      enCarpeta = fs
        .readdirSync(path.join(pub, 'piezas'))
        .filter((n) => EXT.test(n))
        .sort()
        .map((n) => url('piezas', n));
    } catch {
      /* la carpeta public/piezas no existe: no pasa nada */
    }

    return Array.from(new Set([...numeradas, ...nuevas, ...enCarpeta])).filter((p) => !logos.includes(p));
  } catch {
    return [];
  }
}

/** El año se calcula en cada petición para evitar el error de prerender con new Date(). */
async function AnioActual() {
  await connection();
  return <>{new Date().getFullYear()}</>;
}

export default function LoginPage() {
  const raiz = leerPublic();

  // Logo real en disco (logo-jks.webp, .png, .jpeg...). Si no aparece, usa el de MARCA.
  const logoJks = encontrarLogo(raiz, LOGO_PRINCIPAL);
  const logoHans = encontrarLogo(raiz, LOGO_SECUNDARIO);
  const logoMarca = logoJks ?? MARCA.logo;

  const logos = [logoHans, logoJks].filter((l): l is string => Boolean(l));
  const piezas = buscarPiezas(raiz, logos);

  return (
    <main className={`jks ${sans.variable} ${serif.variable}`}>
      {/* Intro: la bóveda se abre y revela el logo (una vez por sesión) */}
      <BovedaIntro />

      <div className="jks-layout">
        {/* ── Izquierda: escena ── */}
        <section className="jks-escena" aria-label="Colección patrimonial">
          <header className="jks-cabecera">
            <div className="jks-marca">
              <span className="jks-sello">
                <Image src={logoMarca} alt={MARCA.nombre} width={1536} height={1024} priority sizes="56px" />
              </span>
              <div className="jks-marca-texto">
                <small>JOYERÍA JKS</small>
                <h1>
                  {MARCA.titulo} <em>{MARCA.acento}</em>
                </h1>
                <span className="jks-marca-sub">
                  <i /> BÓVEDA DE ORO 18K
                </span>
              </div>
            </div>
            <span className="jks-pastilla">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="9" r="5" />
                <path d="M9 14l-1 7 4-2 4 2-1-7" />
              </svg>
              EXHIBICIÓN PRIVADA
            </span>
          </header>

          <div className="jks-vitrina">
            {/* Orden distinto en cada visita */}
            {(piezas.length > 0 || logos.length > 0) && (
              <PiezasAleatorias piezas={piezas} fijas={logos} maximo={MAXIMO_PIEZAS} />
            )}
          </div>
        </section>

        {/* ── Derecha: acceso ── */}
        <aside className="jks-acceso">
          <div className="jks-acceso-col">
            {/* Logo protagonista del panel de acceso */}
            <div className="jks-logo-panel">
              <span className="jks-logo-panel-sello">
                <Image src={logoMarca} alt={MARCA.nombre} width={1536} height={1024} priority sizes="130px" />
              </span>
            </div>

            <PanelAcceso />
          </div>
        </aside>
      </div>

      <footer className="jks-pie">
        ©{' '}
        <Suspense fallback={null}>
          <AnioActual />
        </Suspense>{' '}
        {MARCA.nombre} · Desarrollado por <b>{MARCA.desarrollador}</b>
      </footer>
    </main>
  );
}