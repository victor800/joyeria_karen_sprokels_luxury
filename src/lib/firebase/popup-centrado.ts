// 📁 RUTA: src/lib/firebase/popup-centrado.ts   (ARCHIVO NUEVO)
import { signInWithPopup, type Auth, type AuthProvider, type PopupRedirectResolver, type UserCredential } from 'firebase/auth';

/**
 * Igual que signInWithPopup, pero el popup se abre CENTRADO sobre la ventana del navegador.
 *
 * Por defecto Firebase lo centra respecto a la pantalla principal, así que con dos monitores
 * (o con el navegador en una esquina) aparecía en otro lugar. Aquí se intercepta window.open
 * solo mientras dura el inicio de sesión y se calcula la posición a partir de la ventana actual.
 *
 * Debe llamarse directamente desde un clic (como signInWithPopup) para que el navegador no lo bloquee.
 */
export function signInWithPopupCentrado(
  auth: Auth,
  provider: AuthProvider,
  resolver?: PopupRedirectResolver,
): Promise<UserCredential> {
  const original = window.open;

  window.open = ((url?: string | URL, target?: string, features?: string) => {
    let opciones = features;
    try {
      if (typeof opciones === 'string' && /width=/.test(opciones)) {
        const medida = (k: string, defecto: number) => Number(new RegExp(`${k}=(\\d+)`).exec(opciones as string)?.[1]) || defecto;
        const ancho = medida('width', 500);
        const alto = medida('height', 600);

        // Posición de la ventana del navegador en el escritorio (puede ser negativa con varios monitores)
        const x0 = window.screenX ?? window.screenLeft ?? 0;
        const y0 = window.screenY ?? window.screenTop ?? 0;
        const left = Math.round(x0 + (window.outerWidth - ancho) / 2);
        const top = Math.round(y0 + (window.outerHeight - alto) / 2);

        opciones = opciones.replace(/(?:^|,)\s*(?:left|top|screenX|screenY)=[^,]*/g, '') + `,left=${left},top=${top}`;
      }
    } catch {
      /* si algo falla, se usa la posición original */
    }
    return original.call(window, url, target, opciones);
  }) as typeof window.open;

  return signInWithPopup(auth, provider, resolver).finally(() => {
    window.open = original;
  });
}