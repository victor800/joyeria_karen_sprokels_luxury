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
  'anillobalin.jpeg',
  'balin solo.jpeg',
  'balines1.jpeg',
  'balines2.jpeg',
  'balinesconjunto.jpeg',
  'balinesconvinada.jpeg',
  'balines_diamantado.jpeg',
  'balin_negro.jpeg',
  'bb.jpeg',
  'mailla_balin_grande.jpeg',
  'mailla_diamantada.jpeg',
  'manilla_5balines.jpeg',
  'manilla_balin_bola.jpeg',
  'manilla_corona.jpeg',
  'manilla+dije.jpeg',
  'manilla_escala.jpeg',
  'manilla_intercalada.jpeg',
  'manilla_redonda.jpeg',
  'manilla_trebol.jpeg',
  'manillax3.jpeg',
  'pareja_manilla.jpeg',
  'tamano_manilla.jpeg',
];

// Logos que SIEMPRE aparecen en la exhibición (en la raíz de public/).
const LOGOS = ['hans.jpeg', 'logo-jks.jpeg'];

/** Convierte carpeta + nombre en una URL válida (codifica espacios, "+", etc.). */
const url = (carpeta: string, nombre: string) =>
  '/' + [carpeta, nombre].filter(Boolean).map(encodeURIComponent).join('/');

/**
 * Reúne las imágenes de la exhibición desde public/:
 *  1) pieza.jpeg, pieza1.jpeg, pieza2.jpeg ... (en la raíz)
 *  2) las de la lista NUEVAS (en la raíz)
 *  3) cualquier imagen dentro de public/piezas/  ← lo más cómodo para agregar más en el futuro
 */
function buscarPiezas(): { piezas: string[]; logos: string[] } {
  try {
    const pub = path.join(process.cwd(), 'public');
    const raiz = fs.readdirSync(pub);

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

    const logos = LOGOS.filter((n) => raiz.includes(n)).map((n) => url('', n));
    const piezas = Array.from(new Set([...numeradas, ...nuevas, ...enCarpeta])).filter((p) => !logos.includes(p));
    return { piezas, logos };
  } catch {
    return { piezas: [], logos: [] };
  }
}

/** El año se calcula en cada petición para evitar el error de prerender con new Date(). */
async function AnioActual() {
  await connection();
  return <>{new Date().getFullYear()}</>;
}

export default function LoginPage() {
  const { piezas, logos } = buscarPiezas();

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
                <Image src={MARCA.logo} alt={MARCA.nombre} width={1536} height={1024} priority sizes="56px" />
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
                <Image src={MARCA.logo} alt={MARCA.nombre} width={1536} height={1024} priority sizes="130px" />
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