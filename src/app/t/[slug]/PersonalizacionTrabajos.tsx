// 📁 RUTA: src/app/t/[slug]/PersonalizacionTrabajos.tsx   (REEMPLAZA TODO EL ARCHIVO)
// La sección empieza PLEGADA: se ven el título y el botón; dentro van los pasos, los servicios y el formulario.
'use client';

import { useEffect, useRef, useState } from 'react';
import PasosPersonalizado, { type Paso } from './PasosPersonalizado';

const ic = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

const TIPOS = ['Anillo', 'Collar', 'Aretes', 'Pulsera', 'Dije', 'Otro'];
const QUILATES = ['14K', '18K', '24K'];

const PASOS_DATOS = [
  { t: 'Cuéntanos tu idea', d: 'Describe la joya o envíanos una foto de referencia.', i: <path d="M4 5h16v11H8l-4 4z" /> },
  { t: 'Diseño y cotización', d: 'Te mostramos el diseño y el valor antes de empezar.', i: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></> },
  { t: 'La elaboramos', d: 'Nuestros joyeros la trabajan a mano en oro certificado.', i: <><path d="M6 4h12l4 5-10 11L2 9z" /><path d="M2 9h20" /></> },
  { t: 'La recibes', d: 'Te la entregamos o la envías a domicilio.', i: <><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8z" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></> },
];

/** Mismos pasos, en el formato del componente de tarjetas */
const PASOS: Paso[] = PASOS_DATOS.map((p) => ({ titulo: p.t, texto: p.d, icono: <svg {...ic}>{p.i}</svg> }));

const SERVICIOS = ['Diseño exclusivo', 'Grabado personalizado', 'Ajuste de tallas', 'Reparación y pulido'];

/** Tip específico según la joya elegida (se muestra en el paso 1) */
const TIP_TIPO: Record<string, string> = {
  Anillo: 'Si sabes tu talla de dedo, cuéntanosla; si no, la tomamos en tienda.',
  Collar: 'Dinos el largo que prefieres (por ejemplo 45 o 50 cm) y si lleva dije.',
  Aretes: 'Cuéntanos si los quieres de botón, argolla o colgantes, y el tamaño aproximado.',
  Pulsera: 'Indícanos el contorno de tu muñeca o cómo te gusta que te quede.',
  Dije: 'Cuéntanos el tamaño que imaginas y si lleva grabado o piedra.',
  Otro: 'Explícanos para qué la quieres y cómo la imaginas; con eso arrancamos.',
};

/** Etapas del formulario (barra de progreso) */
const ETAPAS = ['Tu joya', 'Referencia', 'Contacto'];
const ULTIMO = ETAPAS.length - 1;

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB
const FORM_VACIO = { nombre: '', telefono: '', tipo: 'Anillo', quilate: '18K', idea: '', presupuesto: '' };

/**
 * slug = identificador de la tienda (el mismo [slug] de la ruta). Se guarda en la columna "tienda".
 * La solicitud solo se guarda en la hoja "Personalizados" y aparece en el panel; no abre WhatsApp.
 * (wa y nombre se aceptan por compatibilidad con page.tsx, pero ya no se usan.)
 *
 * El formulario va por pasos para no ocupar tanto alto:
 *   1) Tu joya      → tipo, oro e idea (obligatoria)
 *   2) Referencia   → foto y presupuesto (opcionales)
 *   3) Contacto     → nombre y WhatsApp (obligatorios) + enviar
 * Una barra de progreso muestra en qué paso vas. Enter avanza de paso; en el último, envía.
 */
export default function PersonalizacionTrabajos({ slug }: { slug: string; wa?: string; nombre?: string }) {
  const [f, setF] = useState(FORM_VACIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [folio, setFolio] = useState('');
  const [paso, setPaso] = useState(0);
  const inputFoto = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false); // la sección empieza plegada

  /* Si llegan por el menú ("Personalizar") o con #personalizado en la dirección, se despliega sola */
  useEffect(() => {
    if (window.location.hash === '#personalizado') setAbierto(true);
    const clic = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('a[href="#personalizado"]')) setAbierto(true);
    };
    document.addEventListener('click', clic);
    return () => document.removeEventListener('click', clic);
  }, []);

  const nombreOk = f.nombre.trim().length >= 2;
  const telOk = f.telefono.replace(/\D/g, '').length >= 10;
  const ideaOk = f.idea.trim().length >= 8;

  /** ¿El paso actual ya se puede dejar atrás? (el 2 es opcional) */
  const valido = [ideaOk, true, nombreOk && telOk];
  const pct = Math.round(((paso + 1) / ETAPAS.length) * 100);

  const tipPaso = [
    TIP_TIPO[f.tipo] ?? TIP_TIPO.Otro,
    'Una foto de referencia, aunque sea de internet, acelera el diseño y la cotización.',
    'Te contactamos por WhatsApp con el diseño y la cotización.',
  ][paso];

  const pista =
    paso === 0 && !ideaOk ? 'Cuéntanos tu idea con al menos 8 caracteres.'
    : paso === 2 && !nombreOk ? 'Escribe tu nombre para continuar.'
    : paso === 2 && !telOk ? 'Ingresa tu WhatsApp con 10 dígitos.'
    : '';

  function ir(n: number) {
    setError('');
    setPaso(Math.max(0, Math.min(n, ULTIMO)));
  }

  function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setError('');
    if (preview) URL.revokeObjectURL(preview);
    if (!file) { setFoto(null); setPreview(''); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('La foto debe ser JPG, PNG o WEBP.');
      e.target.value = '';
      setFoto(null); setPreview('');
      return;
    }
    if (file.size > MAX_FOTO) {
      setError('La foto pesa más de 4 MB. Elige una más liviana.');
      e.target.value = '';
      setFoto(null); setPreview('');
      return;
    }
    setFoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function quitarFoto() {
    if (preview) URL.revokeObjectURL(preview);
    setFoto(null);
    setPreview('');
    if (inputFoto.current) inputFoto.current.value = '';
  }

  async function enviar() {
    if (!(ideaOk && nombreOk && telOk) || enviando) return;
    setEnviando(true);
    setError('');
    setFolio('');

    try {
      const fd = new FormData();
      fd.append('tienda', slug);
      fd.append('clase', 'personalizado');
      fd.append('nombre', f.nombre.trim());
      fd.append('telefono', f.telefono.trim());
      fd.append('tipo', f.tipo);
      fd.append('quilate', f.quilate);
      fd.append('idea', f.idea.trim());
      fd.append('presupuesto', f.presupuesto.trim());
      if (foto) fd.append('foto', foto);

      const r = await fetch('/api/personalizados', { method: 'POST', body: fd });
      const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string; detalle?: string };
      if (!r.ok) {
        if (j.detalle) console.error('[personalizados]', j.detalle);
        throw new Error(j.error || 'No pudimos enviar tu solicitud.');
      }

      setFolio(String(j.id ?? '').toUpperCase());
      setF(FORM_VACIO);
      quitarFoto();
      setPaso(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar tu solicitud. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  /** Enter / botón: avanza de paso; en el último, envía */
  function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido[paso]) return;
    if (paso < ULTIMO) ir(paso + 1);
    else void enviar();
  }

  return (
    <section className="pz" id="personalizado">
      <style>{CSS}</style>
      <div className="pz-cab">
        <span className="pz-ey">Hecho a tu medida</span>
        <h3>De tu idea a una joya única</h3>
        <button type="button" className="pz-abrir" aria-expanded={abierto} aria-controls="pz-contenido" onClick={() => setAbierto((v) => !v)}>
          {abierto ? 'Ocultar' : 'Cuéntanos tu idea'}
          <svg {...ic} width={18} height={18}><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>

      {/* El contenido solo se crea al desplegar (menos trabajo al abrir la tienda). Lo escrito no se pierde al cerrar */}
      {abierto && (
      <div className="pz-in" id="pz-contenido">
        <div className="pz-izq">
          <p>Diseñamos y elaboramos piezas personalizadas en oro certificado: un regalo con significado, una alianza propia o la réplica de esa joya que no encuentras.</p>

          <div className="pz-pasos-w">
            <PasosPersonalizado pasos={PASOS} titulo="Cómo lo hacemos" />
          </div>

          <ul className="pz-serv" aria-label="Servicios">
            {SERVICIOS.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>

        <form className="pz-form" onSubmit={alEnviar} noValidate>
          {folio ? (
            /* ── Confirmación ── */
            <div className="pz-ok" role="status">
              <span className="pz-ok-ico" aria-hidden="true">
                <svg {...ic} width={26} height={26}><path d="m5 12 5 5 9-10" /></svg>
              </span>
              <b>¡Solicitud recibida!</b>
              <span>Tu número es <strong>{folio}</strong>. Te contactaremos por WhatsApp con el diseño y la cotización.</span>
              <button type="button" className="pz-sec" onClick={() => setFolio('')}>Enviar otra solicitud</button>
            </div>
          ) : (
            <>
              <div className="pz-top">
                <h4>Cuéntanos tu idea</h4>
                <span className="pz-paso">Paso {paso + 1} de {ETAPAS.length}</span>
              </div>

              {/* Barra de progreso + etapas */}
              <div className="pz-prog">
                <div className="pz-barra" role="progressbar" aria-label="Progreso de tu solicitud" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <ol className="pz-etapas" aria-label="Pasos del formulario">
                  {ETAPAS.map((t, i) => (
                    <li key={t} className={i === paso ? 'act' : i < paso ? 'ok' : ''}>
                      <button type="button" onClick={() => ir(i)} disabled={i > paso} aria-current={i === paso ? 'step' : undefined}>
                        <b aria-hidden="true">{i < paso ? '✓' : i + 1}</b>
                        <span>{t}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Cuerpo del paso (key = se re-anima al cambiar) */}
              <div className="pz-cuerpo" key={paso}>
                {paso === 0 && (
                  <>
                    <div className="pz-campo">
                      <span>¿Qué joya quieres?</span>
                      <div className="pz-chips" role="group" aria-label="Tipo de joya">
                        {TIPOS.map((t) => (
                          <button type="button" key={t} className={f.tipo === t ? 'on' : ''} aria-pressed={f.tipo === t} onClick={() => setF({ ...f, tipo: t })}>{t}</button>
                        ))}
                      </div>
                    </div>

                    <div className="pz-campo">
                      <span>Oro</span>
                      <div className="pz-chips" role="group" aria-label="Quilates">
                        {QUILATES.map((q) => (
                          <button type="button" key={q} className={f.quilate === q ? 'on' : ''} aria-pressed={f.quilate === q} onClick={() => setF({ ...f, quilate: q })}>{q}</button>
                        ))}
                      </div>
                    </div>

                    <label className="pz-campo">
                      <span>Describe tu idea</span>
                      <textarea value={f.idea} onChange={(e) => setF({ ...f, idea: e.target.value })} rows={3} maxLength={400} placeholder="Piedras, grabado, tamaño, ocasión…" />
                      <small className="pz-cont">{f.idea.length}/400</small>
                    </label>
                  </>
                )}

                {paso === 1 && (
                  <>
                    <div className="pz-campo">
                      <span>Foto de referencia (opcional)</span>
                      <input ref={inputFoto} id="pz-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} className="pz-file" />
                      {!preview ? (
                        <label htmlFor="pz-foto" className="pz-subir">
                          <svg {...ic} width={20} height={20}><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
                          Subir una foto
                        </label>
                      ) : (
                        <div className="pz-prev">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={preview} alt="Foto de referencia seleccionada" />
                          <button type="button" onClick={quitarFoto}>Quitar foto</button>
                        </div>
                      )}
                    </div>

                    <label className="pz-campo">
                      <span>Presupuesto aproximado (opcional)</span>
                      <input value={f.presupuesto} onChange={(e) => setF({ ...f, presupuesto: e.target.value })} inputMode="numeric" placeholder="Ej: 2.000.000" maxLength={40} />
                    </label>
                  </>
                )}

                {paso === 2 && (
                  <>
                    <label className="pz-campo">
                      <span>Tu nombre</span>
                      <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej: María Gómez" autoComplete="name" maxLength={80} />
                    </label>

                    <label className="pz-campo">
                      <span>Tu WhatsApp</span>
                      <input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" placeholder="Ej: 3001234567" autoComplete="tel" maxLength={20} />
                    </label>

                    <ul className="pz-resumen" aria-label="Resumen de tu solicitud">
                      <li>{f.tipo} · oro {f.quilate}</li>
                      <li>{foto ? 'Con foto de referencia' : 'Sin foto'}</li>
                      {f.presupuesto.trim() && <li>Presupuesto {f.presupuesto.trim()}</li>}
                    </ul>
                  </>
                )}
              </div>

              <p className="pz-tip">
                <svg {...ic} width={15} height={15}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" /></svg>
                <span>{tipPaso}</span>
              </p>

              {pista && !error && <small className="pz-hint">{pista}</small>}
              {error && <small className="pz-error" role="alert">{error}</small>}

              <div className="pz-nav">
                {paso > 0 && (
                  <button type="button" className="pz-sec" onClick={() => ir(paso - 1)}>Atrás</button>
                )}
                <button type="submit" className="pz-btn" disabled={!valido[paso] || enviando}>
                  {paso < ULTIMO ? 'Siguiente' : enviando ? 'Enviando…' : 'Solicitar cotización'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
      )}
    </section>
  );
}

const CSS = `
  /* Fondo: mismo verde esmeralda + dorado, pero con más luz */
  .pz { position: relative; padding: 48px 0; color: #f7f2df; overflow: hidden; scroll-margin-top: 68px;
    background:
      radial-gradient(ellipse 60% 70% at 100% 0%, rgba(240,214,128,.30), transparent 65%),
      radial-gradient(ellipse 65% 80% at 0% 100%, rgba(38,160,102,.55), transparent 70%),
      radial-gradient(ellipse 45% 55% at 35% 45%, rgba(30,130,84,.38), transparent 70%),
      linear-gradient(160deg, #0b3d29, #11603f 52%, #0a3825); }
  .pz-in { max-width: 1180px; margin: 0 auto; padding: 0 28px; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 56px; align-items: center; }

  .pz-ey { display: inline-flex; align-items: center; gap: 12px; font-size: 10.5px; letter-spacing: .3em; text-transform: uppercase; color: #f0d680; }
  .pz-ey::before { content: ""; width: 28px; height: 1px; background: #f0d680; }
  .pz-cab h3 { margin: 16px 0 16px; font-family: var(--serif, Georgia, serif); font-weight: 500; font-size: clamp(28px, 3.4vw, 44px); line-height: 1.12; letter-spacing: .05em; text-transform: uppercase; color: #fbf5df; }
  .pz-izq > p { margin: 0 0 30px; max-width: 520px; font-size: 14.5px; line-height: 1.65; color: #d3e0d7; }
  .pz-pasos-w { margin: 0 0 26px; }

  /* Cabecera siempre visible + botón para desplegar */
  .pz-cab { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 0 16px; }
  .pz-abrir { display: inline-flex; align-items: center; gap: 10px; min-height: 50px; padding: 0 26px; border: 0; border-radius: 99px; cursor: pointer; font: 800 12px/1 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #1c1608;
    background: linear-gradient(135deg, #f0d680, #c9a548 55%, #b08d3c); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .pz-abrir[aria-expanded="true"] svg { transform: rotate(180deg); }
  .pz-abrir:focus-visible { outline: 2px solid #f0d680; outline-offset: 3px; }
  .pz-cab + .pz-in { margin-top: 32px; }

  /* Tarjetas de pasos (de PasosPersonalizado) un poco más claras para el fondo nuevo */
  .pz .pp-card { background: linear-gradient(160deg, rgba(40,150,98,.45), rgba(8,44,30,.78) 72%); border-color: rgba(240,214,128,.4); }
  .pz .pp-tx { color: #c4d4ca; }
  @media (max-width: 860px) {
    .pz .pp { background: linear-gradient(135deg, rgba(40,150,98,.35), rgba(8,44,30,.6)); border-color: rgba(240,214,128,.45); }
  }

  .pz-serv { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
  .pz-serv li { padding: 8px 16px; border-radius: 99px; font-size: 12px; letter-spacing: .04em; color: #f3dc8f; border: 1px solid rgba(240,214,128,.5); background: rgba(8,44,30,.25); }

  /* Formulario por pasos */
  .pz-form { display: flex; flex-direction: column; gap: 14px; padding: 24px 28px; border-radius: 20px; color: #14201a; background: #fffdf8; border: 1px solid #e8dcb4; box-shadow: 0 24px 60px rgba(2,24,14,.38); }
  .pz-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .pz-top h4 { margin: 0; font-family: var(--serif, Georgia, serif); font-size: 24px; font-weight: 500; color: #0b4a2e; }
  .pz-paso { font: 700 11.5px/1 system-ui, sans-serif; letter-spacing: .06em; color: #8a6a14; white-space: nowrap; }

  /* Barra de progreso + etapas */
  .pz-prog { display: grid; gap: 10px; }
  .pz-barra { height: 8px; border-radius: 99px; background: #eee6cc; overflow: hidden; }
  .pz-barra i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #e0b73f, #0f5f3b); transition: width .4s ease; }
  .pz-etapas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .pz-etapas button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 6px 8px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12px; color: #8a948e; background: #fff; border: 1px solid #e3dcc4; transition: .2s; -webkit-tap-highlight-color: transparent; }
  .pz-etapas button:disabled { cursor: default; }
  .pz-etapas b { flex: 0 0 auto; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; font: 700 10.5px/1 system-ui, sans-serif; color: #8a948e; background: #f1ecda; }
  .pz-etapas li.act button { color: #0b4a2e; font-weight: 700; border-color: #0b4a2e; background: #eef6f0; }
  .pz-etapas li.act b { color: #f3e2a6; background: #0b4a2e; }
  .pz-etapas li.ok button { color: #0b4a2e; border-color: #b9d6c3; background: #eef6f0; }
  .pz-etapas li.ok b { color: #fff; background: #2f8a5b; }
  .pz-etapas button:not(:disabled):hover { border-color: #b08d3c; }
  .pz-etapas button:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

  /* Cuerpo: alto mínimo para que no "salte" al cambiar de paso */
  .pz-cuerpo { display: flex; flex-direction: column; gap: 14px; min-height: 270px; animation: pz-entra .28s ease; }
  @keyframes pz-entra { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: none; } }

  .pz-campo { position: relative; display: flex; flex-direction: column; gap: 7px; margin: 0; }
  .pz-campo > span { font-size: 12px; font-weight: 600; letter-spacing: .04em; color: #4f6159; }
  .pz-campo input:not([type="file"]), .pz-campo textarea { width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; font: inherit; font-size: 16px; color: #14201a; outline: none; resize: vertical; }
  .pz-campo input:not([type="file"]):focus, .pz-campo textarea:focus { border-color: #0b4a2e; box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
  .pz-cont { align-self: flex-end; font-size: 11px; color: #8a948e; }
  .pz-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pz-chips button { padding: 8px 16px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12.5px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; transition: .15s; }
  .pz-chips button:hover { border-color: #b08d3c; }
  .pz-chips button.on { color: #f3e2a6; background: #0b4a2e; border-color: #0b4a2e; }

  /* Foto de referencia */
  .pz-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
  .pz-subir { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 76px; border-radius: 12px; cursor: pointer; font-size: 13px; font-weight: 600; color: #4f6159; border: 1.5px dashed #c9bb8a; background: #fffaf0; transition: .15s; }
  .pz-subir:hover { border-color: #b08d3c; color: #0b4a2e; }
  .pz-file:focus-visible + .pz-subir { outline: 2px solid #b08d3c; outline-offset: 2px; }
  .pz-prev { display: flex; align-items: center; gap: 14px; padding: 10px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; }
  .pz-prev img { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; }
  .pz-prev button { padding: 8px 14px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12.5px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; }
  .pz-prev button:hover { border-color: #b08d3c; }

  /* Resumen (paso 3) */
  .pz-resumen { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .pz-resumen li { padding: 5px 11px; border-radius: 99px; font-size: 11.5px; color: #0b4a2e; background: #eef6f0; border: 1px solid #b9d6c3; }

  /* Tip del paso (uno solo, compacto) */
  .pz-tip { margin: 0; display: flex; align-items: flex-start; gap: 9px; padding: 10px 13px; border-radius: 12px; font-size: 12.5px; line-height: 1.45; color: #5d4a12; background: #faf3dc; border: 1px dashed #c9a24a; }
  .pz-tip svg { flex: 0 0 auto; margin-top: 2px; color: #8a6a14; }

  .pz-hint { margin: -4px 0 0; text-align: center; font-size: 12px; color: #8a6a14; }
  .pz-error { text-align: center; font-size: 12.5px; font-weight: 600; color: #a3261c; }

  /* Navegación */
  .pz-nav { display: flex; gap: 10px; }
  .pz-btn { flex: 1; min-height: 50px; border: 0; border-radius: 99px; cursor: pointer; font: 800 12px/1 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #1c1608;
    background: linear-gradient(135deg, #f0d680, #c9a548 55%, #b08d3c); box-shadow: 0 8px 20px rgba(176,141,60,.35); }
  .pz-btn:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
  .pz-sec { min-height: 50px; padding: 0 22px; border-radius: 99px; cursor: pointer; font: 700 12px/1 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; transition: .15s; }
  .pz-sec:hover { border-color: #b08d3c; color: #0b4a2e; }
  .pz-btn:focus-visible, .pz-sec:focus-visible, .pz-chips button:focus-visible, .pz-prev button:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

  /* Confirmación */
  .pz-ok { display: grid; justify-items: center; gap: 10px; padding: 26px 8px; text-align: center; font-size: 13.5px; line-height: 1.55; color: #14201a; }
  .pz-ok-ico { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; color: #f3e2a6; background: #0b4a2e; }
  .pz-ok b { font-family: var(--serif, Georgia, serif); font-size: 21px; font-weight: 500; color: #0b4a2e; }
  .pz-ok strong { color: #0b4a2e; letter-spacing: .06em; }
  .pz-ok .pz-sec { margin-top: 6px; }

  @media (max-width: 960px) {
    .pz-in { grid-template-columns: 1fr; gap: 28px; }
    .pz-cuerpo { min-height: 0; }
  }
  @media (max-width: 600px) {
    .pz { padding: 32px 0; }
    .pz-in { padding: 0 16px; }
    .pz-izq > p { margin-bottom: 18px; font-size: 13.5px; line-height: 1.55; }
    .pz-pasos-w { margin-bottom: 18px; }
    .pz-serv { gap: 8px; }
    .pz-serv li { padding: 7px 12px; font-size: 11.5px; }
    .pz-form { padding: 18px 16px; gap: 12px; }
    .pz-top h4 { font-size: 21px; }
    .pz-etapas button { padding: 6px 4px; gap: 5px; font-size: 11px; }
    .pz-etapas b { width: 18px; height: 18px; font-size: 10px; }
    .pz-sec { padding: 0 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pz-cuerpo { animation: none; }
    .pz-barra i, .pz-etapas button { transition: none; }
  }
`;