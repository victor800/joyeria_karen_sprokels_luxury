// 📁 RUTA: src/app/t/[slug]/PersonalizacionTrabajos.tsx   (REEMPLAZA TODO EL ARCHIVO)
'use client';

import { useRef, useState } from 'react';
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

/** Tip específico según la joya elegida (el primero de la lista de tips) */
const TIP_TIPO: Record<string, string> = {
  Anillo: 'Si sabes tu talla de dedo, cuéntanosla; si no, la tomamos en tienda.',
  Collar: 'Dinos el largo que prefieres (por ejemplo 45 o 50 cm) y si lleva dije.',
  Aretes: 'Cuéntanos si los quieres de botón, argolla o colgantes, y el tamaño aproximado.',
  Pulsera: 'Indícanos el contorno de tu muñeca o cómo te gusta que te quede.',
  Dije: 'Cuéntanos el tamaño que imaginas y si lleva grabado o piedra.',
  Otro: 'Explícanos para qué la quieres y cómo la imaginas; con eso arrancamos.',
};

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB
const FORM_VACIO = { nombre: '', telefono: '', tipo: 'Anillo', quilate: '18K', idea: '', presupuesto: '' };

/**
 * slug = identificador de la tienda (el mismo [slug] de la ruta). Se guarda en la columna "tienda".
 * La solicitud solo se guarda en la hoja "Personalizados" y aparece en el panel; no abre WhatsApp.
 * (wa y nombre se aceptan por compatibilidad con page.tsx, pero ya no se usan.)
 *
 * El formulario arranca colapsado: solo se ve el título "Cuéntanos tu idea". Al abrirlo muestra
 * una barra de progreso (nombre, WhatsApp e idea), tips según la joya y los campos.
 */
