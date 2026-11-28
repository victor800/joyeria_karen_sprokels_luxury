// 📁 RUTA: src/app/t/[slug]/PersonalizacionTrabajos.tsx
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

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB
const FORM_VACIO = { nombre: '', telefono: '', tipo: 'Anillo', quilate: '18K', idea: '', presupuesto: '' };

/**
 * slug = identificador de la tienda (el mismo [slug] de la ruta). Se guarda en la columna "tienda"
 * de la hoja para saber a qué joyería pertenece cada encargo.
 */
export default function PersonalizacionTrabajos({ wa, slug, nombre = 'la joyería' }: { wa: string; slug: string; nombre?: string }) {
  const [f, setF] = useState(FORM_VACIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [enviado, setEnviado] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);

  const telOk = f.telefono.replace(/\D/g, '').length >= 10;
  const listo = f.nombre.trim().length >= 2 && f.idea.trim().length >= 8 && telOk;
  const waOk = !!wa && wa !== '#';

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
    if (!listo || !waOk || enviando) return;
    setEnviando(true);
    setError('');
    setEnviado(false);

    // Se abre la pestaña ANTES del await: así Safari/iPhone no bloquea el popup de WhatsApp.
    const ventana = window.open('', '_blank');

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
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'No pudimos enviar tu solicitud.');

      const msg = [
        `Hola, *${nombre}* 👋`,
        `Soy ${f.nombre.trim()} y quiero cotizar una *joya personalizada*:`,
        '',
        `💍 *Joya:* ${f.tipo}`,
        `✨ *Oro:* ${f.quilate}`,
        `📝 *Mi idea:* ${f.idea.trim()}`,
        f.presupuesto.trim() ? `💰 *Presupuesto aproximado:* ${f.presupuesto.trim()}` : '',
        j.foto ? `📷 *Foto de referencia:* ${j.foto}` : '',
        '',
        `🔖 *Solicitud:* ${j.id}`,
        '¡Gracias!',
      ].filter((l, i, a) => l !== '' || (a[i - 1] !== '' && a[i - 1] !== undefined)).join('\n');

      const sep = wa.includes('?') ? '&' : '?';
      const url = `${wa}${sep}text=${encodeURIComponent(msg)}`;

      if (ventana) {
        ventana.opener = null;
        ventana.location.href = url;
      } else {
        window.location.href = url;
      }

      setF(FORM_VACIO);
      quitarFoto();
      setEnviado(true);
    } catch (err) {
      ventana?.close();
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

          {/* Pasos: tarjetas en 2 columnas, colapsable en móvil */}
          <div className="pz-pasos-w">
            <PasosPersonalizado pasos={PASOS} titulo="Cómo lo hacemos" />
          </div>

          <ul className="pz-serv" aria-label="Servicios">
            {SERVICIOS.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>

        <form className="pz-form" onSubmit={enviar}>
          <h4>Cuéntanos tu idea</h4>
          <p className="pz-sub">Te respondemos por WhatsApp con el diseño y la cotización.</p>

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

          <button type="submit" className="pz-btn" disabled={!listo || !waOk || enviando}>
            {enviando ? 'Enviando…' : 'Solicitar cotización'}
          </button>

          {error && <small className="pz-error" role="alert">{error}</small>}
          {enviado && !error && <small className="pz-ok" role="status">¡Listo! Recibimos tu solicitud y te abrimos WhatsApp para continuar.</small>}
          {!listo && !error && <small className="pz-ayuda">Escribe tu nombre, tu WhatsApp (10 dígitos) y cuéntanos tu idea para continuar.</small>}
          {listo && !waOk && <small className="pz-ayuda">La tienda aún no tiene WhatsApp configurado.</small>}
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

  /* Formulario */
  .pz-form { display: flex; flex-direction: column; gap: 16px; padding: 28px; border-radius: 20px; color: #14201a; background: #fffdf8; border: 1px solid #e8dcb4; box-shadow: 0 24px 60px rgba(0,0,0,.4); }
  .pz-form h4 { margin: 0; font-family: var(--serif, Georgia, serif); font-size: 24px; font-weight: 500; color: #0b4a2e; }
  .pz-sub { margin: -8px 0 4px; font-size: 13px; color: #6b7a72; }
  .pz-campo { position: relative; display: flex; flex-direction: column; gap: 7px; margin: 0; }
  .pz-campo > span { font-size: 12px; font-weight: 600; letter-spacing: .04em; color: #4f6159; }
  .pz-campo input:not([type="file"]), .pz-campo textarea { width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; font: inherit; font-size: 16px; color: #14201a; outline: none; resize: vertical; }
  .pz-campo input:not([type="file"]):focus, .pz-campo textarea:focus { border-color: #0b4a2e; box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
  .pz-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pz-chips button { padding: 8px 16px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12.5px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; transition: .15s; }
  .pz-chips button:hover { border-color: #b08d3c; }
  .pz-chips button.on { color: #f3e2a6; background: #0b4a2e; border-color: #0b4a2e; }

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
  .pz-ayuda { text-align: center; font-size: 12px; color: #8a7a3e; }
  .pz-error { text-align: center; font-size: 12.5px; font-weight: 600; color: #a3261c; }
  .pz-ok { text-align: center; font-size: 12.5px; font-weight: 600; color: #0b4a2e; }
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
    .pz-form { padding: 22px 18px; }
  }
`;