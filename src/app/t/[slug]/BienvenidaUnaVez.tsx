// 📁 RUTA: src/app/t/[slug]/BienvenidaUnaVez.tsx   (REEMPLAZA TODO EL ARCHIVO)
// Muestra la bienvenida (video + logos) solo en la PRIMERA visita (cookie `jks_visto`, 30 días).
// Quien vuelve NO descarga ni el código ni el video de la bienvenida: el componente se pide solo cuando hace falta.
// La cookie se lee en el navegador para que la página siga saliendo de la caché.
'use client';

import { useEffect, useState, type ComponentProps, type ComponentType } from 'react';
import type Bienvenida from './Bienvenida';

const COOKIE = 'jks_visto';
const DIAS = 30;

type Props = ComponentProps<typeof Bienvenida>;

const yaVino = () => document.cookie.split('; ').some((c) => c.startsWith(`${COOKIE}=`));

export default function BienvenidaUnaVez(props: Props) {
  const [Vista, setVista] = useState<ComponentType<Props> | null>(null);
  const [tapa, setTapa] = useState(true);

  useEffect(() => {
    if (yaVino()) { setTapa(false); return; }
    let vigente = true;
    import('./Bienvenida')
      .then((m) => {
        if (!vigente) return;
        document.cookie = `${COOKIE}=1; Max-Age=${DIAS * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
        setVista(() => m.default as ComponentType<Props>);
        setTapa(false);
      })
      .catch(() => { if (vigente) setTapa(false); });   // si falla la descarga, entra directo a la tienda
    return () => { vigente = false; };
  }, []);

  return (
    <>
      {/* Antes de pintar: si ya vino, no se muestra ni el fondo de espera */}
      <script
        dangerouslySetInnerHTML={{
          __html: `try{if(document.cookie.indexOf('${COOKIE}=')>-1)document.documentElement.classList.add('jks-visto')}catch(e){}`,
        }}
      />
      {/* Fondo oscuro mientras llega la bienvenida (primera visita). Se quita solo a los 3 s por seguridad */}
      <style>{`.jks-tapa{position:fixed;inset:0;z-index:9999;background:#030c08;animation:jks-fuera 0s linear 3s forwards}
@keyframes jks-fuera{to{visibility:hidden}}
.jks-visto .jks-tapa{display:none}`}</style>
      {tapa && <div className="jks-tapa" aria-hidden />}
      {Vista && <Vista {...props} />}
    </>
  );
}