// 📁 RUTA: src/app/t/[slug]/BienvenidaUnaVez.tsx   (ARCHIVO NUEVO)
// Muestra la pantalla de bienvenida (video + logos) solo en la PRIMERA visita.
// Guarda la cookie `jks_visto` por 30 días: quien vuelve entra directo a la tienda, sin descargar el video de bienvenida.
// La cookie se lee en el navegador (no en el servidor) para que la página siga saliendo de la caché.
'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import Bienvenida from './Bienvenida';

const COOKIE = 'jks_visto';
const DIAS = 30;

const yaVino = () => typeof document !== 'undefined' && document.cookie.split('; ').some((c) => c.startsWith(`${COOKIE}=`));

export default function BienvenidaUnaVez(props: ComponentProps<typeof Bienvenida>) {
  const [mostrar, setMostrar] = useState(true);

  useEffect(() => {
    if (yaVino()) { setMostrar(false); return; }
    document.cookie = `${COOKIE}=1; Max-Age=${DIAS * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  }, []);

  return (
    <>
      {/* Antes de pintar: si ya vino, oculta la bienvenida para que no parpadee mientras React carga */}
      <script
        dangerouslySetInnerHTML={{
          __html: `try{if(document.cookie.indexOf('${COOKIE}=')>-1)document.documentElement.classList.add('jks-visto')}catch(e){}`,
        }}
      />
      <style>{`.jks-visto .jks-bienv{display:none!important}`}</style>
      {mostrar && <div className="jks-bienv"><Bienvenida {...props} /></div>}
    </>
  );
}