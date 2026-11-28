// 📁 RUTA: src/lib/avisos.ts
// Sonido de campanita suave y notificaciones del sistema para el panel. Solo se usa en el navegador.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctx();
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Llamar en el primer clic/toque: los navegadores no dejan sonar audio sin interacción previa. */
export function desbloquearAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** Campanita calmada: acorde de Do mayor en arpegio lento, tono suave y eco ligero. */
export function sonarCampana() {
  const c = audio();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});

  const t0 = c.currentTime + 0.05;

  // Salida general con filtro para que suene cálido (sin agudos chillones)
  const salida = c.createGain();
  salida.gain.value = 0.55;
  const filtro = c.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 2600;
  salida.connect(filtro).connect(c.destination);

  // Eco suave
  const eco = c.createDelay(1);
  eco.delayTime.value = 0.28;
  const retro = c.createGain();
  retro.gain.value = 0.28;
  const mezclaEco = c.createGain();
  mezclaEco.gain.value = 0.35;
  eco.connect(retro).connect(eco);
  eco.connect(mezclaEco).connect(filtro);

  const nota = (frec: number, inicio: number, dur: number, vol: number) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0 + inicio);
    g.gain.exponentialRampToValueAtTime(vol, t0 + inicio + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + inicio + dur);
    g.connect(salida);
    g.connect(eco);

    // Tono base + armónico suave (da el timbre de campanita)
    const base = c.createOscillator();
    base.type = 'sine';
    base.frequency.value = frec;
    const arm = c.createOscillator();
    arm.type = 'sine';
    arm.frequency.value = frec * 2.01;
    const gArm = c.createGain();
    gArm.gain.value = 0.18;

    base.connect(g);
    arm.connect(gArm).connect(g);
    base.start(t0 + inicio);
    arm.start(t0 + inicio);
    base.stop(t0 + inicio + dur + 0.05);
    arm.stop(t0 + inicio + dur + 0.05);
  };

  // Do5 · Mi5 · Sol5 · Do6, lento y bajito
  nota(523.25, 0.0, 1.8, 0.09);
  nota(659.25, 0.16, 1.8, 0.08);
  nota(783.99, 0.32, 2.0, 0.07);
  nota(1046.5, 0.5, 2.4, 0.05);
}

export type PermisoAviso = 'granted' | 'denied' | 'default' | 'unsupported';

export function permisoAvisos(): PermisoAviso {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function pedirPermisoAvisos(): Promise<PermisoAviso> {
  if (permisoAvisos() === 'unsupported') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return permisoAvisos();
  }
}

/** Notificación del sistema. Al tocarla, enfoca la pestaña del panel. */
export function notificar(titulo: string, cuerpo: string) {
  if (permisoAvisos() !== 'granted') return;
  try {
    const n = new Notification(titulo, {
      body: cuerpo,
      icon: '/favicon.ico',
      tag: 'personalizados-nuevos', // reemplaza la anterior en vez de apilar
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch { /* algunos móviles solo permiten notificaciones vía service worker */ }
}