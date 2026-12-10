// 📁 RUTA: src/app/t/[slug]/page.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Rápida: datos desde la caché (src/lib/tienda-datos.ts) en paralelo; página estática que se refresca cada 60 s.
// DISEÑO: FOTO /terciopelo2.webp (carpeta public) como fondo del hero, de las colecciones (bento), de las promociones y del pie de página.
// El TALLER (vinotinto) y la VITRINA usan la misma FOTO /terciopelo2.webp (componente FondoTela) con resplandor, haz de luz y viñeta.
// NUEVO en esta versión (HERO AJUSTADO, ver sección 19 de los estilos):
//   · Hero más bajo y con menos zoom: el video ya no se ve recortado/gigante, se ve el busto completo.
//   · v2: hero más grande; "Alta joyería" vuelve al centro; "Luxury" (dorado sólido) va centrado justo debajo de "Sprockel's" en web y móvil.
//   · WEB: el video va alineado a la DERECHA; "Karen Sprockel's" va grande, alineado a la IZQUIERDA, con relleno más sólido y
//     contorno dorado más fino (se ven nítidos, ya no borrosos). Corona, botón y precio del oro también alineados a la izquierda.
//   · MÓVIL: el título queda arriba centrado, y el video más pequeño va justo debajo (sin taparlo).
//   · Se arregló un bloque duplicado al final de la sección 17 que rompía el CSS.
// NUEVO: sección "Compra de oro" (componente CompraOro.tsx + imagen /public/compra-oro.webp) entre Hans y la Guía de tallas. Enlace: #compra-oro
// Lo anterior se mantiene:
//   · DESTELLOS de diamante (componente <Destellos/>, lucide Gem + estrellitas CSS) en todas las secciones oscuras.
//   · RENDIMIENTO (INP): sin blur de fondo, sin brillos animados con mix-blend, todo anima transform/opacity. touch-action: manipulation.
//   · MONEDA de logos y VITRINA colapsable en móvil (componente Colapsa).
// Tipografía premium (Playfair Display para títulos, Jost para texto).
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';
import { Playfair_Display, Jost } from 'next/font/google';
import { ChevronDown, Crown, Gem, Ruler } from 'lucide-react';
import { configTienda, prendasTienda, hansTienda, promosTienda, slugTienda } from '@/lib/tienda-datos';
import CatalogoPublico, { CarritoHeader } from './CatalogoPublico';
import { normalizarPrendas } from '@/lib/prendas-publicas';
import { parseZonas, valorDomicilio } from '@/lib/zonas';
import HeroVideo from './HeroVideo';
import BienvenidaUnaVez from './BienvenidaUnaVez';
import PromocionesPublicas, { type PromoP } from './PromocionesPublicas';
import CotizacionModal from './CotizacionModal';
import TallerSeccion from './TallerSeccion';
import TallerReparacionBloque from './TallerReparacionBloque';
import GuiaTallas from './GuiaTallas';
import PersonalizacionTrabajos from './PersonalizacionTrabajos';
import MenuInferior from './MenuInferior';
import MenuLogo from './MenuLogo';
import WhatsAppFlotante from './WhatsAppFlotante';
import HansSeccion from './HansSeccion';
import CompraOro from './CompraOro';
import UbicacionSeccion from './UbicacionSeccion';
import { estadoPromo, type Promocion } from '@/types/promocion';
import { rutaFoto } from '@/lib/foto-url';
import ColeccionesRueda, { type CatRueda } from './ColeccionesRueda';
import CompromisoSeccion from './CompromisoSeccion';

const serif = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
});
// Sans fina y elegante para textos, etiquetas y botones
const sans = Jost({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  display: 'swap',
});

export const revalidate = 60;
export const dynamic = 'force-static';

export async function generateStaticParams() {
  const slug = await slugTienda();
  return slug ? [{ slug }] : [];
}

type Params = { params: Promise<{ slug: string }> };

/* ═══════════════════════════════════════════════
   CONSTANTES DE LA MARCA
   ═══════════════════════════════════════════════ */
const MARCA = "Karen Sprockel's";
/** Foto de terciopelo que está en /public (hero, bento, taller, vitrina y pie). OJO: el nombre debe coincidir EXACTO con el archivo. */
const FOTO_TERCIOPELO = '/terciopelo2.webp';
/** HERO (web y celular): video con fondo negro (mix-blend screen). Para usar la foto en su lugar, deja HERO_VIDEO = ''. */
const HERO_VIDEO = '/n30.mp4';
/** Video SOLO para celular, con el terciopelo ya incluido dentro del video (sin mezcla en vivo = fluido).
    Déjalo '' mientras no exista el archivo en /public. */
const HERO_VIDEO_MOVIL = '';

const HERO_FOTO = '/pieza13.webp';
const HERO_SIN_FONDO = false;
/** Palabra gigante de fondo del hero: una línea por elemento */
const PALABRA_HERO = ['Karen', "Sprockel's"];
/** Palabra pequeña dorada que va debajo de la palabra gigante (déjala '' para quitarla) */
const PALABRA_LUX = 'Luxury';
/** Leyenda pequeña con la corona, sobre la palabra gigante (déjala '' para quitar corona y leyenda) */
const LEYENDA_CORONA = 'Alta joyería';
const INSTAGRAM = 'https://www.instagram.com/joyeria_jks_luxury';
/** Logos (carpeta public). Los dos se usan en la MONEDA de la vitrina y en la bienvenida. */
const LOGO_JKS = '/logo-jks.webp';
const LOGO_HANS = '/hans.webp';
const VIDEO_BIENVENIDA = '/bienvenida.mp4';
const POSTER_BIENVENIDA = '/bienvenida-poster.webp';
const DESARROLLADOR = 'VA_LABS Engineering';
/* Datos para la política de tratamiento de datos  ← COMPLÉTALOS (los vacíos no se muestran) */
const RAZON_SOCIAL = '';
const NIT = '';
const CORREO_DATOS = '';
const FECHA_POLITICA = '29 de noviembre de 2026';

/* WhatsApp de cada marca (10 dígitos; waLink agrega el 57) */
const WA_JKS = '3225390512';
const WA_JKS_2 = '3215400151';
const WA_HANS = '3046298269';
/** Imagen de la sección "Compra de oro" (carpeta public) */
const IMAGEN_COMPRA_ORO = '/compra-oro.webp';

/* ═══════════════════════════════════════════════
   FONDO DE TERCIOPELO CON LA FOTO (Taller = vino, Vitrina = zafiro)
   Va como PRIMER hijo de una sección con `position: relative; isolation: isolate; overflow: hidden`.
   ═══════════════════════════════════════════════ */
function FondoTela({ tono }: { tono: 'vino' | 'zafiro' }) {
  // La vitrina pide más calidad (es donde se notaba el pixelado); el taller va más liviano
  return (
    <div className={`ft ft-${tono}`} aria-hidden>
      <Image className="ft-img" src={FOTO_TERCIOPELO} alt="" fill sizes="100vw" quality={tono === 'zafiro' ? 90 : 70} />
      <div className="ft-tinte" />
      <div className="ft-halo" />
      <div className="ft-luz" />
      <div className="ft-vig" />
    </div>
  );
}

/* ═══════════════════════════════════════════════
   DESTELLOS DE DIAMANTE (chispas que brillan y desaparecen)
   Solo CSS: animan opacity + transform (no repintan). En móvil se ven la mitad.
   `n` = cuántas chispas (máx. 8) · `seed` = cambia las posiciones para que cada sección se vea distinta.
   ═══════════════════════════════════════════════ */
