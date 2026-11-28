// 📁 RUTA: src/app/t/[slug]/TallerReparacionForm.tsx
'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/* ═══════════════════════════════════════════════════════════
   TALLER DE REPARACIÓN
   Guarda la solicitud en la hoja "Personalizados" vía /api/personalizados
   con clase "taller" → id TAL-xxxxxxxx. Aparece en el panel con su filtro.
   ═══════════════════════════════════════════════════════════ */

const SERVICIOS = [
  { id: 'soldadura', nombre: 'Soldadura de cadena o argolla', desde: 25000 },
  { id: 'broche', nombre: 'Cambio de broche o cierre', desde: 30000 },
  { id: 'limpieza', nombre: 'Limpieza y pulido', desde: 20000 },
  { id: 'talla', nombre: 'Ajuste de talla (anillos)', desde: 35000 },
  { id: 'bano', nombre: 'Baño de oro o rodio', desde: 60000 },
  { id: 'engaste', nombre: 'Engaste / cambio de piedra', desde: 40000 },
  { id: 'reenhebrado', nombre: 'Reenhebrado de manilla', desde: 35000 },
  { id: 'otro', nombre: 'Otro (te lo revisamos)', desde: 0 },
];

const MAX_FOTO = 4 * 1024 * 1024; // 4 MB
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

const cop = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;

const soloCelular = (t: string) => {
  let d = t.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  return d;
};