export default function PersonalizacionTrabajos({ slug }: { slug: string; wa?: string; nombre?: string }) {
  const [f, setF] = useState(FORM_VACIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [folio, setFolio] = useState('');
  const [abierto, setAbierto] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);

  const nombreOk = f.nombre.trim().length >= 2;
  const telOk = f.telefono.replace(/\D/g, '').length >= 10;
  const ideaOk = f.idea.trim().length >= 8;
  const listo = nombreOk && ideaOk && telOk;

  /* Progreso: los 3 datos obligatorios */
  const etapas = [
    { t: 'Nombre', ok: nombreOk },
    { t: 'WhatsApp', ok: telOk },
    { t: 'Tu idea', ok: ideaOk },
  ];
  const hechos = etapas.filter((e) => e.ok).length;
  const pct = Math.round((hechos / etapas.length) * 100);
  const faltan = etapas.length - hechos;

  const tips = [
    TIP_TIPO[f.tipo] ?? TIP_TIPO.Otro,
    'Cuéntanos la ocasión (regalo, aniversario, alianza…): nos ayuda a proponerte mejores diseños.',
    'Una foto de referencia, aunque sea de internet, acelera el diseño y la cotización.',
    'Si ya tienes un presupuesto en mente, indícalo: ajustamos el diseño a tu rango.',
  ];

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

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!listo || enviando) return;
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar tu solicitud. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="pz" id="personalizado">
      <style>{CSS}</style>
      <div className="pz-in">
        <div className="pz-izq">
          <span className="pz-ey">Hecho a tu medida</span>
          <h3>De tu idea a una joya única</h3>
          <p>Diseñamos y elaboramos piezas personalizadas en oro certificado: un regalo con significado, una alianza propia o la réplica de esa joya que no encuentras.</p>

          <div className="pz-pasos-w">
            <PasosPersonalizado pasos={PASOS} titulo="Cómo lo hacemos" />
          </div>

          <ul className="pz-serv" aria-label="Servicios">
            {SERVICIOS.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>

        <form className="pz-form" onSubmit={enviar}>
          {/* Solo el título queda a la vista; al tocarlo se despliega el resto */}
          <h4>
            <button type="button" className="pz-head" aria-expanded={abierto} aria-controls="pz-cuerpo" onClick={() => setAbierto((o) => !o)}>
              <span>Cuéntanos tu idea</span>
              {!abierto && hechos > 0 && <em className="pz-mini">{hechos}/{etapas.length}</em>}
              <span className="pz-chev" aria-hidden="true">
                <svg {...ic} width={18} height={18}><path d="m6 9 6 6 6-6" /></svg>
              </span>
            </button>
          </h4>

          <div id="pz-cuerpo" className={`pz-cuerpo${abierto ? ' open' : ''}`}>
            <div className="pz-int">
              <p className="pz-sub">Te contactamos por WhatsApp con el diseño y la cotización.</p>

              {/* Barra de progreso */}
              <div className="pz-prog">
                <div className="pz-prog-top">
                  <span>{listo ? '¡Listo para enviar!' : `Faltan ${faltan} ${faltan === 1 ? 'dato' : 'datos'} para enviar`}</span>
                  <b>{pct}%</b>
                </div>
                <div className="pz-barra" role="progressbar" aria-label="Progreso de tu solicitud" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <ul className="pz-etapas" aria-label="Datos obligatorios">
                  {etapas.map((e) => (
                    <li key={e.t} className={e.ok ? 'ok' : ''}>{e.ok ? '✓' : '○'} {e.t}</li>
                  ))}
                </ul>
              </div>

              {/* Tips */}
              <div className="pz-tips">
                <h5>
                  <svg {...ic} width={14} height={14}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" /></svg>
                  Tips para tu cotización
                </h5>
                <ul>
                  {tips.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>

              <label className="pz-campo">
                <span>Tu nombre</span>
                <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej: María Gómez" autoComplete="name" maxLength={80} />
              </label>

              <label className="pz-campo">
                <span>Tu WhatsApp</span>
                <input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" placeholder="Ej: 3001234567" autoComplete="tel" maxLength={20} />
              </label>

              <div className="pz-campo">
                <span>¿Qué joya quieres?</span>
                <div className="pz-chips" role="group" aria-label="Tipo de joya">
                  {TIPOS.map((t) => (
                    <button type="button" key={t} className={f.tipo === t ? 'on' : ''} onClick={() => setF({ ...f, tipo: t })}>{t}</button>
                  ))}
                </div>
              </div>

              <div className="pz-campo">
                <span>Oro</span>
                <div className="pz-chips" role="group" aria-label="Quilates">
                  {QUILATES.map((q) => (
                    <button type="button" key={q} className={f.quilate === q ? 'on' : ''} onClick={() => setF({ ...f, quilate: q })}>{q}</button>
                  ))}
                </div>
              </div>

              <label className="pz-campo">
                <span>Describe tu idea</span>
                <textarea value={f.idea} onChange={(e) => setF({ ...f, idea: e.target.value })} rows={3} maxLength={400} placeholder="Piedras, grabado, tamaño, ocasión…" />
                <small className="pz-cont">{f.idea.length}/400</small>
              </label>

              <div className="pz-campo">
                <span>Foto de referencia (opcional)</span>
                <input ref={inputFoto} id="pz-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} className="pz-file" />
                {!preview ? (
                  <label htmlFor="pz-foto" className="pz-subir">Subir una foto</label>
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

              <button type="submit" className="pz-btn" disabled={!listo || enviando}>
                {enviando ? 'Enviando…' : 'Solicitar cotización'}
              </button>

              {error && <small className="pz-error" role="alert">{error}</small>}
              {folio && !error && (
                <div className="pz-ok" role="status">
                  <b>¡Solicitud recibida!</b>
                  <span>Tu número es <strong>{folio}</strong>. Te contactaremos por WhatsApp con el diseño y la cotización.</span>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

const CSS = `
  .pz { position: relative; padding: 84px 0; color: #f4efdc; overflow: hidden; scroll-margin-top: 68px;
    background: radial-gradient(ellipse 50% 60% at 100% 0%, rgba(224,183,63,.16), transparent 70%), radial-gradient(ellipse 55% 70% at 0% 100%, rgba(15,95,59,.55), transparent 70%), linear-gradient(160deg, #030c08, #06241a 55%, #030c08); }
  .pz-in { max-width: 1180px; margin: 0 auto; padding: 0 28px; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 56px; align-items: start; }

  .pz-ey { display: inline-flex; align-items: center; gap: 12px; font-size: 10.5px; letter-spacing: .3em; text-transform: uppercase; color: #e0b73f; }
  .pz-ey::before { content: ""; width: 28px; height: 1px; background: #e0b73f; }
  .pz-izq h3 { margin: 16px 0 16px; font-family: var(--serif, Georgia, serif); font-weight: 500; font-size: clamp(28px, 3.4vw, 44px); line-height: 1.12; letter-spacing: .05em; text-transform: uppercase; color: #f6efd9; }
  .pz-izq > p { margin: 0 0 30px; max-width: 520px; font-size: 14.5px; line-height: 1.65; color: #b9c6bd; }
  .pz-pasos-w { margin: 0 0 26px; }

  .pz-serv { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
  .pz-serv li { padding: 8px 16px; border-radius: 99px; font-size: 12px; letter-spacing: .04em; color: #ecd07a; border: 1px solid rgba(224,183,63,.4); }

  /* Formulario (colapsable) */
  .pz-form { display: flex; flex-direction: column; padding: 22px 28px; border-radius: 20px; color: #14201a; background: #fffdf8; border: 1px solid #e8dcb4; box-shadow: 0 24px 60px rgba(0,0,0,.4); }
  .pz-form h4 { margin: 0; font-family: var(--serif, Georgia, serif); font-size: 24px; font-weight: 500; color: #0b4a2e; }

  .pz-head { display: flex; align-items: center; gap: 12px; width: 100%; padding: 4px 0; border: 0; background: none; cursor: pointer; font: inherit; color: inherit; text-align: left; -webkit-tap-highlight-color: transparent; }
  .pz-head > span:first-child { flex: 1; min-width: 0; }
  .pz-head:focus-visible { outline: 2px solid #b08d3c; outline-offset: 4px; border-radius: 10px; }
  .pz-mini { font: 700 11px/1 system-ui, sans-serif; font-style: normal; padding: 5px 10px; border-radius: 99px; color: #0b4a2e; background: #eef6f0; border: 1px solid #b9d6c3; }
  .pz-chev { flex: 0 0 auto; width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; color: #0b4a2e; border: 1px solid #ddd5bd; transition: transform .3s, background .2s, color .2s, border-color .2s; }
  .pz-head:hover .pz-chev { border-color: #b08d3c; }
  .pz-head[aria-expanded="true"] .pz-chev { transform: rotate(180deg); color: #f3e2a6; background: #0b4a2e; border-color: #0b4a2e; }

  /* Despliegue suave: alto 0 → auto sin medir con JS */
  .pz-cuerpo { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .35s ease; }
  .pz-cuerpo.open { grid-template-rows: 1fr; }
  .pz-int { min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 16px; visibility: hidden; padding: 0 4px; margin: 0 -4px; transition: visibility 0s .35s; }
  .pz-cuerpo.open .pz-int { visibility: visible; padding-top: 16px; padding-bottom: 4px; transition-delay: 0s; }

  .pz-sub { margin: 0; font-size: 13px; color: #6b7a72; }
  .pz-campo { position: relative; display: flex; flex-direction: column; gap: 7px; margin: 0; }
  .pz-campo > span { font-size: 12px; font-weight: 600; letter-spacing: .04em; color: #4f6159; }
  .pz-campo input:not([type="file"]), .pz-campo textarea { width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; font: inherit; font-size: 16px; color: #14201a; outline: none; resize: vertical; }
  .pz-campo input:not([type="file"]):focus, .pz-campo textarea:focus { border-color: #0b4a2e; box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
  .pz-cont { align-self: flex-end; font-size: 11px; color: #8a948e; }
  .pz-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pz-chips button { padding: 8px 16px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12.5px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; transition: .15s; }
  .pz-chips button:hover { border-color: #b08d3c; }
  .pz-chips button.on { color: #f3e2a6; background: #0b4a2e; border-color: #0b4a2e; }

  /* Barra de progreso */
  .pz-prog { display: grid; gap: 8px; }
  .pz-prog-top { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; font-weight: 600; color: #4f6159; }
  .pz-prog-top b { color: #0b4a2e; }
  .pz-barra { height: 8px; border-radius: 99px; background: #eee6cc; overflow: hidden; }
  .pz-barra i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #e0b73f, #0f5f3b); transition: width .4s ease; }
  .pz-etapas { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .pz-etapas li { padding: 4px 10px; border-radius: 99px; font-size: 11.5px; color: #8a948e; background: #fff; border: 1px solid #e3dcc4; transition: .2s; }
  .pz-etapas li.ok { color: #0b4a2e; background: #eef6f0; border-color: #b9d6c3; }

  /* Tips */
  .pz-tips { display: grid; gap: 9px; padding: 12px 14px; border-radius: 14px; background: #faf3dc; border: 1px dashed #c9a24a; }
  .pz-tips h5 { margin: 0; display: flex; align-items: center; gap: 7px; font: 700 11px/1 system-ui, sans-serif; letter-spacing: .14em; text-transform: uppercase; color: #8a6a14; }
  .pz-tips ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 7px; }
  .pz-tips li { position: relative; padding-left: 16px; font-size: 12.5px; line-height: 1.45; color: #5d4a12; }
  .pz-tips li::before { content: ""; position: absolute; left: 0; top: .5em; width: 6px; height: 6px; border-radius: 50%; background: #e0b73f; }

  /* Foto de referencia */
  .pz-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
  .pz-subir { display: grid; place-items: center; min-height: 52px; border-radius: 12px; cursor: pointer; font-size: 13px; font-weight: 600; color: #4f6159; border: 1.5px dashed #c9bb8a; background: #fffaf0; transition: .15s; }
  .pz-subir:hover { border-color: #b08d3c; color: #0b4a2e; }
  .pz-file:focus-visible + .pz-subir { outline: 2px solid #b08d3c; outline-offset: 2px; }
  .pz-prev { display: flex; align-items: center; gap: 14px; padding: 10px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; }
  .pz-prev img { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; }
  .pz-prev button { padding: 8px 14px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12.5px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; }
  .pz-prev button:hover { border-color: #b08d3c; }

  .pz-btn { min-height: 50px; border: 0; border-radius: 99px; cursor: pointer; font: 800 12px/1 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #1c1608;
    background: linear-gradient(135deg, #f0d680, #c9a548 55%, #b08d3c); box-shadow: 0 8px 20px rgba(176,141,60,.35); }
  .pz-btn:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
  .pz-error { text-align: center; font-size: 12.5px; font-weight: 600; color: #a3261c; }
  .pz-ok { display: grid; gap: 4px; padding: 14px 16px; border-radius: 14px; text-align: center; font-size: 13px; line-height: 1.5; color: #14201a; background: #eef6f0; border: 1px solid #b9d6c3; }
  .pz-ok b { font-family: var(--serif, Georgia, serif); font-size: 17px; font-weight: 500; color: #0b4a2e; }
  .pz-ok strong { color: #0b4a2e; letter-spacing: .06em; }
  .pz-btn:focus-visible, .pz-chips button:focus-visible, .pz-prev button:focus-visible { outline: 2px solid #b08d3c; outline-offset: 2px; }

  @media (max-width: 960px) {
    .pz-in { grid-template-columns: 1fr; gap: 28px; }
  }
  @media (max-width: 600px) {
    .pz { padding: 44px 0; }
    .pz-in { padding: 0 16px; }
    .pz-izq > p { margin-bottom: 18px; font-size: 13.5px; line-height: 1.55; }
    .pz-pasos-w { margin-bottom: 18px; }
    .pz-serv { gap: 8px; }
    .pz-serv li { padding: 7px 12px; font-size: 11.5px; }
    .pz-form { padding: 16px 18px; }
    .pz-form h4 { font-size: 22px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pz-cuerpo, .pz-int, .pz-chev, .pz-barra i { transition: none; }
  }
`;