const DZ_POS: [number, number][] = [[7, 16], [21, 74], [34, 28], [47, 86], [60, 12], [73, 58], [86, 30], [93, 80]];
function Destellos({ n = 8, seed = 0 }: { n?: number; seed?: number }) {
  return (
    <div className="dz" aria-hidden>
      {DZ_POS.slice(0, n).map(([x, y], i) => {
        const st = {
          left: `${((x + seed * 9) % 94) + 3}%`,
          top: `${((y + seed * 17) % 88) + 5}%`,
          animationDelay: `${((i * 1.3 + seed * 0.7) % 7).toFixed(1)}s`,
          animationDuration: `${5 + ((i + seed) % 4)}s`,
          '--z': `${(0.75 + ((i * 7 + seed * 3) % 6) / 10).toFixed(2)}`,
        } as React.CSSProperties;
        return i % 2
          ? <i key={i} className="dz-e" style={st} />
          : <i key={i} style={st}><Gem size={14} strokeWidth={1.6} /></i>;
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   UTILIDADES
   ═══════════════════════════════════════════════ */
const cop = (v?: string) => {
  const n = Number(String(v ?? '').replace(/[.,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? `$${n.toLocaleString('es-CO')}` : null;
};
const instagramUser = (v?: string) => {
  const s = (v || '').trim();
  if (!s) return '';
  const m = s.match(/instagram\.com\/([^/?#]+)/i);
  return '@' + (m ? m[1] : s.replace(/^@/, ''));
};
const instagramUrl = (v?: string) => {
  const u = instagramUser(v).replace(/^@/, '');
  return u ? `https://instagram.com/${u}` : '#';
};
const waLink = (tel?: string) => {
  const d = (tel || '').replace(/\D/g, '');
  return d ? `https://wa.me/${d.length <= 10 ? '57' + d : d}` : '#';
};
const slugCat = (k: string) =>
  k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esFotoLocal = (src: string) => /^\/[^?#]+\.(jpe?g|png|webp|avif)$/i.test(src);

/* ═══════════════════════════════════════════════
   PROMOCIONES ACTIVAS
   ═══════════════════════════════════════════════ */
const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

async function promosActivas(): Promise<PromoP[]> {
  const hoy = hoyBogota();
  const filas = (await promosTienda()) as Promocion[];
  return filas
    .filter((p) => estadoPromo(p, hoy) === 'activa')
    .map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      descripcion: p.descripcion,
      tipo: p.tipo,
      valor: p.valor,
      hasta: p.hasta,
      dias: Math.max(0, Math.round((Date.parse(`${p.hasta}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86400000)),
      fotoUrl: p.fotoUrl ? rutaFoto(p.fotoUrl) : '',
      restantes: p.usosMax > 0 ? Math.max(0, p.usosMax - p.usos) : null,
    }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const f = await configTienda(slug);
  if (!f) return { title: 'Tienda no encontrada' };
  return {
    title: MARCA,
    description: f.encabezado || `Joyería fina en oro certificado · ${MARCA}`,
  };
}

/* ═══════════════════════════════════════════════
   ICONOS
   ═══════════════════════════════════════════════ */
const P: Record<string, React.ReactNode> = {
  gem: <><path d="M6 4h12l4 5-10 11L2 9z" /><path d="M2 9h20M9 4l-2 5 5 11 5-11-2-5" /></>,
  shield: <><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  truck: <><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8z" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  ring: <><circle cx="12" cy="15" r="6" /><path d="M9 6h6l2-3H7z" /></>,
  necklace: <><path d="M4 5c0 9 4 12 8 12s8-3 8-12" /><path d="m12 17 2.5 3L12 23l-2.5-3z" /></>,
  earring: <><circle cx="8" cy="6" r="2" /><circle cx="16" cy="6" r="2" /><path d="M8 8v6m8-6v6" /><circle cx="8" cy="17" r="2.5" /><circle cx="16" cy="17" r="2.5" /></>,
  bracelet: <><ellipse cx="12" cy="12" rx="9" ry="5" /><ellipse cx="12" cy="12" rx="6" ry="2.5" /></>,
  pendant: <><path d="M12 3v6" /><path d="M8 9h8l2 4-6 8-6-8z" /></>,
  headset: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></>,
  pin: <><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  ig: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".9" fill="currentColor" /></>,
  wa: <><path d="M3.5 20.5 5 16A8.5 8.5 0 1 1 8 19z" /><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2.2-1-.9.9c-1-.4-2-1.4-2.4-2.4l.9-.9-1-2.2z" /></>,
  tool: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />,
  pencil: <><path d="M12 20h9" /><path d="M16.5 3.5l4 4L8 20l-5 1 1-5z" /></>,
  spark: <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" />,
};
function Ic({ n, s = 20 }: { n: keyof typeof P; s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[n]}</svg>
  );
}

/* ═══════════════════════════════════════════════
   PEQUEÑOS COMPONENTES (solo CSS, sin JavaScript)
   ═══════════════════════════════════════════════ */
function Pl({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <div className="pl">
      <input type="checkbox" id={`pl-${id}`} className="pl-chk" aria-label={titulo} />
      <label htmlFor={`pl-${id}`} className="pl-h">
        <span>{titulo}</span>
        <ChevronDown className="pl-chev" size={16} aria-hidden />
      </label>
      <div className="pl-b"><div className="pl-in">{children}</div></div>
    </div>
  );
}
/** Bloque colapsable SOLO en móvil (en escritorio la cabecera se oculta y el contenido se ve normal). `icono` es opcional (lucide). */
function Colapsa({ id, sub, titulo, icono, children }: { id: string; sub: string; titulo: string; icono?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="gt" id={`${id}-bloque`}>
      <input type="checkbox" id={`${id}-chk`} className="gt-chk" aria-label={titulo} />
      <label htmlFor={`${id}-chk`} className="gt-h">
        <span className="gt-t">
          {icono && <span className="gt-ic" aria-hidden>{icono}</span>}
          <span><small>{sub}</small><b>{titulo}</b></span>
        </span>
        <ChevronDown className="gt-chev" size={22} aria-hidden />
      </label>
      <div className="gt-b"><div className="gt-in">{children}</div></div>
    </div>
  );
}

/** Política de tratamiento de datos en ventana emergente (popover del navegador). */
function PoliticaDatos({ direccion }: { direccion?: string }) {
  return (
    <div id="mw-politica" popover="auto" className="mw-pol" role="dialog" aria-labelledby="mw-politica-tit">
      <div className="mw-pol-h">
        <div>
          <h2 id="mw-politica-tit">Política de tratamiento de datos personales</h2>
          <small>Vigente desde el {FECHA_POLITICA}</small>
        </div>
        <button type="button" className="mw-pol-x" popoverTarget="mw-politica" popoverTargetAction="hide" aria-label="Cerrar">×</button>
      </div>
      <div className="mw-pol-b" tabIndex={0}>
          <h3>1. Responsable del tratamiento</h3>
          <ul>
            <li>Nombre comercial: {MARCA}</li>
            {RAZON_SOCIAL && <li>Razón social: {RAZON_SOCIAL}</li>}
            {NIT && <li>NIT / identificación: {NIT}</li>}
            {direccion && <li>Dirección: {direccion}</li>}
            {CORREO_DATOS && <li>Correo: <a href={`mailto:${CORREO_DATOS}`}>{CORREO_DATOS}</a></li>}
            <li>Teléfono / WhatsApp: <a href={waLink(WA_JKS)} target="_blank" rel="noopener noreferrer">{WA_JKS}</a></li>
          </ul>

          <h3>2. Marco legal</h3>
          <p>Esta política se rige por la Constitución Política de Colombia (artículo 15), la Ley 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) y las normas que los modifiquen o complementen. Aplica a los datos recibidos en este sitio web, incluida la sección de Joyería Hans, y en nuestros canales de atención.</p>

          <h3>3. Datos que recolectamos</h3>
          <ul>
            <li>Datos de identificación y contacto, como nombre y número de teléfono.</li>
            <li>Datos de entrega, como dirección, ciudad o zona.</li>
            <li>Información de pedidos, cotizaciones, fabricaciones y reparaciones: piezas, tallas, grabados, fotos de referencia y mensajes.</li>
          </ul>

          <h3>4. Finalidades</h3>
          <ul>
            <li>Gestionar pedidos, cotizaciones, fabricaciones, reparaciones y garantías.</li>
            <li>Coordinar pagos, envíos y entregas.</li>
            <li>Responder solicitudes, consultas y reclamos.</li>
            <li>Enviar información comercial y promociones, cuando lo hayas autorizado.</li>
            <li>Cumplir obligaciones legales, contables y tributarias.</li>
          </ul>

          <h3>5. Autorización</h3>
          <p>Al enviarnos tus datos mediante los formularios del sitio o nuestros canales de atención, autorizas de forma previa, expresa e informada su tratamiento para las finalidades descritas. Puedes revocar la autorización cuando la ley lo permita y no exista un deber legal o contractual de conservar la información.</p>

          <h3>6. Tus derechos</h3>
          <ul>
            <li>Conocer, actualizar y rectificar tus datos personales.</li>
            <li>Solicitar prueba de la autorización otorgada.</li>
            <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
            <li>Revocar la autorización o pedir la supresión de tus datos, en los casos previstos por la ley.</li>
            <li>Acceder gratuitamente a tus datos.</li>
            <li>Presentar quejas ante la Superintendencia de Industria y Comercio, una vez agotado el trámite de consulta o reclamo ante nosotros.</li>
          </ul>

          <h3>7. Consultas y reclamos</h3>
          <p>La atención de solicitudes sobre datos personales está a cargo de la administración de {MARCA}, a través de los datos de contacto del numeral 1. Indica tu nombre, identificación, medio de respuesta, la descripción de tu solicitud y los soportes que quieras aportar.</p>
          <ul>
            <li><b>Consultas:</b> se responden en máximo 10 días hábiles desde su recibo. Si no es posible, te informaremos los motivos y la nueva fecha, que no superará 5 días hábiles adicionales.</li>
            <li><b>Reclamos</b> (corrección, actualización, supresión o incumplimiento): se responden en máximo 15 días hábiles contados desde el día siguiente a su recibo, prorrogables hasta 8 días hábiles informando los motivos. Si el reclamo está incompleto, pediremos completarlo dentro de los 5 días siguientes; pasados 2 meses sin respuesta se entenderá desistido.</li>
          </ul>

          <h3>8. Con quién compartimos los datos</h3>
          <p>No vendemos tus datos. Solo los compartimos con quienes nos ayudan a prestar el servicio (por ejemplo, domiciliarios, transportadoras o proveedores tecnológicos), en la medida necesaria, o cuando una autoridad competente lo exija conforme a la ley.</p>

          <h3>9. Seguridad y conservación</h3>
          <p>Aplicamos medidas razonables para evitar la pérdida, alteración o acceso no autorizado a la información. Conservamos los datos mientras sean necesarios para las finalidades descritas o para cumplir obligaciones legales.</p>

          <h3>10. Menores de edad</h3>
          <p>Nuestros formularios están dirigidos a personas mayores de edad. No recolectamos de forma intencional datos de niñas, niños o adolescentes.</p>

          <h3>11. Cambios a esta política</h3>
          <p>Cualquier cambio sustancial se informará antes de aplicarlo, por medio de este sitio web. Si el cambio modifica las finalidades, pediremos una nueva autorización.</p>
      </div>
      <div className="mw-pol-f">
        <button type="button" className="mw-btn solid" popoverTarget="mw-politica" popoverTargetAction="hide">Cerrar</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   ESTILOS
   Hero nuevo = .hx-*   ·   Colecciones (bento) = .cl-*   ·   Fondo foto teñida (Taller/Vitrina) = .ft-*   ·   Moneda de logos = .mw-moneda*
   Destellos = .dz-*
   Hero viejo (.mw-hero, .hv, .hr-*) lo siguen usando Taller y Hans
   El menú del logo (.ml-*) tiene sus propios estilos dentro de MenuLogo.tsx
   ═══════════════════════════════════════════════ */
const css = (ff: string, sf: string) => `
/* ───────── 0. BASE ───────── */
html { scroll-behavior: smooth; }
body { margin: 0; background: #030c08; }
.mw { --v:#0b4a2e; --v2:#0f5f3b; --vd:#030c08; --vc:#e7efe9; --vm:#cfe0d5; --o:#b08d3c; --o2:#e0b73f; --o3:#f0d680;
  --crema:#f6f4ee; --tx:#14201a; --serif: ${ff}; --sans: ${sf};
  min-height: 100vh; background: var(--crema); color: var(--tx); font-family: ${sf}, system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 400; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
.mw * { box-sizing: border-box; }
.mw button, .mw input, .mw select, .mw textarea { font-family: inherit; }
/* El toque responde al instante (sin esperar el doble toque / zoom) */
.mw a, .mw button, .mw label, .mw summary { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.mw h1,.mw h2,.mw h3,.mw .mw-marca span { font-family: ${ff}, Georgia, serif; font-weight: 400; margin: 0; letter-spacing: .005em; }
.mw a { color: inherit; text-decoration: none; }
.mw svg { stroke-width: 2; }
.mw-wrap { max-width: 1180px; margin: 0 auto; padding: 0 28px; }
.mw-logo { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; background: var(--vd); border: 1.5px solid var(--o2); box-shadow: 0 0 0 3px rgba(224,183,63,.14), 0 4px 14px rgba(0,0,0,.4); flex-shrink: 0; }
.mw-pie .mw-logo { width: 64px; height: 64px; }
.mw .mc-precio b, .mw .mw-oro-bar b, .mw .mc-badge, .mw .mc-tot b, .mw .mc-it b { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif !important; font-weight: 700 !important; font-variant-numeric: lining-nums tabular-nums; }

/* Terciopelo SVG (ya no se usa en Taller/Vitrina; se deja por si lo necesitas en otra sección) */
.mw .tp { position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: -2; pointer-events: none; stroke-width: 0; }

/* Dorado en degradado. En títulos va en cursiva (más editorial). Estático a propósito: el brillo animado del texto repintaba la página en cada cuadro */
.mw-oroTxt { background: linear-gradient(100deg, #b08d3c 0%, #f0d680 30%, #fff4c7 50%, #e0b73f 70%, #b08d3c 100%); background-size: 220% 100%; background-position: 30% 0;
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }
.mw h1 .mw-oroTxt, .mw h2 .mw-oroTxt, .mw h3 .mw-oroTxt { display: inline-block; font-style: italic; font-weight: 500; padding: 0 .12em .06em 0; }

/* Chispas (hero viejo) */
.mw-spk { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 0; }
.mw-spk i { position: absolute; background: var(--o3); clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
  opacity: 0; will-change: transform, opacity; animation: mw-chispa 4.5s ease-in-out infinite; }
@keyframes mw-chispa { 0%,100% { opacity: 0; transform: scale(.3) rotate(0); } 45%,55% { opacity: .95; transform: scale(1) rotate(45deg); } }

/* ───────── DESTELLOS DE DIAMANTE (todas las secciones oscuras) ─────────
   Gema (lucide) y estrellita CSS que aparecen, brillan y se desvanecen. Solo opacity + transform. */
.dz { position: absolute; inset: 0; z-index: 1; overflow: hidden; pointer-events: none; contain: layout paint style; }
.mw-atelier > .dz { position: absolute; z-index: 1; }
.dz i { position: absolute; display: block; width: 15px; height: 15px; color: #fff1b8; opacity: 0; will-change: transform, opacity; animation: dz-br 6s ease-in-out infinite; }
.dz i svg { display: block; width: 100%; height: 100%; stroke-width: 1.6; fill: rgba(255,236,170,.28); }
.dz i.dz-e { width: 12px; height: 12px; background: #fff7d6; clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%); }
@keyframes dz-br {
  0%, 100% { opacity: 0; transform: scale(calc(var(--z, 1) * .3)) rotate(0deg); }
  10% { opacity: 1; transform: scale(var(--z, 1)) rotate(18deg); }
  22% { opacity: 0; transform: scale(calc(var(--z, 1) * .5)) rotate(40deg); }
}
@media (max-width: 860px) {
  .dz { display: none; }
}
@media (prefers-reduced-motion: reduce) { .dz { display: none; } }

/* ───────── 1. CABECERA (solo nombre + carrito; el logo flotante y su menú viven en MenuLogo) ───────── */
/* Sin blur de fondo (repintaba al hacer scroll) ni línea dorada: el logo queda DENTRO de la barra */
.mw-head { background: rgba(3,12,8,.96); position: sticky; top: 0; z-index: 20; }
.mw-head .mw-wrap { display: flex; justify-content: flex-end; align-items: center; gap: 12px; height: 68px; }
.mw-marca { display: flex; align-items: center; gap: 12px; font-size: 15px; letter-spacing: .2em; text-transform: uppercase; color: #f4efdc; min-width: 0; }
.mw-marca span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mw-iconos { grid-column: 3; display: flex; justify-content: flex-end; align-items: center; }
.mw .mc-hbtn { color: var(--o2); }
.mw-head .mc-hbtn, .mw-head svg { color: var(--o3); }

/* ───────── 2. HERO VIEJO (compartido con Taller y Hans) ───────── */
.mw-hero { position: relative; display: flex; flex-direction: column; min-height: min(90vh, 820px); overflow: hidden; color: #f4efdc; scroll-margin-top: 68px;
  background:
    radial-gradient(ellipse 42% 60% at 70% 48%, rgba(224,183,63,.10), transparent 70%),
    radial-gradient(ellipse 60% 70% at 15% 60%, rgba(15,95,59,.5), transparent 72%),
    linear-gradient(120deg, #030c08, #06241a 60%, #0a3a25); }
.mw .hv { position: absolute !important; top: 22px !important; bottom: auto !important; left: auto !important; right: clamp(24px, 8vw, 150px) !important;
  height: calc(100% - 150px) !important; width: auto !important; aspect-ratio: 478 / 850; object-fit: contain !important; object-position: center top; opacity: 0; transition: opacity 1.8s ease; border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 22%, #000 78%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 12%, #000 80%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 22%, #000 78%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 12%, #000 80%, transparent 100%);
  -webkit-mask-composite: source-in; mask-composite: intersect; }
.mw .hv.on { opacity: 1; }
.mw-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(3,12,8,.5) 0%, rgba(3,12,8,.28) 35%, rgba(3,12,8,0) 65%), linear-gradient(0deg, rgba(3,12,8,.7) 0%, transparent 22%); }

.mw-hero-in { position: relative; z-index: 1; flex: 1; display: flex; align-items: center; width: 100%; padding-top: 48px; padding-bottom: 40px; }
.mw .mw-hero-in { max-width: none; margin: 0; padding-left: clamp(24px, 6vw, 96px); padding-right: 24px; }
.mw-hero-txt { max-width: 560px; }
.mw-hero-txt > * { animation: mw-sube 1s cubic-bezier(.2,.7,.2,1) both; }
.mw-hero-txt > :nth-child(2) { animation-delay: .1s; } .mw-hero-txt > :nth-child(3) { animation-delay: .2s; } .mw-hero-txt > :nth-child(4) { animation-delay: .3s; } .mw-hero-txt > :nth-child(5) { animation-delay: .4s; }
@keyframes mw-up { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes mw-sube { from { transform: translateY(18px); } to { transform: none; } }
.mw-tag { display: inline-flex; align-items: center; gap: 14px; font-size: 11px; font-weight: 600; letter-spacing: .34em; text-transform: uppercase; color: var(--o2); }
.mw-tag::before { content: ""; width: 36px; height: 1px; background: linear-gradient(90deg, transparent, var(--o2)); }
.mw-hero h2 { font-size: clamp(34px, 4.4vw, 60px); line-height: 1.06; letter-spacing: .04em; text-transform: uppercase; margin: 20px 0 22px; color: #fbf6e6; text-shadow: 0 4px 30px rgba(0,0,0,.45); }
.mw-hero p { color: #d3ddd6; font-size: 15px; font-weight: 300; line-height: 1.7; max-width: 400px; margin: 0 0 28px; padding-left: 14px; border-left: 2px solid var(--o2); text-shadow: 0 2px 14px rgba(0,0,0,.6); }
.mw-cta { display: flex; gap: 14px; flex-wrap: wrap; }
.mw-btn { position: relative; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; border: 1px solid rgba(224,183,63,.7); color: #f4efdc !important; padding: 15px 30px; font-size: 11.5px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; transition: .25s; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.mw-btn:hover { background: rgba(224,183,63,.14); border-color: var(--o2); }
.mw-btn.solid { background: linear-gradient(135deg, var(--o3), var(--o2) 55%, var(--o)); color: #1a1405 !important; border-color: transparent; }
.mw-btn.solid:hover { filter: brightness(1.08); }
/* Barrido de brillo con transform (antes movía "left" y forzaba recalcular el diseño en cada cuadro) */
.mw-btn.solid::after { content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.6), transparent); transform: translateX(0) skewX(-20deg); animation: mw-barrido 4.5s ease-in-out infinite; will-change: transform; }
@keyframes mw-barrido { 0%, 55% { transform: translateX(0) skewX(-20deg); } 100% { transform: translateX(500%) skewX(-20deg); } }

.mw-hero-logo { margin: 0 0 22px 7px; }
.mw-hero-logo img { display: block; width: clamp(88px, 8vw, 120px); height: auto; aspect-ratio: 1; border-radius: 50%; object-fit: cover; background: var(--vd); border: 2px solid var(--o2);
  box-shadow: 0 0 0 6px rgba(224,183,63,.14), 0 0 0 7px rgba(224,183,63,.38), 0 14px 34px rgba(0,0,0,.5); animation: mw-flota 7s ease-in-out infinite; }
@keyframes mw-flota { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }

.mw-oro-bar { position: relative; z-index: 1; width: 100%; max-width: none; padding: 0 28px 60px; background: transparent; scroll-margin-top: 68px; }
.mw-oro-in { max-width: 1180px; margin: 0 auto; padding: 16px 26px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
  border: 1px solid rgba(224,183,63,.45); border-radius: 14px; background: linear-gradient(135deg, rgba(8,42,27,.9), rgba(3,12,8,.92));
  box-shadow: 0 18px 44px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.07); }
.mw-oro-in > span { display: inline-flex; align-items: center; gap: 10px; font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--o2); }
.mw-oro-in > span::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 3px rgba(74,222,128,.25); }
.mw-oro-in div { display: flex; gap: 0; }
.mw-oro-in div p { padding: 0 28px; } .mw-oro-in div p + p { border-left: 1px solid rgba(224,183,63,.25); } .mw-oro-in div p:last-child { padding-right: 0; }
.mw-oro-in small { display: block; font-size: 10.5px; letter-spacing: .16em; color: #8fa397; margin-bottom: 2px; }
.mw-oro-in b { font-size: 19px; color: var(--o3); } .mw-oro-in em { font-style: normal; font-size: 11px; color: #8fa397; margin-left: 4px; }

/* ───────── 3. BENEFICIOS + FRANJA DE LUJO ───────── */
.mw-ben { background: linear-gradient(180deg, #f3ecdc, #ece3cf); border-bottom: 1px solid #ddd1b0; }
.mw-ben .mw-wrap { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; padding-top: 22px; padding-bottom: 22px; }
.mw-b { display: flex; gap: 14px; align-items: center; padding: 0 18px; transition: transform .3s; }
.mw-b:hover { transform: translateY(-3px); }
.mw-b + .mw-b { border-left: 1px solid rgba(176,141,60,.35); }
.mw-b > span { width: 42px; height: 42px; display: grid; place-items: center; color: var(--v); flex-shrink: 0; border: 1px solid var(--o); border-radius: 50%; background: rgba(255,255,255,.75); transition: .3s; }
.mw-b:hover > span { background: var(--v); color: var(--o3); box-shadow: 0 6px 16px rgba(11,74,46,.3); }
.mw-b b { display: block; font-size: 13.5px; font-weight: 600; letter-spacing: .02em; } .mw-b small { color: #6b7a72; font-size: 12.5px; font-weight: 300; }

.mw-marq { overflow: hidden; background: #030c08; border-block: 1px solid rgba(224,183,63,.3); padding: 13px 0; -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
.mw-marq-t { display: flex; width: max-content; animation: mw-marq 32s linear infinite; will-change: transform; }
.mw-marq-t span { display: inline-flex; align-items: center; gap: 22px; padding-right: 22px; font: italic 400 13px/1 ${ff}, Georgia, serif; letter-spacing: .28em; text-transform: uppercase; color: var(--o3); white-space: nowrap; }
.mw-marq-t svg { color: var(--o2); }
@keyframes mw-marq { to { transform: translateX(-50%); } }

/* ───────── 4. TÍTULOS DE SECCIÓN ───────── */
.mw-sec { padding: 64px 0 4px; scroll-margin-top: 68px; }
.mw-tit { margin-bottom: 26px; }
.mw-tit small { display: block; font-size: 11px; font-weight: 600; letter-spacing: .34em; text-transform: uppercase; color: var(--o); margin-bottom: 10px; }
.mw-tit h3 { font-size: clamp(30px, 3.8vw, 46px); line-height: 1.08; color: var(--v); }
.mw-tit i { display: block; width: 64px; height: 1px; background: linear-gradient(90deg, var(--o2), transparent); margin-top: 16px; }
.mw-tit.c { text-align: center; }
.mw-tit.c i { margin: 16px auto 0; background: linear-gradient(90deg, transparent, var(--o2), transparent); }

/* ───────── 5. CATÁLOGO ───────── */
.mw-gris { position: relative; color: var(--tx);
  background:
    radial-gradient(ellipse 50% 30% at 0% 0%, rgba(15,95,59,.18), transparent 70%),
    radial-gradient(ellipse 45% 30% at 100% 60%, rgba(255,255,255,.55), transparent 70%),
    radial-gradient(rgba(11,74,46,.09) 1px, transparent 1.3px) 0 0 / 22px 22px,
    linear-gradient(180deg, #dfe4e1, #ccd3cf 50%, #dfe4e1); }
.mw-gris::before, .mw-gris::after { content: ""; position: absolute; left: 0; right: 0; height: 3px; z-index: 1; background: linear-gradient(90deg, transparent, var(--o2), var(--o3), var(--o2), transparent); }
.mw-gris::before { top: 0; } .mw-gris::after { bottom: 0; }
.mw-cat { position: relative; padding: 40px 0 56px; scroll-margin-top: 68px; background: radial-gradient(ellipse 60% 40% at 50% 0%, rgba(15,95,59,.35), transparent 70%), #040a07; }
.mw-aviso { text-align: center; font-size: 13px; color: #aebdb3; }

.mw .mc-pedir, .mw .mc-sig { background: linear-gradient(135deg, var(--o3), var(--o2) 55%, var(--o)); color: #1a1405 !important; letter-spacing: .18em; text-transform: uppercase; font-size: 12.5px; border-radius: 6px; }

/* ───────── 6. HANS ───────── */
#hans { color: #f4efdc; scroll-margin-top: 68px; }
#hans .mw-tit h3 { color: #f4efdc; } #hans .mw-tit small { color: var(--o2); }
#hans p { color: #d3ddd6; } #hans h2 { color: #fbf6e6; }
#hans .mw-btn { color: #f4efdc !important; } #hans .mw-btn.solid { color: #1a1405 !important; }

/* ───────── 7. TALLER: terciopelo VINO (foto teñida, ver sección 11e) ───────── */
.mw-atelier { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; scroll-margin-top: 68px; padding: 84px 0 44px; background: #12040a; }
.mw-atelier::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 2px; z-index: 1; background: linear-gradient(90deg, transparent, var(--o2), transparent); }
.mw-atelier .mw-tit h3 { color: #fbf6e6; } .mw-atelier .mw-tit small { color: var(--o3); }
.mw-atelier .mw-tit p { margin: 18px auto 0; max-width: 560px; font-size: 15px; font-weight: 300; line-height: 1.75; color: #e3cfd5; text-shadow: 0 2px 12px rgba(0,0,0,.5); }
.mw-atelier > .mw-wrap, .mw-atelier > section, .mw-atelier > div { position: relative; z-index: 1; }

.mw-pasos { list-style: none; margin: 34px 0 10px; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; counter-reset: paso; }
.mw-paso { position: relative; padding: 26px 18px 22px; text-align: center; border-radius: 14px; border: 1px solid rgba(224,183,63,.3);
  background: linear-gradient(170deg, rgba(255,255,255,.07), rgba(10,2,6,.7)); transition: transform .35s cubic-bezier(.2,.7,.2,1), border-color .3s, box-shadow .35s; }
.mw-paso:hover { transform: translateY(-6px); border-color: var(--o3); box-shadow: 0 20px 40px rgba(0,0,0,.45), 0 0 30px rgba(224,183,63,.18); }
.mw-paso::before { counter-increment: paso; content: "0" counter(paso); position: absolute; top: 10px; right: 14px; font: italic 400 28px/1 ${ff}, Georgia, serif; color: rgba(224,183,63,.26); }
.mw-paso > span { width: 54px; height: 54px; margin: 0 auto 14px; display: grid; place-items: center; border-radius: 50%; color: var(--o3); border: 1px solid var(--o2);
  background: radial-gradient(circle at 30% 25%, rgba(240,214,128,.25), rgba(10,2,6,.6)); box-shadow: 0 0 0 5px rgba(224,183,63,.08); transition: .35s; }
.mw-paso:hover > span { transform: rotate(-8deg) scale(1.08); background: var(--o2); color: #1a1405; }
.mw-paso b { display: block; font: 500 19px/1.2 ${ff}, Georgia, serif; color: #fbf6e6; margin-bottom: 6px; }
.mw-paso small { display: block; font-size: 13px; font-weight: 300; line-height: 1.6; color: #c9b4bb; }
.mw-paso + .mw-paso::after { content: ""; position: absolute; top: 52px; left: -17px; width: 18px; height: 1px; background: linear-gradient(90deg, transparent, var(--o2)); }

.mw-atelier-sep { position: relative; z-index: 1; display: flex; align-items: center; gap: 18px; max-width: 1180px; margin: 36px auto 0; padding: 0 28px; color: var(--o3); font-size: 11px; font-weight: 600; letter-spacing: .32em; text-transform: uppercase; }
.mw-atelier-sep::before, .mw-atelier-sep::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(224,183,63,.55)); }
.mw-atelier-sep::after { background: linear-gradient(270deg, transparent, rgba(224,183,63,.55)); }
.mw button.mw-btn { cursor: pointer; font-family: inherit; background-color: transparent; }
.mw button.mw-btn.solid { background: linear-gradient(135deg, var(--o3), var(--o2) 55%, var(--o)); }
.mw-rep { position: relative; z-index: 1; max-width: 1180px; margin: 28px auto 0; padding: 0 28px; display: grid; grid-template-columns: 1fr 1.15fr; gap: 20px; }
.mw-rep-info { padding: 32px 30px; border-radius: 24px; border: 1px solid rgba(224,183,63,.38); background: linear-gradient(160deg, rgba(24,8,14,.9), rgba(8,3,6,.92)); box-shadow: 0 24px 50px rgba(0,0,0,.45); }
.mw-rep-info h3 { font-size: clamp(26px, 3vw, 34px); color: #fbf6e6; }
.mw-rep-info > p { margin: 10px 0 0; font-size: 14px; font-weight: 300; line-height: 1.7; color: #bda9b0; }
.mw-rep-pasos { list-style: none; margin: 24px 0; padding: 0; display: grid; gap: 18px; }
.mw-rep-pasos li { display: flex; gap: 14px; align-items: flex-start; }
.mw-rep-pasos li > b { flex: 0 0 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; font: 700 14px/1 system-ui, sans-serif; color: #1a1405; background: linear-gradient(135deg, var(--o3), var(--o2)); }
.mw-rep-pasos strong { display: block; font-size: 15px; font-weight: 600; color: #f4efdc; margin-bottom: 2px; }
.mw-rep-pasos span { font-size: 13px; font-weight: 300; line-height: 1.55; color: #b19ea5; }
.mw-rep-tip { padding: 12px 14px; border-radius: 12px; border: 1px dashed rgba(224,183,63,.5); background: rgba(224,183,63,.06); font-size: 12.5px; line-height: 1.55; color: var(--o3); }
.mw-rep-srv { display: flex; flex-direction: column; padding: 32px 30px; border-radius: 24px; border: 1px solid rgba(224,183,63,.2); background: linear-gradient(160deg, rgba(255,255,255,.07), rgba(10,2,6,.7)); }
.mw-rep-srv h4 { font: 500 26px/1.2 ${ff}, Georgia, serif; color: #fbf6e6; margin: 0; }
.mw-rep-srv > p { margin: 8px 0 0; font-size: 13.5px; font-weight: 300; color: #bda9b0; line-height: 1.6; }
.mw-rep-lista { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 20px 0 26px; }
.mw-rep-s { display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 16px; font-size: 13.5px; color: #eadfe2; background: rgba(255,255,255,.045); border: 1px solid rgba(220,190,200,.22); transition: .3s; }
.mw-rep-s:hover { border-color: var(--o2); background: rgba(224,183,63,.09); transform: translateY(-3px); }
.mw-rep-s > span { flex: 0 0 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; color: var(--o3); border: 1px solid rgba(224,183,63,.55); background: rgba(10,2,6,.5); }
.mw-rep-meta { margin: 0 0 22px; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 13px; color: #c9b8be; }
.mw-rep-meta li { display: flex; gap: 8px; align-items: center; } .mw-rep-meta svg { color: var(--o2); flex: 0 0 auto; }
.mw-rep-srv .mw-btn { margin-top: auto; width: 100%; min-height: 54px; }
#personalizado, #taller { color: #f4efdc; scroll-margin-top: 68px; }
#personalizado h2, #personalizado h3, #taller h2, #taller h3 { color: #fbf6e6; }
#personalizado small, #taller small { color: var(--o2); }
#personalizado p, #taller p { color: #d3ddd6; }
#personalizado .mw-btn, #taller .mw-btn { color: #f4efdc !important; } #personalizado .mw-btn.solid, #taller .mw-btn.solid { color: #1a1405 !important; }
#taller input, #taller select, #taller textarea { transition: border-color .25s, box-shadow .25s; }
#taller input:focus, #taller select:focus, #taller textarea:focus { outline: none; border-color: var(--o2); box-shadow: 0 0 0 3px rgba(224,183,63,.22); }

/* ───────── 8. BANNER VITRINA: terciopelo esmeralda (foto, ver 11e/11f) + MONEDA de logos ───────── */
.mw-ban { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; background: #0b3a27; }
.mw-ban::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; z-index: 1; background: linear-gradient(90deg, transparent, var(--o2), transparent); }
.mw-ban-in { max-width: 1180px; margin: 0 auto; padding: 72px 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: center; }
.mw-ban-txt { max-width: 480px; }
.mw-ban h3 { font-size: clamp(32px, 4.4vw, 54px); line-height: 1.06; letter-spacing: .005em; margin: 18px 0 16px; color: #fbf6e6; text-shadow: 0 4px 30px rgba(0,0,0,.5); }
.mw-ban p { margin: 0 0 26px; font-size: 15px; font-weight: 300; line-height: 1.75; color: #cfdbe8; }
.mw-ban-cta { display: flex; gap: 12px; flex-wrap: wrap; }
.mw-btn-ig { gap: 9px; }

/* MONEDA: dos caras (logo JKS / logo Hans) que giran sobre su eje. Más pequeña = más nítida. Sin marco ni halo blanco */
.mw-vitrina { position: relative; display: grid; place-items: center; perspective: 1400px; padding: 12px 0; min-height: 250px; }
/* Halo suave: ahora con opacity baja (antes se veía como un borde blanco alrededor del logo) */
.mw-vit-halo { position: absolute; width: 46%; aspect-ratio: 1; border-radius: 50%; z-index: 0;
  background: radial-gradient(circle, rgba(240,214,128,.18), rgba(70,200,135,.12) 45%, transparent 70%); filter: blur(22px); opacity: .35; animation: mw-halo 6s ease-in-out infinite; }
@keyframes mw-halo { 0%,100% { opacity: .3; transform: scale(.95); } 50% { opacity: .55; transform: scale(1.04); } }
/* Capa exterior: solo flota. Capa interior: gira (así el movimiento se siente suave) */
.mw-moneda-w { position: relative; z-index: 1; width: min(40%, 210px); aspect-ratio: 1; animation: mw-moneda-flota 6s ease-in-out infinite; }
@keyframes mw-moneda-flota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
.mw-moneda { position: absolute; inset: 0; transform-style: preserve-3d; animation: mw-moneda-gira 12s cubic-bezier(.6, 0, .3, 1) infinite; }
/* 0–36% muestra JKS · 36–50% gira · 50–86% muestra Hans · 86–100% gira de vuelta */
@keyframes mw-moneda-gira {
  0%, 36%   { transform: rotateY(0deg); }
  50%, 86%  { transform: rotateY(180deg); }
  100%      { transform: rotateY(360deg); }
}
.mw-moneda-cara { position: absolute; inset: 0; display: block; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.mw-moneda-cara.dorso { transform: rotateY(180deg); }
/* Sin brillo extra (eso engordaba el borde blanco). Máscara más ajustada: recorta el halo blanco que trae el archivo del logo */
.mw-moneda-cara img { object-fit: contain; filter: drop-shadow(0 10px 20px rgba(2,24,14,.4));
  -webkit-mask-image: radial-gradient(circle closest-side, #000 90%, transparent 91.8%); mask-image: radial-gradient(circle closest-side, #000 90%, transparent 91.8%); }

/* ───────── 9. PIE: FOTO terciopelo de fondo ───────── */
.mw-pie { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; border-top: 1px solid rgba(224,183,63,.25); scroll-margin-top: 68px; background: #020805; }
.mw-pie .pie-fondo { object-fit: cover; object-position: center; z-index: -2; filter: brightness(.55) saturate(1); }
.mw-pie::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: linear-gradient(180deg, rgba(2,8,5,.45), rgba(2,8,5,.15) 35%, rgba(2,8,5,.7)); }
.mw-pie .mw-wrap { display: grid; grid-template-columns: 1.4fr 1fr 1fr 1.3fr; gap: 30px; padding-top: 52px; padding-bottom: 30px; }
.mw-pie ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 13.5px; font-weight: 300; color: #c9d6ce; }
.mw-pie ul a { transition: color .2s; } .mw-pie ul a:hover { color: var(--o3); }
.mw-pie p { font-family: ${ff}, Georgia, serif; font-style: italic; font-size: 15px; color: #d0dcd4; line-height: 1.65; margin: 14px 0 0; max-width: 280px; text-shadow: 0 2px 12px rgba(0,0,0,.6); }
.mw-wa { display: inline-flex; border: 1px solid var(--o2); color: #f4efdc !important; padding: 11px 20px; font-size: 11.5px; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; margin-top: 14px; transition: .25s; }
.mw-wa:hover { background: var(--o2); color: #1a1405 !important; }
.mw-copy { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 28px; border-top: 1px solid rgba(224,183,63,.14); padding: 16px 28px; text-align: center; font-size: 12px; font-weight: 300; letter-spacing: .04em; color: #9fb3a6; background: rgba(2,8,5,.35); }
.mw-copy a { color: #c5d0c8; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: rgba(224,183,63,.55); transition: color .2s; }
.mw-copy a:hover { color: var(--o3); }
.mw-copy b { color: var(--o3); font-weight: 600; letter-spacing: .08em; }
.mw-copy button { background: none; border: 0; padding: 4px 0; font: inherit; color: #c5d0c8; cursor: pointer; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: rgba(224,183,63,.55); transition: color .2s; }
.mw-copy button:hover { color: var(--o3); }

.mw-pol { position: fixed; inset: 0; margin: auto; width: min(720px, calc(100% - 28px)); height: fit-content; max-height: min(84vh, 780px); max-height: min(84dvh, 780px);
  padding: 0; overflow: hidden; border: 1px solid rgba(224,183,63,.55); border-radius: 18px; color: #d3ddd6; background: linear-gradient(165deg, #0a2a1c, #040f0a 55%);
  box-shadow: 0 30px 80px rgba(0,0,0,.7); }
.mw-pol:popover-open { display: flex; flex-direction: column; animation: mw-up .35s ease both; }
.mw-pol::backdrop { background: rgba(0,0,0,.78); }
@supports not selector(:popover-open) { .mw-pol { display: none; } }
.mw-pol-h { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 20px 22px 16px; border-bottom: 1px solid rgba(224,183,63,.28); }
.mw-pol-h h2 { font-size: clamp(19px, 3vw, 25px); line-height: 1.25; color: #fbf6e6; }
.mw-pol-h small { display: block; margin-top: 4px; font-size: 12px; color: #8fa397; }
.mw-pol-x { flex: 0 0 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; font-size: 24px; line-height: 1; color: var(--o3); background: rgba(3,12,8,.5); border: 1px solid rgba(224,183,63,.55); transition: .2s; }
.mw-pol-x:hover { background: var(--o2); color: #1a1405; }
.mw-pol-b { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 22px 20px; font-size: 14px; font-weight: 300; line-height: 1.7; overflow-wrap: anywhere; }
.mw-pol-b h3 { font-size: 18px; color: var(--o3); margin: 22px 0 6px; }
.mw-pol-b p { margin: 0 0 10px; } .mw-pol-b ul { margin: 0; padding-left: 20px; } .mw-pol-b li { margin-bottom: 5px; }
.mw-pol-b a { color: var(--o3); text-decoration: underline; text-underline-offset: 3px; }
.mw-pol-f { padding: 14px 22px; border-top: 1px solid rgba(224,183,63,.28); text-align: center; }
.mw-pol-f .mw-btn { min-width: 180px; }
.pl-fijo h5 { margin: 0 0 14px; font: 600 11px/1 ${sf}, system-ui, sans-serif; letter-spacing: .26em; text-transform: uppercase; color: var(--o2); }
.mw-ig { display: inline-flex; align-items: center; gap: 10px; margin-top: 16px; min-height: 44px; padding: 0 16px 0 12px; border-radius: 999px; font-size: 13px; font-weight: 500; color: #f0d680 !important;
  border: 1px solid rgba(224,183,63,.55); background: rgba(224,183,63,.06); transition: .2s; -webkit-tap-highlight-color: transparent; }
.mw-ig:hover { background: var(--o2); color: #1a1405 !important; }
.pl { position: relative; }
.pl-chk { position: absolute; opacity: 0; pointer-events: none; }
.pl-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 0 14px; cursor: default;
  font: 600 11px/1 ${sf}, system-ui, sans-serif; letter-spacing: .26em; text-transform: uppercase; color: var(--o2); }
.pl-chev { display: none; }

.gt-chk { position: absolute; opacity: 0; pointer-events: none; }
.gt-h { display: none; }

/* ───────── 10. RESPONSIVE ───────── */
@media (max-width: 960px) {
  .mw-ben .mw-wrap { grid-template-columns: repeat(2, 1fr); gap: 18px 0; }
  .mw-b:nth-child(3) { border-left: 0; }
  .mw-pie .mw-wrap { grid-template-columns: 1fr 1fr; }
  .mw-ban-in { grid-template-columns: 1fr; gap: 22px; padding: 56px 28px; }
  .mw-ban-txt { max-width: 560px; }
  .mw-pasos { grid-template-columns: repeat(2, 1fr); }
  .mw-paso + .mw-paso::after { display: none; }
  .mw-rep { grid-template-columns: 1fr; }
}
@media (max-width: 860px) {
  .mw-copy { padding-bottom: calc(16px + 78px + env(safe-area-inset-bottom)); }
  .gt { position: relative; padding: 20px 16px 6px; scroll-margin-top: 68px; }
  /* Cabecera colapsable: esmeralda oscuro y sutil (sin grano ni blanco). El borde y el fondo van con poca opacidad */
  .gt-h { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 68px; padding: 12px 16px; border-radius: 16px; cursor: pointer; color: #f4efdc;
    background: linear-gradient(160deg, rgba(15,82,54,.72), rgba(4,23,15,.9)); border: 1px solid rgba(224,183,63,.26); box-shadow: 0 6px 16px rgba(3,12,8,.16); -webkit-tap-highlight-color: transparent; }
  .gt-t { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .gt-ic { flex: 0 0 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; color: var(--o3); border: 1px solid rgba(224,183,63,.38); background: rgba(3,12,8,.35); }
  .gt-h small { display: block; font-size: 10.5px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--o2); margin-bottom: 5px; }
  .gt-h b { display: block; font-family: ${ff}, Georgia, serif; font-weight: 500; font-size: 19px; line-height: 1.2; }
  .gt-chev { flex: 0 0 auto; color: var(--o2); transition: transform .25s ease; }
  .gt-chk:checked ~ .gt-h .gt-chev { transform: rotate(180deg); }
  .gt-chk:focus-visible ~ .gt-h { outline: 2px solid var(--o2); outline-offset: 2px; }
  .gt-b { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .3s ease; }
  .gt-chk:checked ~ .gt-b { grid-template-rows: 1fr; }
  .gt-in { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear .3s; }
  .gt-chk:checked ~ .gt-b .gt-in { visibility: visible; transition-delay: 0s; }
  .gt .mw-ban { border-radius: 20px; margin-top: 12px; }
}
@media (max-width: 600px) {
  .mw-wrap { padding: 0 16px; } .mw-head .mw-wrap { height: 58px; }
  .mw-hero { min-height: max(72svh, 640px); justify-content: space-between; }
  .mw .mw-hero-in { flex: 0 0 auto; justify-content: center; padding: 14px 16px 8px; }
  .mw-hero-logo { display: none; }
  .mw-hero-txt { width: 100%; max-width: 420px; text-align: center; }
  .mw-tag::after { content: ""; width: 36px; height: 1px; background: linear-gradient(270deg, transparent, var(--o2)); }
  .mw-hero p { font-size: 14px; margin: 0 auto 22px; padding: 0; border-left: 0; max-width: 300px; text-align: center; }
  .mw-cta { justify-content: center; }
  .mw .hv { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; aspect-ratio: auto !important; object-fit: cover !important; object-position: 62% 30%; opacity: 0; transition: opacity 1.8s ease; border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
    -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,.45) 0%, #000 50%, #000 100%), linear-gradient(180deg, transparent 0%, #000 10%, #000 78%, transparent 100%);
    mask-image: linear-gradient(90deg, rgba(0,0,0,.45) 0%, #000 50%, #000 100%), linear-gradient(180deg, transparent 0%, #000 10%, #000 78%, transparent 100%);
    -webkit-mask-composite: source-in; mask-composite: intersect; }
  .mw .hv.on { opacity: 1; }
  .mw-shade { background: linear-gradient(180deg, rgba(2,8,5,.45) 0%, rgba(2,8,5,.55) 45%, rgba(2,8,5,.82) 100%), linear-gradient(90deg, rgba(2,8,5,.4), transparent 70%); }
  .mw-btn { flex: 1; padding: 15px 16px; }
  .mw-oro-bar { padding: 8px 16px 22px; }
  .mw-oro-in { flex-direction: column; align-items: stretch; gap: 10px; padding: 12px 14px; text-align: center; }
  .mw-oro-in > span { width: 100%; justify-content: center; }
  .mw-oro-in div { width: 100%; }
  .mw-oro-in div p { flex: 1; padding: 0 8px; text-align: center; }
  .mw-oro-in div p:last-child { padding-right: 8px; }
  .mw-oro-in b { font-size: 15px; }

  .mw-ben .mw-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 16px; padding-bottom: 16px; }
  .mw-b, .mw-b + .mw-b, .mw-b:nth-child(3) { flex-direction: column; justify-content: flex-start; align-items: center; text-align: center; gap: 8px; padding: 14px 10px 12px; border: 1px solid rgba(176,141,60,.4); border-radius: 14px; background: rgba(255,255,255,.55); }
  .mw-b > span { width: 40px; height: 40px; }
  .mw-b b { font-size: 12.5px; line-height: 1.25; }
  .mw-b small { display: block; margin-top: 3px; font-size: 11px; line-height: 1.35; }

  .mw-sec { padding-top: 44px; } .mw-cat { padding: 24px 0 36px; }

  .mw-atelier { padding: 56px 0 24px; }
  .mw-pasos { gap: 10px; margin-top: 26px; }
  .mw-paso { padding: 22px 10px 16px; } .mw-paso > span { width: 46px; height: 46px; } .mw-paso b { font-size: 16px; } .mw-paso small { font-size: 12px; }
  .mw-atelier-sep { padding: 0 16px; letter-spacing: .2em; }
  #personalizado, #taller { scroll-margin-top: 58px; }
  #personalizado .mw-btn, #taller .mw-btn { min-height: 48px; }

  .mw-ban-in { padding: 36px 16px 30px; }
  .mw-ban-cta .mw-btn { flex: 1 1 100%; }
  .mw-vitrina { min-height: 180px; padding: 4px 0; }
  .mw-moneda-w { width: min(44%, 150px); }

  .mw-rep { padding: 0 16px; gap: 14px; }
  .mw-rep-info, .mw-rep-srv { padding: 24px 20px; border-radius: 20px; }
  .mw-rep-lista { grid-template-columns: 1fr 1fr; gap: 10px; }
  .mw-rep-s { flex-direction: column; text-align: center; gap: 8px; padding: 14px 8px; font-size: 12.5px; }

  .mw-pie .mw-wrap { grid-template-columns: 1fr; gap: 0; padding-top: 32px; }
  .mw-pie-marca { padding-bottom: 22px; }
  .pl-fijo { border-top: 1px solid rgba(255,255,255,.1); padding: 18px 0 20px; }
  .pl-fijo h5 { margin-bottom: 12px; }
  .pl-fijo ul { display: flex; flex-wrap: wrap; gap: 8px; }
  .pl-fijo ul a { display: inline-flex; align-items: center; min-height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.16); color: #d6e0d9; font-size: 13px; }
  .mw-ig { width: 100%; justify-content: center; }
  .pl { border-top: 1px solid rgba(255,255,255,.1); }
  .pl:last-child { border-bottom: 1px solid rgba(255,255,255,.1); }
  .pl-h { padding: 0; min-height: 52px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .pl-chk:focus-visible ~ .pl-h { outline: 2px solid var(--o2); outline-offset: 2px; }
  .pl-chev { display: block; transition: transform .25s ease; }
  .pl-chk:checked ~ .pl-h .pl-chev { transform: rotate(180deg); }
  .pl-b { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .28s ease; }
  .pl-chk:checked ~ .pl-b { grid-template-rows: 1fr; }
  .pl-in { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear .28s; }
  .pl-chk:checked ~ .pl-b .pl-in { visibility: visible; transition-delay: 0s; padding-bottom: 16px; }
}

/* ───────── 11. ESCRITORIO (601px+): video del hero viejo (Taller/Hans) ───────── */
@media (min-width: 601px) {
  .mw .hv { top: 0 !important; bottom: 128px !important; left: auto !important; margin: auto 0 !important;
    right: max(clamp(24px, 12vw, 220px), calc((100% - 1180px) / 2 + 60px)) !important;
    height: min(calc(100% - 150px), 560px, 62vw) !important;
    width: auto !important; aspect-ratio: 478 / 850 !important; object-fit: cover !important; object-position: center !important;
    -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 24%, #000 76%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 16%, #000 80%, transparent 100%);
    mask-image: linear-gradient(90deg, transparent 0%, #000 24%, #000 76%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 16%, #000 80%, transparent 100%);
    -webkit-mask-composite: source-in; mask-composite: intersect; }
  .mw .mw-shade { background:
    radial-gradient(ellipse 26% 55% at 76% 42%, rgba(15,95,59,.32), transparent 72%),
    linear-gradient(0deg, rgba(3,12,8,.7) 0%, transparent 24%); }
}
@media (min-width: 601px) and (max-width: 1060px) {
  .mw .mw-hero-txt { max-width: 50vw; }
  .mw .hv { right: 3vw !important; }
}

/* ───────── 11b. Anillo giratorio (hero viejo) ───────── */
.hr-movil { display: contents; }
.hr-web { position: absolute; z-index: 1; top: 0; bottom: 96px; right: max(2vw, calc((100% - 1320px) / 2)); aspect-ratio: 1 / 1; max-width: none; }
.hr-web::before { content: ""; position: absolute; inset: 6%; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(224,183,63,.16), rgba(15,95,59,.22) 45%, transparent 70%); filter: blur(30px); animation: mw-halo 6s ease-in-out infinite; }
.hr-web canvas { display: block; position: relative; z-index: 1; width: 100%; height: 100%; cursor: grab; touch-action: pan-y; outline: none; -webkit-user-select: none; user-select: none; }
.hr-web canvas:active { cursor: grabbing; }
.hr-web canvas:focus-visible { outline: 2px solid var(--o2); outline-offset: -3px; border-radius: 20px; }
.hr-fuente { position: absolute; width: 2px; height: 2px; overflow: hidden; opacity: 0; pointer-events: none; }
.hr-fuente video { width: 2px; height: 2px; }
.hr-ctl { position: absolute; left: 50%; right: auto; bottom: 1%; transform: translateX(-50%); z-index: 2; display: flex; align-items: center; gap: 12px; }
.hr-ctl button { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; cursor: pointer; font-size: 22px; line-height: 1; color: var(--o3); background: rgba(3,12,8,.75); border: 1px solid rgba(224,183,63,.5); transition: .2s; }
.hr-ctl button:hover { background: var(--o2); color: #1a1405; }
.hr-pts { display: flex; gap: 8px; }
.hr-pts i { width: 8px; height: 8px; border-radius: 50%; background: rgba(224,183,63,.3); transition: .3s; }
.hr-pts i[data-on="true"] { width: 24px; border-radius: 4px; background: var(--o2); }
@media (min-width: 601px) {
  .hr-movil { display: none; }
  .mw .mw-hero-in { pointer-events: none; }
  .mw .mw-hero-txt { pointer-events: auto; }
}
@media (min-width: 601px) and (max-width: 1060px) { .hr-web { right: -2vw; } .mw .mw-hero-txt { max-width: 46vw; } }
@media (max-width: 600px) { .hr-web { display: none; } }

.hr-pre { position: absolute; z-index: 0; object-fit: cover; pointer-events: none; }
@media (max-width: 600px) { .hr-pre { inset: 0; width: 100%; height: 100%; object-position: 62% 30%; } }
@media (min-width: 601px) {
  .hr-pre { top: 28px; height: calc(100% - 178px); width: auto; aspect-ratio: .72 / 1; max-width: 44vw;
    right: max(4vw, calc((100% - 1260px) / 2)); border-radius: 999px 999px 30px 30px; }
}

/* ───────── 11c. HERO NUEVO: terciopelo ESMERALDA + palabra gigante + joya ───────── */
.hx { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; min-height: min(92vh, 840px); scroll-margin-top: 68px; background: #020805; }
/* cadena dorada en el borde inferior */
.hx::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 8px; z-index: 3;
  background: repeating-linear-gradient(90deg, #b08d3c 0 10px, #f0d680 10px 16px, #b08d3c 16px 24px); }

/* Foto de terciopelo de fondo + degradado para dar profundidad y legibilidad */
.hx-fondo { object-fit: cover; object-position: 50% 42%; z-index: -2; transform: scale(.92); transform-origin: 50% 45%;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 82%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 18%, #000 82%, transparent 100%);
  -webkit-mask-composite: source-in; mask-composite: intersect; }
.hx-vel { position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    linear-gradient(180deg, rgba(2,8,5,.40) 0%, rgba(2,8,5,.05) 38%, rgba(2,8,5,.15) 68%, rgba(2,8,5,.75) 100%),
    linear-gradient(90deg, rgba(2,8,5,.35) 0%, transparent 30%, transparent 70%, rgba(2,8,5,.35) 100%),
    radial-gradient(ellipse 60% 55% at 50% 45%, rgba(20,100,64,.20), transparent 75%); }
@media (max-width: 860px) {
  .hx-fondo { object-position: 58% 50%; }
  .hx-vel { background: linear-gradient(180deg, rgba(2,8,5,.6) 0%, rgba(2,8,5,.25) 35%, rgba(2,8,5,.4) 65%, rgba(2,8,5,.92) 100%); }
}

/* Palabra gigante de fondo, CENTRADA (sin desplazamiento): más suave para que el video del hero tenga protagonismo */
.hx-giant { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); z-index: 0; width: 100%; text-align: center; pointer-events: none; user-select: none;
  font-family: ${ff}, Georgia, serif; font-weight: 500; font-size: clamp(84px, 15.5vw, 290px); line-height: .86; letter-spacing: -.025em; }
.hx-giant span { display: block; white-space: nowrap; padding-right: .025em;
  background: linear-gradient(180deg, rgba(185,240,208,.30) 0%, rgba(80,165,118,.11) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent;
  -webkit-text-stroke: 1px rgba(240,214,128,.32); }
.hx-giant span:first-child { font-style: italic; font-weight: 400; }
/* "Luxury": capa propia encima de la joya (así la Y no se pierde detrás del aro). Centrada justo debajo de la palabra gigante */
.hx-lux { position: absolute; z-index: 3; left: 0; right: 0; pointer-events: none; user-select: none;
  top: calc(46% + 0.86 * clamp(84px, 15.5vw, 290px) + clamp(10px, 1.6vw, 28px));
  display: flex; align-items: center; justify-content: center; gap: clamp(14px, 2vw, 34px); padding-left: .85em;
  font-family: ${sf}, system-ui, sans-serif; font-style: normal; font-weight: 500; font-size: clamp(14px, 2.3vw, 42px); line-height: 1; letter-spacing: .85em; text-transform: uppercase;
  filter: drop-shadow(0 2px 14px rgba(0,0,0,.75)); }
.hx-lux::before, .hx-lux::after { content: ""; flex: 0 0 auto; width: clamp(40px, 7vw, 130px); height: 1px; background: linear-gradient(90deg, transparent, #f0d680); }
.hx-lux::after { background: linear-gradient(270deg, transparent, #f0d680); }

/* Corona + leyenda "Alta joyería": toque de casa de joyería londinense, sobre la palabra gigante */
.hx-corona { position: absolute; z-index: 3; top: clamp(26px, 6vh, 64px); left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 10px;
  pointer-events: none; user-select: none; color: #f0d680; filter: drop-shadow(0 2px 12px rgba(0,0,0,.7)); }
.hx-corona svg { stroke-width: 1.3; }
.hx-corona span { display: flex; align-items: center; gap: 16px; font: 500 10.5px/1 ${sf}, system-ui, sans-serif; letter-spacing: .5em; text-transform: uppercase; padding-left: .5em; }
.hx-corona span::before, .hx-corona span::after { content: ""; width: clamp(28px, 6vw, 90px); height: 1px; background: linear-gradient(90deg, transparent, #f0d680); }
.hx-corona span::after { background: linear-gradient(270deg, transparent, #f0d680); }

.hx-luz { position: absolute; z-index: 0; left: 50%; top: 0; width: min(76vw, 980px); height: 100%; transform: translateX(-50%); pointer-events: none;
  background: conic-gradient(from 0deg at 50% 0%, transparent 0deg 154deg, rgba(255,244,199,.05) 168deg, rgba(255,244,199,.15) 180deg, rgba(255,244,199,.05) 192deg, transparent 206deg 360deg);
  -webkit-mask-image: linear-gradient(180deg, #000 0%, transparent 88%); mask-image: linear-gradient(180deg, #000 0%, transparent 88%); }

/* El HeroVideo controla la opacidad en línea (cruce rápido entre los dos videos en móvil) */
.hx-video { opacity: 0; position: absolute; z-index: 1; left: 50%; top: -22%; height: 150%; width: auto; aspect-ratio: 478 / 850; transform: translateX(-50%); object-fit: cover; pointer-events: none;
  mix-blend-mode: screen; transition: opacity .6s ease;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%); }
/* viñeta: oscurece bordes como en la referencia */
.hx::before { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background: linear-gradient(180deg, rgba(2,8,5,.35) 0%, transparent 18%, transparent 72%, rgba(2,8,5,.5) 100%), linear-gradient(90deg, rgba(2,8,5,.25) 0%, transparent 28%, transparent 72%, rgba(2,8,5,.25) 100%); }

.hx-foto { position: absolute; z-index: 1; left: 50%; bottom: 8px; transform: translateX(-50%); width: min(44vw, 560px); height: 100%; }
.hx-foto img { object-fit: contain; object-position: center bottom; filter: drop-shadow(0 30px 40px rgba(0,0,0,.45)); }
.hx-mask { top: 50%; bottom: auto; width: min(40vw, 520px); height: auto; aspect-ratio: 1; transform: translate(-50%, -46%); }
.hx-mask img { object-fit: cover; object-position: center; border-radius: 50%; filter: none;
  box-shadow: 0 0 0 1px rgba(240,214,128,.55), 0 0 0 10px rgba(240,214,128,.07), 0 40px 90px rgba(0,0,0,.55), 0 0 120px rgba(240,214,128,.18);
  -webkit-mask-image: radial-gradient(circle at 50% 50%, #000 62%, transparent 74%); mask-image: radial-gradient(circle at 50% 50%, #000 62%, transparent 74%); }

/* Etiqueta dorada pequeña (también la usan las colecciones) */
.hx-kick { display: inline-flex; align-items: center; gap: 14px; font-size: 11px; font-weight: 600; letter-spacing: .36em; text-transform: uppercase; color: var(--o3); }
.hx-kick::before { content: ""; width: 38px; height: 1px; background: linear-gradient(90deg, transparent, var(--o3)); }

/* Tarjeta del precio del oro (sin blur de fondo: más liviana) */
.hx-card { position: absolute; z-index: 3; border-radius: 24px; border: 1px solid rgba(255,255,255,.16); background: rgba(5,18,12,.7); box-shadow: 0 18px 40px rgba(0,0,0,.4); }
/* Precio del oro: ABAJO en la esquina, ya no tapa la palabra gigante */
.hx-oro { right: clamp(80px, 7vw, 110px); bottom: 28px; width: 290px; padding: 14px 20px; scroll-margin-top: 68px; background: rgba(3,14,9,.78); }
.hx-oro small { display: block; font-size: 10.5px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--o3); margin-bottom: 10px; }
.hx-oro > div { display: flex; gap: 22px; }
.hx-oro p { margin: 0; }
.hx-oro em { display: block; font-style: normal; font-size: 11px; letter-spacing: .14em; color: #9fb7a8; margin-bottom: 2px; }
.hx-oro b { font: 700 19px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #fff4c7; font-variant-numeric: lining-nums tabular-nums; }
.hx-oro span { font-size: 11px; color: #9fb7a8; margin-left: 4px; }

.hx-pill { position: absolute; z-index: 3; left: clamp(24px, 6vw, 96px); bottom: 48px; display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 0 36px;
  border-radius: 999px; background: linear-gradient(135deg, #f7d9b0, #f0b98a); color: #2a1a08 !important; font-size: 14px; font-weight: 600; letter-spacing: .08em; box-shadow: 0 10px 26px rgba(0,0,0,.35); transition: transform .25s, filter .25s; }
.hx-pill:hover { transform: translateY(-3px); filter: brightness(1.06); }

@media (max-width: 1060px) {
  .hx-foto { width: min(54vw, 480px); }
}
@media (max-width: 860px) {
  .hx { min-height: max(720px, 90svh); }
  .hx-video { left: 0; top: 0; width: 100%; height: 100%; aspect-ratio: auto; transform: none; object-position: 62% 30%;
    -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 10%, #000 78%, transparent 100%);
    mask-image: linear-gradient(180deg, transparent 0%, #000 10%, #000 78%, transparent 100%); }
  .hx::before { background: linear-gradient(180deg, rgba(3,12,8,.45) 0%, rgba(3,12,8,.1) 30%, rgba(3,12,8,.15) 60%, rgba(3,12,8,.75) 100%); }
  .hx-luz { display: none; }
  .hx-corona { top: 20px; }
  .hx-corona span { font-size: 9.5px; letter-spacing: .4em; padding-left: .4em; }
  /* Palabra gigante también en móvil (como en la web), detrás del video */
  .hx-giant { top: 20%; font-size: clamp(60px, 17.5vw, 150px); }
  .hx-lux { top: calc(20% + 0.86 * clamp(60px, 17.5vw, 150px) + 10px); padding-left: .6em; gap: 12px;
    font-size: clamp(12px, 3.6vw, 20px); letter-spacing: .6em; }
  .hx-lux::before, .hx-lux::after { width: clamp(24px, 9vw, 60px); }
  .hx-foto { width: min(92vw, 440px); height: 58%; bottom: 160px; }
  .hx-mask { width: min(78vw, 380px); height: auto; top: 50%; bottom: auto; }
  .hx-pill { left: 50%; transform: translateX(-50%); bottom: 96px; }
  .hx-pill:hover { transform: translateX(-50%); }
  /* precio del oro: franja pegada al borde inferior, debajo de todo */
  .hx-oro { left: 12px; right: 12px; width: auto; bottom: 18px; padding: 10px 14px; border-radius: 16px; background: rgba(3,12,8,.88); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .hx-oro small { margin: 0; max-width: 90px; line-height: 1.3; }
  .hx-oro > div { gap: 16px; }
  .hx-oro b { font-size: 16px; }
}
@media (min-width: 861px) and (prefers-reduced-motion: no-preference) {
  .hx-foto:not(.hx-mask) img { animation: hx-flota 7s ease-in-out infinite; }
  @keyframes hx-flota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
}

/* ───────── 11d. COLECCIONES (BENTO): FOTO de terciopelo + haz de luz + tarjetas claras ───────── */
.cl { position: relative; isolation: isolate; overflow: hidden; color: #f4efdc; scroll-margin-top: 68px; padding: 100px 0 90px; background: #04130c; }
/* cadena dorada superior */
.cl::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 8px; z-index: 2;
  background: repeating-linear-gradient(90deg, #b08d3c 0 10px, #f0d680 10px 16px, #b08d3c 16px 24px); }
/* Foto de terciopelo: se ve la tela con su brillo natural (poco oscurecida) */
.cl-fondo { object-fit: cover; object-position: 50% 40%; z-index: -3; filter: brightness(.92) saturate(1.12) contrast(1.06); }
/* Velo cinematográfico: solo arriba y abajo para fundir con las secciones vecinas + viñeta suave en los bordes. */
.cl::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    linear-gradient(180deg, rgba(2,8,5,.62) 0%, rgba(2,8,5,.08) 20%, rgba(2,8,5,.04) 78%, rgba(2,8,5,.7) 100%),
    radial-gradient(ellipse 78% 68% at 50% 50%, transparent 46%, rgba(2,8,5,.5) 100%); }
/* Haz de luz dorado que barre la tela (foco de joyería). Ahora anima SOLO transform: no repinta ni usa mix-blend */
.cl-luz { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent, rgba(255,244,199,.15) 50%, transparent);
  transform: translateX(-120%); animation: lz-pasa 10s ease-in-out infinite; will-change: transform; }
@keyframes lz-pasa { 0% { transform: translateX(-120%); } 55%, 100% { transform: translateX(330%); } }
/* Resplandor cálido central detrás de las tarjetas */
.cl-halo { position: absolute; left: 50%; top: 58%; width: min(92vw, 1100px); height: 62%; transform: translate(-50%, -50%); z-index: -1; pointer-events: none;
  background: radial-gradient(ellipse, rgba(240,214,128,.20), rgba(224,183,63,.06) 45%, transparent 70%); filter: blur(24px); }
.cl-giant { position: absolute; z-index: -1; left: 50%; top: 34px; transform: translateX(-50%); white-space: nowrap; pointer-events: none; user-select: none;
  font-family: ${ff}, Georgia, serif; font-style: italic; font-size: clamp(80px, 17vw, 300px); line-height: 1; letter-spacing: -.02em;
  color: transparent; -webkit-text-stroke: 1px rgba(240,214,128,.30);
  background: linear-gradient(180deg, rgba(185,240,208,.22), transparent 80%); -webkit-background-clip: text; background-clip: text; }
.cl-head { text-align: center; margin-bottom: 48px; }
.cl-head h3 { margin: 16px 0 14px; font-size: clamp(38px, 5.4vw, 66px); line-height: 1.04; color: #fbf6e6; text-shadow: 0 4px 28px rgba(0,0,0,.55); }
.cl-head h3::after { content: ""; display: block; width: 96px; height: 1px; margin: 22px auto 0; background: linear-gradient(90deg, transparent, var(--o3), transparent); }
.cl-head p { margin: 0 auto; max-width: 460px; font-size: 15px; font-weight: 400; line-height: 1.75; color: #e1ece5; text-shadow: 0 2px 14px rgba(0,0,0,.7); }
.cl-head .hx-kick { text-shadow: 0 2px 12px rgba(0,0,0,.7); }
.cl-head .hx-kick::after { content: ""; width: 38px; height: 1px; background: linear-gradient(270deg, transparent, var(--o3)); }

.cl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 22px; margin: 0 auto; }
.cl-grid[data-n="1"] { max-width: 420px; } .cl-grid[data-n="2"] { max-width: 780px; }

/* Tarjeta: la JOYA manda. Foto brillante, sin degradado oscuro encima; marco dorado doble y panel abajo */
.cl-card { position: relative; isolation: isolate; overflow: hidden; display: block; aspect-ratio: 4 / 5; border-radius: 28px;
  border: 1px solid rgba(240,214,128,.6); background: #0d3a28;
  box-shadow: 0 22px 46px rgba(0,0,0,.42), 0 0 0 1px rgba(255,255,255,.05) inset;
  transition: transform .5s cubic-bezier(.2,.7,.2,1), box-shadow .5s, border-color .3s; }
.cl-card:hover { transform: translateY(-8px); border-color: var(--o3); box-shadow: 0 32px 60px rgba(0,0,0,.5), 0 0 48px rgba(240,214,128,.32); }
.cl-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; filter: brightness(1.1) contrast(1.06) saturate(1.12); transition: transform 1.2s cubic-bezier(.2,.7,.2,1), filter .6s; }
.cl-card:hover img { transform: scale(1.07); filter: brightness(1.16) contrast(1.08) saturate(1.16); }
.cl-card::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    radial-gradient(ellipse 70% 38% at 50% 0%, rgba(255,244,199,.20), transparent 70%),
    linear-gradient(0deg, rgba(2,8,5,.50) 0%, rgba(2,8,5,.10) 24%, rgba(2,8,5,0) 42%); }
/* Marco interior + reflejo de luz que cruza la tarjeta al pasar el cursor */
.cl-card::after { content: ""; position: absolute; inset: 10px; border-radius: 20px; pointer-events: none; z-index: 1;
  border: 1px solid rgba(240,214,128,.34); transition: border-color .4s;
  background: linear-gradient(115deg, transparent 36%, rgba(255,244,199,.30) 50%, transparent 64%); background-size: 260% 100%; background-position: 140% 0; }
.cl-card:hover::after { border-color: rgba(240,214,128,.8); background-position: -60% 0; transition: border-color .4s, background-position 1s ease; }
.cl-vacio { position: absolute; inset: 0; z-index: -2; display: grid; place-items: center; color: rgba(240,214,128,.5); background: radial-gradient(circle at 50% 40%, #15533a, #0a2c1f); }
.cl-num { position: absolute; top: 22px; left: 26px; z-index: 2; font: italic 500 24px/1 ${ff}, Georgia, serif; color: #fff4c7; letter-spacing: .06em; text-shadow: 0 2px 10px rgba(0,0,0,.7); }
/* Panel con el nombre (sin blur de fondo: más liviano) */
.cl-info { position: absolute; left: 14px; right: 14px; bottom: 14px; z-index: 2; display: flex; flex-direction: column; gap: 4px; padding: 14px 16px 13px; border-radius: 18px;
  background: linear-gradient(160deg, rgba(6,32,22,.8), rgba(2,10,6,.88)); border: 1px solid rgba(240,214,128,.3); box-shadow: 0 10px 26px rgba(0,0,0,.3); }
.cl-info small { font-size: 10px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: var(--o3); }
.cl-info b { font: 500 clamp(24px, 2.4vw, 30px)/1.08 ${ff}, Georgia, serif; color: #fff9e8; }
.cl-ver { display: inline-flex; align-items: center; gap: 8px; margin-top: 4px; font-size: 11.5px; font-weight: 500; letter-spacing: .18em; text-transform: uppercase; color: var(--o3);
  opacity: .85; transform: translateX(-4px); transition: .35s; }
.cl-card:hover .cl-ver { opacity: 1; transform: none; }
.cl-card:focus-visible { outline: 2px solid var(--o2); outline-offset: 3px; }

.cl-hint { display: none; }
.cl-cta { display: flex; justify-content: center; margin-top: 44px; }
.hx-pill-s { display: inline-flex; align-items: center; min-height: 52px; padding: 0 36px; border-radius: 999px; background: linear-gradient(135deg, #f7d9b0, #f0b98a); color: #2a1a08 !important; font-size: 14px; font-weight: 600; letter-spacing: .08em;
  box-shadow: 0 10px 26px rgba(0,0,0,.35); transition: transform .25s, filter .25s; }
.hx-pill-s:hover { transform: translateY(-3px); filter: brightness(1.06); }

@media (max-width: 860px) {
  .cl { padding: 64px 0 56px; }
  .cl-head { margin-bottom: 30px; }
  .cl-grid, .cl-grid[data-n="1"], .cl-grid[data-n="2"] { display: flex; max-width: none; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory;
    margin: 0 -16px; padding: 6px 16px 22px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .cl-grid::-webkit-scrollbar { display: none; }
  .cl-card { flex: 0 0 76%; max-width: 340px; scroll-snap-align: center; border-radius: 24px; box-shadow: 0 14px 30px rgba(0,0,0,.42); transition: none; }
  .cl-card:hover { transform: none; } .cl-card:hover img { transform: none; filter: brightness(1.1) contrast(1.06) saturate(1.12); }
  .cl-card:hover::after { background-position: 140% 0; }
  .cl-ver { opacity: 1; transform: none; }
  .cl-info { background: linear-gradient(160deg, rgba(6,32,22,.85), rgba(2,10,6,.92)); }
  .cl-luz { animation: none; display: none; }
  .cl-hint { display: block; text-align: center; margin: 0; font-size: 11px; letter-spacing: .24em; text-transform: uppercase; color: #cfe0d5; text-shadow: 0 2px 10px rgba(0,0,0,.7); }
  .cl-cta { margin-top: 24px; }
}

/* ───────── 11e. FONDO DE FOTO TEÑIDA (Taller + Vitrina) y EFECTOS de las tarjetas del Taller ───────── */
.ft { position: absolute; inset: 0; z-index: -2; overflow: hidden; pointer-events: none; }
.ft > * { position: absolute; inset: 0; }
/* OJO: la regla vieja ".mw-atelier > div" (posición relativa, z-index 1) también alcanzaría a este fondo; esta la anula */
.mw-atelier > .ft { position: absolute; z-index: -2; }
.ft-img { object-fit: cover; object-position: 50% 40%; transform: scale(1.08); }

.ft-tinte { mix-blend-mode: soft-light; }

/* Resplandor dorado cálido detrás del contenido */
.ft-halo { background: radial-gradient(ellipse 60% 50% at 50% 50%, rgba(240,214,128,.14), rgba(224,183,63,.04) 50%, transparent 72%); filter: blur(20px); }

/* Haz de luz que barre la tela: solo transform (liviano), sin mix-blend ni background-position animado */
.ft .ft-luz { inset: 0 auto 0 0; width: 40%; mix-blend-mode: normal;
  background: linear-gradient(105deg, transparent, rgba(255,244,199,.15) 50%, transparent);
  transform: translateX(-120%); animation: lz-pasa 11s ease-in-out infinite; will-change: transform; }

/* Cadena dorada arriba, como en Hero y Colecciones */
.mw-atelier::before, .mw-ban::before { height: 8px; background: repeating-linear-gradient(90deg, #b08d3c 0 10px, #f0d680 10px 16px, #b08d3c 16px 24px); }

/* Sin fondos de texto detrás del título del Taller */
.mw-atelier .mw-tit small, .mw-atelier .mw-tit h3, .mw-atelier .mw-tit p,
#taller .mw-tit small, #taller .mw-tit h3, #personalizado .mw-tit small, #personalizado .mw-tit h3 { background-color: transparent !important; }
.mw-atelier .mw-tit h3 { text-shadow: 0 4px 28px rgba(0,0,0,.65); }

/* ── Tarjetas del Taller (Diseño · Fabricación · Reparación · Entrega): brillo fijo + efecto al pasar el cursor (sin animaciones infinitas) ── */
.mw-paso {
  background:
    linear-gradient(115deg, transparent 36%, rgba(255,244,199,.10) 50%, transparent 64%),
    linear-gradient(170deg, rgba(255,255,255,.10), rgba(10,2,6,.68));
  border-color: rgba(240,214,128,.42);
  box-shadow: 0 16px 36px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.14), inset 0 0 0 1px rgba(240,214,128,.06);
}
.mw-paso:hover {
  transform: translateY(-8px) scale(1.015); border-color: var(--o3);
  box-shadow: 0 26px 50px rgba(0,0,0,.5), 0 0 0 1px rgba(240,214,128,.4), 0 0 46px rgba(224,183,63,.28), inset 0 1px 0 rgba(255,255,255,.2);
}
.mw-paso:hover::before { color: rgba(240,214,128,.62); text-shadow: 0 0 18px rgba(240,214,128,.5); }
.mw-paso::before { transition: color .35s, text-shadow .35s; }
.mw-paso b { position: relative; padding-bottom: 8px; }
.mw-paso b::after { content: ""; position: absolute; left: 50%; bottom: 0; width: 28px; height: 1px; transform: translateX(-50%); background: linear-gradient(90deg, transparent, var(--o3), transparent); transition: width .4s; }
.mw-paso:hover b::after { width: 64px; }

/* MÓVIL: más liviano (sin haz de luz, sin efectos al tocar) y con otro encuadre */
@media (max-width: 860px) {
  .ft-img { transform: none; object-position: 58% 50%; }
  .ft .ft-luz { display: none; }
  .ft-halo { filter: none; }
  .mw-paso { background: linear-gradient(170deg, rgba(255,255,255,.10), rgba(10,2,6,.7)); }
  .mw-paso:hover { transform: none; }
}

/* Tela de Taller y Vitrina (la foto ya es verde; el tinte se desactiva) */
.ft-vino .ft-img, .ft-zafiro .ft-img { filter: brightness(.88) saturate(1.1) contrast(1.06); }
.ft-vino .ft-tinte, .ft-zafiro .ft-tinte { display: none; }
.ft-vino .ft-vig, .ft-zafiro .ft-vig { background: linear-gradient(180deg, rgba(2,8,5,.65), rgba(2,8,5,.15) 22%, rgba(2,8,5,.15) 78%, rgba(2,8,5,.7)); }
.mw-atelier, .mw-ban { background: #04130c; }
.mw-atelier .mw-tit p, .mw-paso small, .mw-ban p { color: #dbe7e0; }

/* ───────── 11f. VITRINA: terciopelo profundo y nítido ─────────
   Sin sobre-brillo (el brillo 1.32 resaltaba los bloques de compresión de la foto) y sin escalar la imagen. */
.mw-ban .ft { transform: none; contain: paint; }
.mw-ban .ft-img { transform: none; filter: brightness(.82) saturate(1.05); }
.mw-ban .ft-vig { background:
  linear-gradient(180deg, rgba(2,10,6,.7) 0%, rgba(2,10,6,.2) 26%, rgba(2,10,6,.2) 74%, rgba(2,10,6,.75) 100%),
  radial-gradient(ellipse 80% 75% at 50% 50%, transparent 45%, rgba(2,10,6,.55) 100%); }
.mw-ban .ft-halo, .mw-ban .ft-luz { display: none; }
.mw-ban p { color: #e6f0ea; }

/* ───────── 12. MOVIMIENTO REDUCIDO ───────── */
@media (prefers-reduced-motion: reduce) {
  .gt-b, .gt-chev, .gt-in, .pl-b, .pl-chev, .pl-in { transition: none; }
  .mw-hero-txt > *, .mw-hero-logo img, .mw-spk i, .mw-btn.solid::after, .mw-marq-t,
  .mw-vit-halo, .mw-moneda-w, .mw-moneda, .hr-web::before, .hx-foto img, .cl-luz, .ft .ft-luz { animation: none !important; }
  .mw-pol:popover-open { animation: none; }
  .cl-card, .cl-card img, .cl-ver { transition: none; }
  .cl-grid { scroll-behavior: auto; }
}

/* ───────── 13. RENDIMIENTO (INP) ───────── */
.cl, .mw-ban, .mw-pie { content-visibility: auto; contain-intrinsic-size: auto 800px; }
.mw-atelier { content-visibility: auto; contain-intrinsic-size: auto 1500px; }
.mw .tp, .ft { contain: strict; transform: translateZ(0); }
@media (max-width: 860px) {
  .mw-head { background: rgba(3,12,8,.98); }
  .mw-oro-in { background: linear-gradient(135deg, #082a1b, #030c08); }
  .mw-spk { display: none; }
  .mw-marq-t { animation: none; }
  .mw-btn.solid::after, .mw-hero-logo img, .mw-vit-halo, .hr-web::before { animation: none; }
  .mw-vit-halo { display: none; }
  .mw-moneda-w { animation: none; }
  .cl-halo, .cl-giant { display: none; }
  .hx-lux, .hx-corona { filter: none; }
  .mw-b, .mw-paso, .mw-rep-s, .mw-btn { transition: none; }
  .mw-b:hover, .mw-paso:hover, .mw-rep-s:hover { transform: none; }
}

/* ───────── 14. HERO: misma vista en web y celular ───────── */
@media (max-width: 860px) {
  .hx .hx-video { left: 50%; top: 50%; width: min(115vw, 520px); height: auto; aspect-ratio: 478 / 850; transform: translate(-50%, -50%); object-position: center;
    -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%); mask-image: linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%); }
  .hx .hx-fondo { object-position: 50% 42%; }
  .hx .hx-vel { background:
    linear-gradient(180deg, rgba(2,8,5,.40) 0%, rgba(2,8,5,.05) 38%, rgba(2,8,5,.15) 68%, rgba(2,8,5,.75) 100%),
    radial-gradient(ellipse 60% 55% at 50% 45%, rgba(20,100,64,.20), transparent 75%); }
  .hx::before { background: linear-gradient(180deg, rgba(2,8,5,.35) 0%, transparent 18%, transparent 72%, rgba(2,8,5,.5) 100%); }
  .hx .hx-luz { display: block; }
  .hx .hx-giant { top: 46%; }
  .hx .hx-lux { top: calc(46% + 0.86 * clamp(60px, 17.5vw, 150px) + 10px); }
}

/* ───────── 15. MÓVIL FLUIDO (va al final para ganar a las reglas anteriores) ───────── */
@media (max-width: 860px) {
  /* Texto del hero ARRIBA, libre de la joya */
  .hx .hx-giant { top: 82px; transform: translateX(-50%); }
  .hx .hx-giant span { background: linear-gradient(180deg, rgba(205,248,222,.62) 0%, rgba(120,200,155,.34) 100%); -webkit-background-clip: text; background-clip: text;
    -webkit-text-stroke: 1px rgba(240,214,128,.6); }
  .hx .hx-lux { top: calc(82px + 1.72 * clamp(60px, 17.5vw, 150px) + 14px); }

  /* Video: sin máscara y en su propia capa, para que se redibuje solo (sin necesidad de hacer scroll) */
  .hx .hx-video { -webkit-mask-image: none; mask-image: none; transform: translate3d(-50%, -50%, 0); }
  /* Con video propio de celular: sin mezcla en vivo, ocupa todo el hero */
  .hx .hx-video.hx-horneado { mix-blend-mode: normal; left: 0; top: 0; width: 100%; height: 100%; aspect-ratio: auto; transform: none; object-fit: cover; }

  /* Efectos que cuestan al pintar */
  .hx .hx-luz { display: none; }
  .hx-fondo { -webkit-mask-image: none; mask-image: none; }
  .cl-fondo, .ft-vino .ft-img, .ft-zafiro .ft-img, .mw-ban .ft-img { filter: none; }
  .cl-card img, .cl-card:hover img { filter: none; transition: none; }
  .mw-moneda-cara img { filter: none; }
  .ft-halo { display: none; }
  /* La moneda solo gira cuando la vitrina está abierta */
  .gt-chk:not(:checked) ~ .gt-b .mw-moneda { animation-play-state: paused; }

  /* Los bloques plegables abren al instante (animar su altura recalcula la página en cada cuadro) */
  .gt-b, .gt-in, .gt-chev, .pl-b, .pl-in, .pl-chev { transition: none; }
  .gt-in, .pl-in { transition-delay: 0s; }
  .gt-chk:not(:checked) ~ .gt-b .mw-moneda { animation: none; }
}

/* ───────── 16. TALLER: pasos plegables ───────── */
.mw-como { margin-top: 24px; text-align: center; }
.mw-como summary { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 46px; padding: 0 22px; border-radius: 999px; cursor: pointer; list-style: none;
  font-size: 12px; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; color: var(--o3); border: 1px solid rgba(224,183,63,.5); background: rgba(3,12,8,.55); }
.mw-como summary::-webkit-details-marker { display: none; }
.mw-como summary:focus-visible { outline: 2px solid var(--o2); outline-offset: 3px; }
.mw-como[open] summary svg { transform: rotate(180deg); }
.mw-como .mw-pasos { margin: 18px 0 0; }

/* ───────── 17. MENOS TRABAJO EN CADA TOQUE (celular) ───────── */
@media (max-width: 860px) {
  .mw { text-rendering: auto; }
  /* Lo que está plegado no se calcula ni se pinta hasta abrirlo */
  .gt-chk:not(:checked) ~ .gt-b .gt-in { content-visibility: hidden; }
  .mw-ben, .mw-marq { content-visibility: auto; }
  .mw-ben { contain-intrinsic-size: auto 300px; }
  .mw-marq { contain-intrinsic-size: auto 40px; }
}

/* ───────── 18. HERO: busto dorado (hero-joya.mp4, fondo negro + mezcla screen) ───────── */
/* Base (se afina en la sección 19) */
.hx .hx-video {
  top: auto; bottom: 0; left: 50%;
  width: auto; height: 88%; aspect-ratio: 484 / 848;
  transform: translateX(-50%);
  object-fit: contain; object-position: 50% 100%;
  -webkit-mask-image: none; mask-image: none;
}
/* ───────── 19. HERO AJUSTADO: título más alto, pieza por ENCIMA del nombre y video más arriba ───────── */
.hx { --fs: clamp(76px, 11.5vw, 210px); --hx-pad: clamp(24px, 6vw, 96px); }

/* Bloque del título: ancho = el de "Sprockel's", así "Luxury" queda centrado debajo de esa palabra */
.hx .hx-tit { position: absolute; z-index: 3; left: var(--hx-pad); top: 44%; transform: translateY(-50%); width: max-content; max-width: 100%;
  display: flex; flex-direction: column; align-items: stretch; pointer-events: none; user-select: none; }
.hx .hx-tit-l { display: flex; flex-direction: column; align-items: flex-start; font-family: ${ff}, Georgia, serif; font-weight: 500; font-size: var(--fs); line-height: .9; letter-spacing: -.02em;
  filter: drop-shadow(0 6px 22px rgba(0,0,0,.5)); }
.hx .hx-tit-l span { display: block; white-space: nowrap; padding-right: .04em;
  background: linear-gradient(180deg, rgba(226,252,236,.96) 0%, rgba(150,216,178,.74) 100%); -webkit-background-clip: text; background-clip: text;
  color: transparent; -webkit-text-fill-color: transparent; -webkit-text-stroke: 1.2px rgba(240,214,128,.85); }
.hx .hx-tit-l span:first-child { font-style: italic; font-weight: 400; }
/* "Luxury": dorado sólido, centrado, con más aire para que la cola de la "p" no lo toque */
.hx .hx-tit-lux { display: flex; align-items: center; justify-content: center; gap: clamp(12px, 1.6vw, 26px); margin-top: calc(var(--fs) * .17);
  font-family: ${sf}, system-ui, sans-serif; font-weight: 600; font-size: clamp(17px, 2.5vw, 46px); line-height: 1; letter-spacing: .6em; padding-left: .6em; text-transform: uppercase;
  color: #f6dd8e; text-shadow: 0 2px 16px rgba(0,0,0,.85), 0 0 24px rgba(240,214,128,.25); }
.hx .hx-tit-lux { filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)) drop-shadow(0 0 12px rgba(255,226,140,.45)); }
.hx .hx-tit-lux span { text-shadow: none;
  background: linear-gradient(100deg, #ffe9a6 0%, #ffe9a6 40%, #ffffff 50%, #ffe9a6 60%, #ffe9a6 100%); background-size: 250% 100%; background-position: 100% 0;
  -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent; animation: hx-brillo 6s ease-in-out infinite; }
@keyframes hx-brillo { 0%, 50% { background-position: 100% 0; } 100% { background-position: 0% 0; } }
@media (prefers-reduced-motion: reduce) { .hx .hx-tit-lux span { animation: none; } }
.hx .hx-tit-lux::before, .hx .hx-tit-lux::after { content: ""; flex: 0 0 auto; width: clamp(24px, 4vw, 80px); height: 1px; background: linear-gradient(90deg, transparent, #f0d680); }
.hx .hx-tit-lux::after { background: linear-gradient(270deg, transparent, #f0d680); }

/* ── WEB / TABLET (861px en adelante) ── */
@media (min-width: 861px) {
  .hx { min-height: max(620px, min(92vh, 860px)); }
  /* Video a la derecha, más arriba (se ve la base completa) y ENCIMA del título (z-index 4 > 3) */
  .hx .hx-video { z-index: 4; top: auto; bottom: clamp(28px, 6vh, 64px); left: auto; right: clamp(16px, 6vw, 120px);
    width: auto; height: 86%; aspect-ratio: 484 / 848; transform: none;
    object-fit: contain; object-position: 50% 100%; -webkit-mask-image: none; mask-image: none; }
  .hx .hx-pill { left: var(--hx-pad); bottom: 44px; }
  .hx .hx-oro { left: calc(var(--hx-pad) + 236px); right: auto; bottom: 36px; }
}
@media (min-width: 861px) and (max-width: 1060px) {
  .hx .hx-video { height: 78%; right: 3vw; }
}

/* ── CELULAR (hasta 860px): todo centrado; título arriba y video debajo ── */
@media (max-width: 860px) {
  .hx { --fs: clamp(52px, 16.5vw, 112px); min-height: max(860px, 94svh); }
  .hx .hx-tit { left: 50%; top: 62px; transform: translateX(-50%); }
  .hx .hx-tit-l { align-items: center; filter: none; }
  .hx .hx-tit-l span { -webkit-text-stroke: 1px rgba(240,214,128,.85); }
  .hx .hx-tit-lux { margin-top: calc(var(--fs) * .24); font-size: clamp(22px, 7vw, 34px); font-weight: 700; letter-spacing: .4em; padding-left: .4em; gap: 12px;
    color: #ffe9a3; text-shadow: 0 2px 6px rgba(0,0,0,.95), 0 0 18px rgba(0,0,0,.8), 0 0 26px rgba(240,214,128,.35); }
  .hx .hx-tit-lux::before, .hx .hx-tit-lux::after { width: clamp(20px, 7vw, 44px); height: 1.5px; }
  /* Video debajo del título, completo en la primera pantalla y por encima del texto */
  .hx .hx-video { z-index: 4; top: calc(62px + 1.8 * var(--fs) + 22px); bottom: auto; left: 50%; right: auto;
    width: min(70vw, 300px, calc((100svh - 340px) * .571)); height: auto; aspect-ratio: 484 / 848; transform: translate3d(-50%, 0, 0); object-fit: contain;
    -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 80%, transparent 100%); mask-image: linear-gradient(180deg, #000 0%, #000 80%, transparent 100%); }
}

/* ───────── 20. LETRAS GIGANTES: dorado champán suave (ligero) ───────── */
.hx .hx-tit-l { filter: drop-shadow(0 4px 16px rgba(0,0,0,.4)) drop-shadow(0 0 18px rgba(240,214,128,.14)); }
.hx .hx-tit-l span {
  background: linear-gradient(180deg,
    rgba(255,246,214,.95) 0%,
    rgba(240,214,128,.88) 42%,
    rgba(205,165,70,.80) 70%,
    rgba(244,224,160,.90) 100%);
  -webkit-background-clip: text; background-clip: text;
  color: transparent; -webkit-text-fill-color: transparent;
  -webkit-text-stroke: .8px rgba(255,236,170,.55);
}
@media (max-width: 860px) {
  .hx .hx-tit-l { filter: none; }
  .hx .hx-tit-l span { -webkit-text-stroke: .7px rgba(255,236,170,.6); }
}

/* ───────── 21. TÍTULO: 2ª línea adelantada, "Luxury" centrado, brillo que recorre las letras y movimiento suave ───────── */
.hx { --hx-sangria: calc(var(--fs) * .5); --mv: 12px; }

/* "Sprockel's" va más adelante que "Karen", y "Luxury" queda centrado justo debajo de "Sprockel's" */
.hx .hx-tit-lux { margin-left: var(--hx-sangria); }

/* Dorado + franja de luz que cruza las letras (la franja es la primera capa del fondo) */
.hx .hx-tit-l span {
  background:
    linear-gradient(105deg, transparent 38%, rgba(255,252,236,.95) 50%, transparent 62%) 120% 0 / 260% 100% no-repeat,
    linear-gradient(180deg, rgba(255,246,214,.95) 0%, rgba(240,214,128,.88) 42%, rgba(205,165,70,.80) 70%, rgba(244,224,160,.90) 100%);
  -webkit-background-clip: text; background-clip: text;
  will-change: transform;
  animation: hx-barrido-txt 7s ease-in-out infinite, hx-mueve-a 9s ease-in-out infinite;
}
/* La 2ª línea recibe el brillo un instante después y se mueve en sentido contrario */
.hx .hx-tit-l span:nth-child(2) {
  margin-left: var(--hx-sangria);
  animation: hx-barrido-txt 7s ease-in-out .45s infinite, hx-mueve-b 10s ease-in-out infinite;
}

/* Brillo: cruza en ~1,5 s y descansa el resto del ciclo (así casi no cuesta al navegador) */
@keyframes hx-barrido-txt {
  0%   { background-position: 120% 0, 0 0; }
  24%  { background-position: -20% 0, 0 0; }
  100% { background-position: -20% 0, 0 0; }
}
/* Movimiento: solo transform, muy suave */
@keyframes hx-mueve-a { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(var(--mv), calc(var(--mv) * -.65), 0); } }
@keyframes hx-mueve-b { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(calc(var(--mv) * -1), calc(var(--mv) * .6), 0); } }

/* Celular: todo centrado, sin sangría, y movimiento más pequeño */
@media (max-width: 860px) {
  .hx { --hx-sangria: 0px; --mv: 5px; }
}
@media (prefers-reduced-motion: reduce) {
  .hx .hx-tit-l span, .hx .hx-tit-l span:nth-child(2) { animation: none; }
}

/* ───────── 22. MÓVIL: botón pegado debajo de la joya y hero más corto ───────── */
@media (max-width: 860px) {
  .hx {
    /* ancho del video (igual que antes, con un mínimo para pantallas bajas) */
    --vw: max(150px, min(70vw, 300px, calc((100svh - 340px) * .571)));
    /* dónde empieza el video y cuánto mide de alto */
    --vtop: calc(62px + 1.8 * var(--fs) + 22px);
    --vh: calc(var(--vw) * 1.752);
    /* el hero termina justo después del botón y la franja del precio del oro */
    min-height: calc(var(--vtop) + var(--vh) + 160px);
  }
  .hx .hx-video { width: var(--vw); top: var(--vtop); }
  /* botón justo debajo de la joya (ya no pegado al fondo) */
  .hx .hx-pill { top: calc(var(--vtop) + var(--vh) + 12px); bottom: auto; }
  .hx .hx-oro { bottom: 16px; }
}

/* ───────── 23. MÓVIL: dorado SÓLIDO en el título (evita que se vea negro) ─────────
   En celular el degradado con background-clip:text + animación + filter falla y pinta negro.
   Aquí se usa color dorado normal, sin clip, sin animación y sin filter. */
@media (max-width: 860px) {
  .hx .hx-tit-l { filter: none; }
  .hx .hx-tit-l span,
  .hx .hx-tit-l span:nth-child(2) {
    background: none;
    -webkit-background-clip: border-box; background-clip: border-box;
    color: #f0d680;
    -webkit-text-fill-color: #f0d680;
    -webkit-text-stroke: .7px rgba(255,236,170,.6);
    text-shadow: 0 2px 10px rgba(0,0,0,.55);
    animation: none;
    will-change: auto;
  }
  .hx .hx-tit-lux { filter: none; color: #ffe9a3; }
  .hx .hx-tit-lux span {
    background: none;
    -webkit-background-clip: border-box; background-clip: border-box;
    color: #ffe9a3;
    -webkit-text-fill-color: #ffe9a3;
    animation: none;
    text-shadow: 0 2px 6px rgba(0,0,0,.95), 0 0 18px rgba(0,0,0,.8);
  }
  /* Títulos dorados de otras secciones ("colecciones", "a tu medida", "tu historia") */
  .mw-oroTxt {
    background: none;
    -webkit-background-clip: border-box; background-clip: border-box;
    color: #f0d680;
    -webkit-text-fill-color: #f0d680;
  }
}


`;

/* ═══════════════════════════════════════════════
   PÁGINA
   ═══════════════════════════════════════════════ */
function ColeccionesBento({ cats }: { cats: { n: string; c: number; foto: string }[] }) {
  return (
    <section className="cl" id="categorias">
      {/* Fondo: FOTO de terciopelo + haz de luz + resplandor + destellos de diamante */}
      <Image className="cl-fondo" src={FOTO_TERCIOPELO} alt="" fill sizes="100vw" quality={75} aria-hidden />
      <div className="cl-luz" aria-hidden />
      <div className="cl-halo" aria-hidden />
      <div className="cl-giant" aria-hidden>Colecciones</div>
      <Destellos seed={1} />
      <div className="mw-wrap">
        <header className="cl-head">
          <span className="hx-kick">Explora por categoría</span>
          <h3>Nuestras <span className="mw-oroTxt">colecciones</span></h3>
          <p>Piezas en oro certificado, elegidas para acompañar cada momento.</p>
        </header>

        <div className="cl-grid" data-n={cats.length}>
          {cats.map((c, i) => (
            <a key={c.n} className="cl-card" href={`#cat-${slugCat(c.n)}`} aria-label={`${c.n}, ${c.c} piezas`}>
              <span className="cl-num">{String(i + 1).padStart(2, '0')}</span>
              {c.foto ? (
                esFotoLocal(c.foto) ? (
                  <Image src={c.foto} alt="" fill sizes="(max-width: 860px) 78vw, 380px" quality={70} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.foto} alt="" loading="lazy" decoding="async" />
                )
              ) : (
                <span className="cl-vacio"><Ic n="gem" s={56} /></span>
              )}
              <span className="cl-info">
                <small>{c.c} {c.c === 1 ? 'pieza' : 'piezas'}</small>
                <b>{c.n}</b>
                <span className="cl-ver">Ver piezas <Ic n="arrow" s={15} /></span>
              </span>
            </a>
          ))}
        </div>

        <p className="cl-hint" aria-hidden>Desliza para ver más →</p>
        <div className="cl-cta"><a className="hx-pill-s" href="#catalogo">Ver todo el catálogo</a></div>
      </div>
    </section>
  );
}

const FRANJA = ['Oro certificado', 'Garantía de por vida', 'Diseño a medida', 'Reparación y restauración', 'Grabados personalizados', 'Envíos asegurados'];
const PASOS: { i: keyof typeof P; t: string; d: string }[] = [
  { i: 'pencil', t: 'Diseño', d: 'Cuéntanos tu idea o envía una foto de referencia.' },
  { i: 'gem', t: 'Fabricación', d: 'Elaboramos tu joya en oro certificado, pieza por pieza.' },
  { i: 'tool', t: 'Reparación', d: 'Soldaduras, ajustes de talla, engastes y restauración.' },
  { i: 'truck', t: 'Entrega', d: 'Recíbela en tu puerta, con seguro y garantía.' },
];

export default async function TiendaPublica({ params }: Params) {
  const { slug } = await params;
  const [f, crudas, PROMOS, HANS] = await Promise.all([
    configTienda(slug),
    prendasTienda(),
    promosActivas(),
    hansTienda(),
  ]);
  if (!f) notFound();
  const PRENDAS = normalizarPrendas(crudas, f as unknown as Record<string, unknown>);

  const nombre = MARCA;
  const lema = f.encabezado || 'Joyas en oro certificado, creadas para celebrar tus momentos más preciosos.';
  const ig = instagramUser(f.instagram);
  const dom = cop(f.domicilio);
  const ZONAS = parseZonas(f.cobertura);
  const DOMICILIO = valorDomicilio(f.domicilio);
  const wa = WA_JKS ? waLink(WA_JKS) : waLink(f.telefono);
  const wa2 = waLink(WA_JKS_2);
  const waHans = waLink(WA_HANS);
  const logo = <Image src={LOGO_JKS} alt={nombre} width={128} height={128} sizes="64px" className="mw-logo" />;

  /* Categorías reales con la foto de su primera pieza */
  const cm = new Map<string, { n: string; c: number; foto: string }>();
  for (const p of PRENDAS) {
    const k = p.categoria.trim() || 'Otras piezas';
    const e = cm.get(k) ?? { n: k, c: 0, foto: '' };
    e.c++;
    if (!e.foto) {
      const ff = p.variantes.find((v) => v.fotos.length)?.fotos[0];
      if (ff) { try { e.foto = rutaFoto(ff) || ff; } catch { e.foto = ff; } }
    }
    cm.set(k, e);
  }
  const cats = Array.from(cm.values());

  return (
    <div className="mw">
      <style>{css(serif.style.fontFamily, sans.style.fontFamily)}</style>

      {/* ───── Cabecera: solo el carrito (sin nombre, ya está la palabra gigante en el hero). El logo y el menú son flotantes, ver MenuLogo ───── */}
      <header className="mw-head">
        <div className="mw-wrap">
          <div className="mw-iconos"><CarritoHeader /></div>
        </div>
      </header>

      {/* ───── Logo dentro de la cabecera + menú en arco (se abre solo cada cierto tiempo) ───── */}
      <MenuLogo logo={LOGO_JKS} nombre={nombre} promos={PROMOS.length > 0} colecciones={cats.length > 0} />

      {/* ───── Hero: foto de terciopelo + título grande a la izquierda (web) + video a la derecha + precio del oro ───── */}
      <section className="hx" id="inicio">
        <Image className="hx-fondo" src={FOTO_TERCIOPELO} alt="" fill priority sizes="(max-width: 860px) 60vw, 100vw" quality={70} aria-hidden />
        <div className="hx-vel" aria-hidden />
        <Destellos seed={0} />
        {LEYENDA_CORONA && (
          <div className="hx-corona" aria-hidden>
            <Crown size={22} strokeWidth={1.3} />
            <span>{LEYENDA_CORONA}</span>
          </div>
        )}
        {/* Título + "Luxury" en un solo bloque: "Luxury" queda centrado justo debajo de "Sprockel's" */}
        <div className="hx-tit" aria-hidden>
          <div className="hx-tit-l">{PALABRA_HERO.map((l) => <span key={l}>{l}</span>)}</div>
          {PALABRA_LUX && <div className="hx-tit-lux"><span>{PALABRA_LUX}</span></div>}
        </div>
        <div className="hx-luz" aria-hidden />

        {HERO_VIDEO ? (
          /* Velocidad normal y en bucle continuo */
          <HeroVideo
            className={HERO_VIDEO_MOVIL ? 'hx-video hx-horneado' : 'hx-video'}
            src={HERO_VIDEO}
            srcsMovil={HERO_VIDEO_MOVIL ? [HERO_VIDEO_MOVIL] : undefined}
          />
        ) : (
          <div className={`hx-foto${HERO_SIN_FONDO ? '' : ' hx-mask'}`}>
            <Image src={HERO_FOTO} alt={`Joya de ${nombre}`} fill priority sizes="(max-width: 860px) 92vw, 560px" quality={80} />
          </div>
        )}

        <div className="hx-card hx-oro" id="oro">
          <small>Precio del oro hoy</small>
          <div>
            <p><em>Oro 24K</em><b>{cop(f.p24) ?? '—'}</b><span>/ g</span></p>
            <p><em>Oro 18K</em><b>{cop(f.p18) ?? '—'}</b><span>/ g</span></p>
          </div>
        </div>

        <a className="hx-pill" href="#catalogo">Ver catálogo</a>
      </section>

      {/* ───── Beneficios + franja de lujo ───── */}
      <section className="mw-ben">
        <div className="mw-wrap">
          <div className="mw-b"><span><Ic n="gem" s={22} /></span><div><b>Oro certificado</b><small>Piezas auténticas</small></div></div>
          <div className="mw-b"><span><Ic n="shield" s={22} /></span><div><b>Garantía de por vida</b><small>Respaldo en cada joya</small></div></div>
          <div className="mw-b"><span><Ic n="truck" s={22} /></span><div><b>Domicilio {dom ? `desde ${dom}` : 'a tu puerta'}</b><small>{f.cobertura || f.horario || 'Consulta tu zona'}</small></div></div>
          <div className="mw-b"><span><Ic n="headset" s={22} /></span><div><b>Atención directa</b><small>Te respondemos por WhatsApp</small></div></div>
        </div>
      </section>
      <div className="mw-marq" aria-hidden>
        <div className="mw-marq-t">
          {[0, 1].map((k) => (
            <span key={k}>
              {FRANJA.map((t) => (<span key={t} style={{ paddingRight: 0 }}>{t}<Ic n="spark" s={11} /></span>))}
            </span>
          ))}
        </div>
      </div>

      {/* ───── Colección privada (promociones activas): trae su propia sección y la foto de terciopelo de fondo ───── */}
      {PROMOS.length > 0 && <PromocionesPublicas promos={PROMOS} logo={LOGO_JKS} />}

      {/* ───── Colecciones (bento con FOTO de terciopelo, tarjetas claras) ───── */}
      {cats.length > 0 && <ColeccionesBento cats={cats} />}

      {/* ───── Catálogo ───── */}
      <section className="mw-cat" id="catalogo">
        <Destellos n={6} seed={2} />
        <div className="mw-wrap">
          {PRENDAS.length
            ? <CatalogoPublico prendas={PRENDAS} wa={wa} slug={slug} logo={LOGO_JKS} tienda={nombre} zonas={ZONAS} domicilio={DOMICILIO} />
            : <p className="mw-aviso">Muy pronto: nuestro catálogo en línea.</p>}
        </div>
      </section>

      {/* ───── Hans ───── */}
      <HansSeccion items={HANS} wa={waHans} zonas={ZONAS} domicilio={DOMICILIO} />

      {/* ───── Compra de oro: lingote interactivo + calculadora + botón de WhatsApp de Hans ───── */}
      <CompraOro wa={waHans} imagen={IMAGEN_COMPRA_ORO} fondo={FOTO_TERCIOPELO} adorno={<Destellos n={6} seed={6} />} />

      {/* ───── Guía de tallas ───── */}
      <Colapsa id="tallas" sub="Guía de tallas" titulo="Encuentra tu medida ideal" icono={<Ruler size={18} />}>
        <GuiaTallas wa={wa} nombre={nombre} />
      </Colapsa>

      {/* ───── TALLER (terciopelo VINO con la foto terciopelo2.webp): fabricación + reparación ───── */}
      <section className="mw-atelier" id="atelier">
        <FondoTela tono="vino" />
        <Destellos seed={3} />
        <div className="mw-wrap">
          <div className="mw-tit c">
            <small>Taller de joyería</small>
            <h3>Fabricación y reparación <span className="mw-oroTxt">a tu medida</span></h3>
            <i />
            <p>Creamos tu joya desde cero o devolvemos la vida a esa pieza que tanto quieres. Todo en un mismo taller, con acabado de alta joyería.</p>
          </div>
          {/* Los pasos van plegados: la sección se ve limpia. <details> es del navegador, sin JavaScript */}
          <details className="mw-como">
            <summary>
              <span>¿Cómo trabajamos?</span>
              <ChevronDown size={18} aria-hidden />
            </summary>
            <ol className="mw-pasos">
              {PASOS.map((p) => (
                <li className="mw-paso" key={p.t}>
                  <span><Ic n={p.i} s={24} /></span>
                  <b>{p.t}</b>
                  <small>{p.d}</small>
                </li>
              ))}
            </ol>
          </details>
          <div className="mw-cta" style={{ justifyContent: 'center', marginTop: 26 }}>
            <button type="button" className="mw-btn solid" data-cotizar="personalizado">Cotizar joya a medida</button>
            <button type="button" className="mw-btn" data-cotizar="reparacion">Cotizar reparación</button>
          </div>
        </div>

        <div className="mw-atelier-sep"><span>Fabricación personalizada</span></div>
        <PersonalizacionTrabajos wa={wa} slug={slug} nombre={nombre} />
      </section>

      <TallerSeccion wa={wa} marca={nombre} direccion={f.direccion} horario={f.horario} />

      <TallerReparacionBloque wa={wa} />
      <CompromisoSeccion direccion={f.direccion} />


      {/* ───── Banner vitrina (terciopelo esmeralda brillante) con la MONEDA de doble cara: logo JKS / logo Hans.
            En móvil es COLAPSABLE (cerrada por defecto); en escritorio se ve igual que antes. ───── */}
      <Colapsa id="vitrina" sub="Cada joya, una historia" titulo="Joyas que cuentan tu historia" icono={<Gem size={18} />}>
        <section className="mw-ban" aria-label="Joyas que cuentan tu historia">
          <FondoTela tono="zafiro" />
          <Destellos seed={4} />
          <div className="mw-ban-in">
            <div className="mw-ban-txt">
              <span className="mw-tag">Cada joya, una historia</span>
              <h3>Joyas que cuentan <span className="mw-oroTxt">tu historia</span></h3>
              <p>Oro certificado, elaborado con dedicación. Escríbenos y te asesoramos sin compromiso.</p>
              <div className="mw-ban-cta">
                {wa !== '#' && <a className="mw-btn solid" href={wa} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>}
                <a className="mw-btn mw-btn-ig" href={INSTAGRAM} target="_blank" rel="noopener noreferrer"><Ic n="ig" s={16} /> Instagram</a>
              </div>
            </div>
            <div className="mw-vitrina">
              <div className="mw-vit-halo" aria-hidden />
              <div className="mw-moneda-w">
                <div className="mw-moneda">
                  <span className="mw-moneda-cara">
                    <Image src={LOGO_JKS} alt={`Logo de ${nombre}`} fill sizes="(max-width: 860px) 150px, 210px" quality={90} />
                  </span>
                  <span className="mw-moneda-cara dorso">
                    <Image src={LOGO_HANS} alt="Logo de Joyería Hans" fill sizes="(max-width: 860px) 150px, 210px" quality={90} />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </Colapsa>

      {/* ───── Mapa con la gema ───── */}
      <UbicacionSeccion nombre={nombre} direccion={f.direccion} horario={f.horario} wa={wa} />

      {/* ───── Pie (FOTO terciopelo de /public como fondo) ───── */}
      <footer className="mw-pie" id="contacto">
        <Image className="pie-fondo" src={FOTO_TERCIOPELO} alt="" fill sizes="100vw" quality={70} aria-hidden />
        <Destellos n={6} seed={5} />
        <div className="mw-wrap">
          <div className="mw-pie-marca">
            <a className="mw-marca" href="#inicio">{logo}<span>{nombre}</span></a>
            <p>{lema}</p>
          </div>
          <div className="pl-fijo">
            <h5>Tienda</h5>
            <ul>{cats.length ? cats.map((c) => <li key={c.n}><a href={`#cat-${slugCat(c.n)}`}>{c.n}</a></li>) : <li>Próximamente</li>}</ul>
            <a className="mw-ig" href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="Instagram de la tienda">
              <Ic n="ig" s={18} /><span>Síguenos en Instagram</span>
            </a>
          </div>
          <Pl id="entregas" titulo="Entregas">
            <ul>
              <li>Domicilio: {dom ?? 'por definir'}</li>
              <li>{f.horario || 'Horario por definir'}</li>
              <li>{f.cobertura || 'Cobertura por definir'}</li>
              {f.seguro && <li>Seguro por envío: {f.seguro}%</li>}
            </ul>
          </Pl>
          <Pl id="contacto" titulo="Contacto">
            <ul>
              <li>
                Karen Sprockel&apos;s:{' '}
                <a href={waLink(WA_JKS)} target="_blank" rel="noopener noreferrer" style={{ whiteSpace: 'nowrap' }}>322 539 0512</a>
                {' - '}
                <a href={waLink(WA_JKS_2)} target="_blank" rel="noopener noreferrer" style={{ whiteSpace: 'nowrap' }}>321 540 0151</a>
              </li>
              <li>
                Manillas Hans:{' '}
                <a href={waLink(WA_HANS)} target="_blank" rel="noopener noreferrer" style={{ whiteSpace: 'nowrap' }}>304 629 8269</a>
              </li>
              {ig && <li><a href={instagramUrl(f.instagram)} target="_blank" rel="noopener noreferrer">{ig}</a></li>}
              {f.direccion && <li><Ic n="pin" s={13} /> {f.direccion}</li>}
            </ul>
            <a className="mw-wa" href={wa} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
          </Pl>
        </div>
        <div className="mw-copy">
          <span>© {nombre}. Todos los derechos reservados.</span>
          <button type="button" popoverTarget="mw-politica">Política de tratamiento de datos</button>
          <span>Desarrollado por <b>{DESARROLLADOR}</b></span>
        </div>
      </footer>

      <PoliticaDatos direccion={f.direccion} />

      <CotizacionModal marca={nombre} wa={wa} slug={slug} />

      <WhatsAppFlotante wa={wa} tienda={nombre} extra={{ nombre: 'Otra línea de atención', wa: wa2 }} />

      <MenuInferior
        wa={wa}
        instagram={INSTAGRAM}
        promos={PROMOS.length > 0}
        colecciones={cats.length > 0}
      />

      <BienvenidaUnaVez
        logos={[{ src: LOGO_JKS, alt: nombre }, { src: LOGO_HANS, alt: 'Joyería Hans' }]}
        video={VIDEO_BIENVENIDA}
        poster={POSTER_BIENVENIDA || undefined}
      />
    </div>
  );
}