/* ── Acordeón (mismo diseño que el resto de la tienda) ── */
function Seccion({ id, titulo, resumen, abierta, onToggle, children, tema = 'oscuro', alerta = false, fijaEscritorio = false }: {
  id: string; titulo: string; resumen: ReactNode; abierta: boolean; onToggle: (id: string) => void; children: ReactNode;
  tema?: 'oscuro' | 'claro'; alerta?: boolean; fijaEscritorio?: boolean;
}) {
  return (
    <div className={`mm-ac mm-ac--${tema}`} data-open={abierta} data-alerta={alerta} data-fija={fijaEscritorio}>
      <button type="button" className="mm-ac-h" aria-expanded={abierta} aria-controls={`mm-ac-${id}`} onClick={() => onToggle(id)}>
        <span className="mm-ac-t">{titulo}</span>
        <span className="mm-ac-r">{resumen}</span>
        <svg className="mm-ac-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className="mm-ac-b" id={`mm-ac-${id}`} role="region" aria-label={titulo}>
        <div className="mm-ac-in">
          <div className="mm-ac-pad">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function TallerReparacionForm({ slug }: { slug: string }) {
  const [sel, setSel] = useState<string[]>([]);
  const [nombre, setNombre] = useState('');
  const [tel, setTel] = useState('');
  const [pieza, setPieza] = useState('');
  const [entrega, setEntrega] = useState<'tienda' | 'envio'>('tienda');
  const [direccion, setDireccion] = useState('');
  const [notas, setNotas] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [errFoto, setErrFoto] = useState('');
  const [intento, setIntento] = useState(false);
  const [abierta, setAbierta] = useState<string | null>('pieza');
  const [comoAbierto, setComoAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falla, setFalla] = useState('');
  const [recibido, setRecibido] = useState<{ folio: string; tel: string; nombre: string } | null>(null);
  const inputFoto = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLFormElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const alternar = (id: string) => setAbierta((a) => (a === id ? null : id));
  const abrir = (id: string) => setAbierta(id);
  const alternarServicio = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const errores = {
    pieza: pieza.trim().length < 5 ? 'Cuéntanos qué pieza es y qué le pasó' : '',
    servicios: sel.length === 0 ? 'Elige al menos un servicio' : '',
    nombre: nombre.trim().length < 5 || nombre.trim().split(/\s+/).length < 2 ? 'Escribe tu nombre y apellido' : '',
    tel: /^3\d{9}$/.test(soloCelular(tel)) ? '' : 'Celular de 10 dígitos. Ej: 3001234567',
    direccion: entrega === 'envio' && direccion.trim().length < 6 ? 'Escribe la dirección y la ciudad' : '',
  };
  const valido = !Object.values(errores).some(Boolean);
  const desde = SERVICIOS.filter((s) => sel.includes(s.id)).reduce((a, s) => a + s.desde, 0);

  const errPieza = intento && (!!errores.pieza || !!errFoto);
  const errServ = intento && !!errores.servicios;
  const errDatos = intento && (!!errores.nombre || !!errores.tel);
  const errEntrega = intento && !!errores.direccion;

  function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setErrFoto('');
    if (preview) URL.revokeObjectURL(preview);
    if (!file) { setFoto(null); setPreview(''); return; }
    if (!TIPOS_FOTO.includes(file.type)) {
      setErrFoto('La foto debe ser JPG, PNG o WEBP.');
      e.target.value = ''; setFoto(null); setPreview('');
      return;
    }
    if (file.size > MAX_FOTO) {
      setErrFoto('La foto pesa más de 4 MB. Elige una más liviana.');
      e.target.value = ''; setFoto(null); setPreview('');
      return;
    }
    setFoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function quitarFoto() {
    if (preview) URL.revokeObjectURL(preview);
    setFoto(null); setPreview(''); setErrFoto('');
    if (inputFoto.current) inputFoto.current.value = '';
  }

  function limpiar() {
    setSel([]); setNombre(''); setTel(''); setPieza(''); setEntrega('tienda'); setDireccion(''); setNotas('');
    quitarFoto(); setIntento(false); setFalla(''); setAbierta('pieza'); setRecibido(null);
  }

  async function enviar() {
    if (enviando) return;
    setIntento(true);
    setFalla('');
    if (!valido) {
      const primera = errores.pieza ? 'pieza' : errores.servicios ? 'servicios' : errores.nombre || errores.tel ? 'datos' : 'entrega';
      setAbierta(primera);
      requestAnimationFrame(() => {
        document.getElementById(`mm-ac-${primera}`)?.closest('.mm-ac')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    setEnviando(true);
    try {
      const servicios = SERVICIOS.filter((s) => sel.includes(s.id)).map((s) => s.nombre);
      const extra = [
        notas.trim(),
        desde > 0 ? `Valor de referencia: desde ${cop(desde)}` : '',
      ].filter(Boolean).join('\n');

      const fd = new FormData();
      fd.append('tienda', slug);
      fd.append('clase', 'taller');
      fd.append('nombre', nombre.trim());
      fd.append('telefono', soloCelular(tel));
      fd.append('tipo', servicios.join(' · '));
      fd.append('idea', pieza.trim());
      fd.append('notas', extra);
      fd.append('modoEntrega', entrega);
      fd.append('direccion', entrega === 'envio' ? direccion.trim() : '');
      if (foto) fd.append('foto', foto);

      const r = await fetch('/api/personalizados', { method: 'POST', body: fd });
      const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string; detalle?: string };
      if (!r.ok) {
        if (j.detalle) console.error('[taller]', j.detalle);
        throw new Error(j.error || 'No pudimos enviar tu solicitud.');
      }

      setRecibido({ folio: String(j.id ?? '').toUpperCase(), tel: soloCelular(tel), nombre: nombre.trim().split(/\s+/)[0] });
      requestAnimationFrame(() => caja.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } catch (err) {
      setFalla(err instanceof Error ? err.message : 'No pudimos enviar tu solicitud. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  const e = (k: keyof typeof errores) => (intento && errores[k] ? <small className="tr-err" role="alert">{errores[k]}</small> : null);
  const sig = (id: string, texto = 'Continuar') => (
    <button type="button" className="tr-next" onClick={() => abrir(id)}>{texto}</button>
  );

  const nombreCorto = nombre.trim().split(/\s+/)[0];
  const resDatos = errDatos
    ? 'Revisa tus datos'
    : nombreCorto && /^3\d{9}$/.test(soloCelular(tel)) ? `${nombreCorto} · ${soloCelular(tel)}` : 'Nombre y celular';
  const resPieza = errPieza ? 'Cuéntanos qué le pasó' : (pieza.trim() || 'Cuéntanos qué le pasó') + (foto ? ' · 📷' : '');

  return (
    <>
      <style>{CSS_ACC + CSS_TALLER}</style>
      <div className="tr">
        <div className="tr-info">
          <div>
            <h3 className="tr-tit">Taller de reparación</h3>
            <p className="tr-sub">Devolvemos la vida a tus joyas. Diagnóstico sin costo y precio confirmado antes de empezar.</p>
          </div>

          <Seccion id="como" titulo="¿Cómo funciona?" resumen="3 pasos" abierta={comoAbierto} onToggle={() => setComoAbierto((x) => !x)} fijaEscritorio>
            <ol className="tr-pasos">
              <li><i>1</i><div><b>Cuéntanos</b><span>Elige el servicio, describe la pieza y adjunta una foto.</span></div></li>
              <li><i>2</i><div><b>Diagnóstico gratis</b><span>La revisamos y te damos el valor final.</span></div></li>
              <li><i>3</i><div><b>Reparamos</b><span>Te avisamos por WhatsApp cuando esté lista.</span></div></li>
            </ol>
            <p className="tr-foto">Tip: una foto de la pieza nos ayuda a cotizar más rápido.</p>
          </Seccion>
        </div>

        {recibido ? (
          <form className="tr-form" ref={caja} onSubmit={(ev) => ev.preventDefault()}>
            <div className="tr-ok" role="status">
              <span className="tr-ok-ico" aria-hidden>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              </span>
              <h4>¡Solicitud recibida{recibido.nombre ? `, ${recibido.nombre}` : ''}!</h4>
              <p>Tu número de solicitud es <b>{recibido.folio}</b>.</p>
              <p>Revisamos tu pieza y te contactamos al <b>{recibido.tel}</b> con el diagnóstico y el valor final.</p>
            </div>
            <button type="button" className="tr-next tr-nueva" onClick={limpiar}>Hacer otra solicitud</button>
          </form>
        ) : (
          <form className="tr-form" ref={caja} noValidate onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
            <div className="tr-acs">
              {/* ── Tu pieza (+ foto) ── */}
              <Seccion id="pieza" tema="claro" alerta={errPieza} titulo="Tu pieza" resumen={resPieza}
                abierta={abierta === 'pieza'} onToggle={alternar}>
                <div className="tr-c">
                  <label htmlFor="tr-pieza">¿Qué pieza es y qué le pasó?</label>
                  <textarea id="tr-pieza" rows={3} maxLength={300} value={pieza} placeholder="Ej: Cadena de 50 cm, se rompió cerca del broche"
                    aria-invalid={intento && !!errores.pieza} onChange={(x) => setPieza(x.target.value)} />
                  {e('pieza')}
                </div>
                <div className="tr-c">
                  <span className="tr-lbl">Foto de la pieza <em>(opcional)</em></span>
                  <input ref={inputFoto} id="tr-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} className="tr-file" />
                  {!preview ? (
                    <label htmlFor="tr-foto" className="tr-subir">
                      Adjuntar una foto
                      <small>JPG, PNG o WEBP · máx. 4 MB</small>
                    </label>
                  ) : (
                    <div className="tr-prev">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preview} alt="Foto de la pieza" />
                      <span>{foto?.name}</span>
                      <button type="button" onClick={quitarFoto}>Quitar</button>
                    </div>
                  )}
                  {errFoto && <small className="tr-err" role="alert">{errFoto}</small>}
                </div>
                {sig('servicios')}
              </Seccion>

              <Seccion id="servicios" tema="claro" alerta={errServ} titulo="Servicio"
                resumen={errServ ? 'Elige al menos uno' : sel.length ? `${sel.length} ${sel.length === 1 ? 'elegido' : 'elegidos'}` : 'Elige uno o más'}
                abierta={abierta === 'servicios'} onToggle={alternar}>
                <div className="tr-serv">
                  {SERVICIOS.map((s) => (
                    <button key={s.id} type="button" data-on={sel.includes(s.id)} aria-pressed={sel.includes(s.id)} onClick={() => alternarServicio(s.id)}>
                      <span>{s.nombre}</span>
                      <em>{s.desde > 0 ? `desde ${cop(s.desde)}` : 'A cotizar'}</em>
                    </button>
                  ))}
                </div>
                {e('servicios')}
                {sig('datos')}
              </Seccion>

              <Seccion id="datos" tema="claro" alerta={errDatos} titulo="Tus datos" resumen={resDatos}
                abierta={abierta === 'datos'} onToggle={alternar}>
                <div className="tr-dos">
                  <div className="tr-c">
                    <label htmlFor="tr-nombre">Nombre y apellido</label>
                    <input id="tr-nombre" value={nombre} autoComplete="name" placeholder="Ej: María Gómez" maxLength={80}
                      aria-invalid={intento && !!errores.nombre} onChange={(x) => setNombre(x.target.value)} />
                    {e('nombre')}
                  </div>
                  <div className="tr-c">
                    <label htmlFor="tr-tel">Celular / WhatsApp</label>
                    <input id="tr-tel" value={tel} inputMode="tel" autoComplete="tel" placeholder="3001234567" maxLength={20}
                      aria-invalid={intento && !!errores.tel} onChange={(x) => setTel(x.target.value)} />
                    {e('tel')}
                  </div>
                </div>
                {sig('entrega')}
              </Seccion>

              <Seccion id="entrega" tema="claro" alerta={errEntrega} titulo="Entrega"
                resumen={errEntrega ? 'Falta la dirección' : entrega === 'tienda' ? 'La llevo a la tienda' : 'La envío'}
                abierta={abierta === 'entrega'} onToggle={alternar}>
                <div className="tr-ent" role="group" aria-label="Entrega de la pieza">
                  <button type="button" className={entrega === 'tienda' ? 'on' : ''} onClick={() => setEntrega('tienda')}>La llevo a la tienda</button>
                  <button type="button" className={entrega === 'envio' ? 'on' : ''} onClick={() => setEntrega('envio')}>Prefiero enviarla</button>
                </div>
                {entrega === 'envio' && (
                  <div className="tr-c">
                    <label htmlFor="tr-dir">Dirección y ciudad (para coordinar la devolución)</label>
                    <input id="tr-dir" value={direccion} autoComplete="street-address" maxLength={160} placeholder="Ej: Cra 50 #45-20, Medellín"
                      aria-invalid={intento && !!errores.direccion} onChange={(x) => setDireccion(x.target.value)} />
                    {e('direccion')}
                  </div>
                )}
              </Seccion>

              <Seccion id="notas" tema="claro" titulo="Notas" resumen={notas.trim() ? 'Agregadas' : 'Opcional'}
                abierta={abierta === 'notas'} onToggle={alternar}>
                <div className="tr-c">
                  <label htmlFor="tr-notas">Urgencia, material, recuerdo especial…</label>
                  <textarea id="tr-notas" rows={2} maxLength={200} value={notas} placeholder="Cuéntanos lo que quieras que sepamos"
                    onChange={(x) => setNotas(x.target.value)} />
                </div>
              </Seccion>
            </div>

            <div className="tr-pie">
              {desde > 0 && <p className="tr-desde">Valor de referencia: <b>desde {cop(desde)}</b></p>}
              {falla && <p className="tr-falla" role="alert">{falla}</p>}
              <button type="submit" className="tr-send" disabled={enviando}>
                {enviando ? 'Enviando…' : 'Solicitar cotización'}
              </button>
              <p className="tr-nota">El valor final se confirma después del diagnóstico. Te contactamos por WhatsApp.</p>
            </div>
          </form>
        )}
      </div>
    </>
  );
}

const CSS_ACC = `
.mm-ac { border: 1px solid rgba(255,255,255,.1); border-radius: 14px; background: #101c16; overflow: hidden; transition: border-color .2s; }
.mm-ac[data-open="true"] { border-color: rgba(224,183,63,.4); }
.mm-ac-h { width: 100%; display: flex; align-items: center; gap: 12px; padding: 14px; border: 0; background: none; cursor: pointer; color: #ece7d4; text-align: left; font: inherit; min-height: 52px; }
.mm-ac-h:hover { background: rgba(255,255,255,.03); }
.mm-ac-h:focus-visible { outline: 2px solid #e0b73f; outline-offset: -2px; }
.mm-ac-t { flex: 0 0 auto; font: 700 10.5px/1 system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #e0b73f; }
.mm-ac-r { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: flex-end; gap: 7px; font-size: 12.5px; color: #b9b9aa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mm-ac-chev { flex: 0 0 auto; color: #e0b73f; transition: transform .25s ease; }
.mm-ac[data-open="true"] .mm-ac-chev { transform: rotate(180deg); }
.mm-ac-b { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .28s ease; }
.mm-ac[data-open="true"] .mm-ac-b { grid-template-rows: 1fr; }
.mm-ac-in { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear .28s; }
.mm-ac[data-open="true"] .mm-ac-in { visibility: visible; transition-delay: 0s; }
.mm-ac-pad { padding: 2px 14px 14px; display: grid; gap: 12px; }
.mm-ac--claro { border-color: #e6e2d6; background: #fff; }
.mm-ac--claro[data-open="true"] { border-color: var(--v); box-shadow: 0 0 0 3px rgba(11,74,46,.07); }
.mm-ac--claro .mm-ac-h { color: var(--tx); }
.mm-ac--claro .mm-ac-h:hover { background: rgba(11,74,46,.04); }
.mm-ac--claro .mm-ac-h:focus-visible { outline-color: var(--v); }
.mm-ac--claro .mm-ac-t { color: var(--o); }
.mm-ac--claro .mm-ac-r { color: #6b7a72; }
.mm-ac--claro .mm-ac-chev { color: var(--o); }
.mm-ac[data-alerta="true"] { border-color: #c4453c; }
.mm-ac[data-alerta="true"] .mm-ac-r { color: #b3372f; font-weight: 600; }
@media (min-width: 861px) {
  .mm-ac[data-fija="true"] { border: 0; background: none; box-shadow: none; overflow: visible; }
  .mm-ac[data-fija="true"] .mm-ac-h { display: none; }
  .mm-ac[data-fija="true"] .mm-ac-b { grid-template-rows: 1fr; transition: none; }
  .mm-ac[data-fija="true"] .mm-ac-in { visibility: visible; overflow: visible; transition: none; }
  .mm-ac[data-fija="true"] .mm-ac-pad { padding: 0; }
}
@media (prefers-reduced-motion: reduce) { .mm-ac-b, .mm-ac-chev, .mm-ac-in { transition: none; } }
`;

const CSS_TALLER = `
.tr { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: 22px; align-items: start; }
.tr-info { background: #0c1511; color: #ece7d4; border: 1px solid rgba(224,183,63,.2); border-radius: 20px; padding: 22px 20px; display: grid; gap: 14px; position: sticky; top: 76px; }
.tr-tit { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 28px; color: #f4efdc; }
.tr-sub { margin: 6px 0 0; font-size: 14px; line-height: 1.55; color: #b9b9aa; }
.tr-pasos { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 14px; }
.tr-pasos li { display: grid; grid-template-columns: 30px 1fr; gap: 12px; align-items: start; }
.tr-pasos i { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 700; font-size: 13px; background: #e0b73f; color: #1a1405; }
.tr-pasos b { display: block; font-size: 14px; color: #f4efdc; }
.tr-pasos span { display: block; font-size: 13px; line-height: 1.45; color: #b9b9aa; }
.tr-foto { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 12.5px; line-height: 1.5; color: #e9c552; background: rgba(224,183,63,.08); border: 1px dashed rgba(224,183,63,.4); }

.tr-form { background: #fff; border: 1px solid #e6e2d6; border-radius: 20px; padding: 16px 14px; display: grid; gap: 16px; color: var(--tx); }
.tr-acs { display: grid; gap: 8px; }
.tr-serv { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.tr-serv button { text-align: left; display: grid; gap: 3px; padding: 11px 12px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; cursor: pointer; font: inherit; color: var(--tx); }
.tr-serv button span { font-size: 13px; font-weight: 600; line-height: 1.25; }
.tr-serv button em { font-style: normal; font-size: 11.5px; color: #8a7a3e; }
.tr-serv button[data-on="true"] { border-color: var(--v); background: #f1f6f2; box-shadow: 0 0 0 2px rgba(11,74,46,.12); }
.tr-c { position: relative; display: flex; flex-direction: column; gap: 6px; }
.tr-c label, .tr-lbl { font-size: 12px; font-weight: 600; letter-spacing: .03em; color: #4f6159; }
.tr-lbl em { font-style: normal; font-weight: 400; color: #8a958f; }
.tr-c input:not([type="file"]), .tr-c textarea { width: 100%; padding: 11px 13px; border-radius: 11px; border: 1px solid #ddd5bd; background: #fff; font: inherit; font-size: 16px; color: var(--tx); outline: none; resize: vertical; }
.tr-c input:not([type="file"]):focus, .tr-c textarea:focus { border-color: var(--v); box-shadow: 0 0 0 3px rgba(11,74,46,.1); }
.tr-c input[aria-invalid="true"], .tr-c textarea[aria-invalid="true"] { border-color: #c4453c; }
.tr-err { font-size: 12px; color: #b3372f; }
.tr-dos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.tr-ent { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: #f1ece0; }
.tr-ent button { padding: 11px 6px; border: 0; border-radius: 9px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; background: transparent; color: #5d6f68; }
.tr-ent button.on { background: var(--v); color: #f3e2a6; }
.tr-next { justify-self: end; border: 0; border-radius: 9px; padding: 9px 16px; cursor: pointer; font: 700 13px/1 system-ui, sans-serif; background: #f1f6f2; color: var(--v); }
.tr-next:hover { background: #e3eee6; }

/* Foto */
.tr-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
.tr-subir { display: grid; place-items: center; gap: 2px; min-height: 58px; padding: 10px; border-radius: 12px; cursor: pointer; text-align: center; font-size: 13px !important; font-weight: 600; color: #4f6159; border: 1.5px dashed #c9bb8a; background: #fffaf0; transition: .15s; }
.tr-subir small { font-size: 11.5px; font-weight: 400; color: #8a958f; }
.tr-subir:hover { border-color: #b08d3c; color: var(--v); }
.tr-file:focus-visible + .tr-subir { outline: 2px solid #b08d3c; outline-offset: 2px; }
.tr-prev { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; border: 1px solid #ddd5bd; background: #fff; }
.tr-prev img { width: 56px; height: 56px; object-fit: cover; border-radius: 9px; flex: 0 0 auto; }
.tr-prev span { flex: 1; min-width: 0; font-size: 12.5px; color: #4f6159; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tr-prev button { padding: 7px 12px; border-radius: 99px; cursor: pointer; font: inherit; font-size: 12px; color: #4f6159; background: #fff; border: 1px solid #ddd5bd; }
.tr-prev button:hover { border-color: #b08d3c; }

.tr-pie { display: grid; gap: 10px; }
.tr-desde { margin: 0; font-size: 13px; color: #55645b; text-align: center; }
.tr-desde b { color: var(--v); }
.tr-falla { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; text-align: center; color: #a3261c; background: rgba(163,38,28,.08); border: 1px solid rgba(163,38,28,.3); }
.tr-send { width: 100%; min-height: 52px; border: 0; border-radius: 10px; cursor: pointer; font: 700 14px/1 system-ui, sans-serif; background: linear-gradient(135deg, #f0d680, #e0b73f 55%, #b08d3c); color: #1a1405; }
.tr-send:disabled { opacity: .6; cursor: progress; }
.tr-nota { margin: 0; font-size: 12px; color: #6b7a72; text-align: center; }

/* Confirmación */
.tr-ok { display: grid; justify-items: center; gap: 8px; padding: 26px 16px 10px; text-align: center; }
.tr-ok-ico { width: 60px; height: 60px; display: grid; place-items: center; border-radius: 50%; color: #1a1405; background: linear-gradient(135deg, #f0d680, #e0b73f); box-shadow: 0 0 0 7px rgba(224,183,63,.15); margin-bottom: 6px; }
.tr-ok h4 { margin: 0; font-family: var(--serif), Georgia, serif; font-weight: 500; font-size: 24px; color: var(--v); }
.tr-ok p { margin: 0; font-size: 14px; line-height: 1.55; color: #4f6159; }
.tr-ok b { color: var(--v); letter-spacing: .04em; }
.tr-nueva { justify-self: center; }

@media (max-width: 860px) {
  .tr { grid-template-columns: 1fr; gap: 14px; }
  .tr-info { position: static; padding: 18px 16px; gap: 12px; }
  .tr-tit { font-size: 24px; }
}
@media (max-width: 520px) {
  .tr-serv, .tr-dos { grid-template-columns: 1fr; }
}
`;