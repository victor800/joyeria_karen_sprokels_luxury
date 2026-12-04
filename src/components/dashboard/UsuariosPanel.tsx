// 📁 RUTA: src/components/dashboard/UsuariosPanel.tsx   (ARCHIVO NUEVO)
'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { DESC_ROL, ROLES, esRol } from '@/lib/roles';
import type { Usuario } from '@/lib/usuarios';
import './pedidos-tabla.css';
import './usuarios.css';

type Resultado = { ok: boolean; error?: string };

type Props = {
  usuarios: Usuario[];
  /** Correos definidos en Vercel (siempre pueden entrar, no se editan) */
  principales: string[];
  aviso?: string;
  onCrear: (datos: Record<string, string>) => Promise<Resultado>;
  onRol: (correo: string, rol: string) => Promise<Resultado>;
  onEstado: (correo: string, activo: boolean) => Promise<Resultado>;
  onEliminar: (correo: string) => Promise<Resultado>;
};

const IcoBorrar = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
  </svg>
);

const fecha = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' });
};
const inicial = (u: { nombre?: string; correo: string }) => (u.nombre || u.correo).trim().charAt(0).toUpperCase() || '?';

export default function UsuariosPanel({ usuarios, principales, aviso, onCrear, onRol, onEstado, onEliminar }: Props) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState(false);
  const [rolNuevo, setRolNuevo] = useState<string>(ROLES[1]);
  const [borrar, setBorrar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  const hayModal = nuevo || !!borrar;
  const activos = usuarios.filter((u) => u.activo).length + principales.length;
  const ultimo = usuarios.map((u) => u.ultimoAcceso).filter(Boolean).sort().pop() ?? '';
  const filaBorrar = usuarios.find((u) => u.correo === borrar);

  useEffect(() => {
    if (!hayModal) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || ocupado) return;
      if (borrar) setBorrar(null);
      else setNuevo(false);
    };
    window.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [hayModal, borrar, ocupado]);

  /** Ejecuta una acción, muestra el error si falla y refresca la lista */
  function correr(fn: () => Promise<Resultado>, alExito?: () => void) {
    setError(null);
    iniciar(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          alExito?.();
          router.refresh();
        } else setError(r.error ?? 'No se pudo completar la acción.');
      } catch {
        setError('No se pudo completar la acción. Intenta de nuevo.');
      }
    });
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v)]));
    correr(() => onCrear(datos), () => setNuevo(false));
  }

  return (
    <main className="d-cont simple pt">
      <div className="d-cab">
        <div>
          <h1>Usuarios y roles</h1>
          <p>Quién puede iniciar sesión con su cuenta de Google y qué rol tiene.</p>
        </div>
      </div>

      {aviso && <p className="d-aviso" role="alert">{aviso}</p>}

      <div className="us-kpis">
        <div className="us-kpi"><span>Usuarios activos</span><b>{activos}</b></div>
        <div className="us-kpi"><span>Roles</span><b>{ROLES.length}</b></div>
        <div className="us-kpi"><span>Último acceso</span><b className="chico">{fecha(ultimo)}</b></div>
      </div>

      <div className="pt-filtros" style={{ margin: '0 0 12px' }}>
        <div className="pt-acciones">
          <button type="button" className="pt-btn dorado" onClick={() => { setError(null); setRolNuevo(ROLES[1]); setNuevo(true); }}>
            + Nuevo usuario
          </button>
        </div>
      </div>

      {error && !hayModal && <p className="pt-error" style={{ margin: '0 0 12px' }} role="alert">{error}</p>}

      <div className="pt-card">
        <table className="pt-tabla">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>Último acceso</th>
              <th>Estado</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {/* Principales (Vercel): siempre activos y sin acciones */}
            {principales.map((c) => (
              <tr key={`v-${c}`}>
                <td data-label="Usuario">
                  <div className="us-user">
                    <span className="us-av fijo">{c.charAt(0).toUpperCase()}</span>
                    <div><div className="us-nom">Administrador principal <span className="us-tag">Vercel</span></div><div className="us-cor">{c}</div></div>
                  </div>
                </td>
                <td data-label="Rol"><span className="pt-fuerte">Administrador</span></td>
                <td data-label="Último acceso"><span className="pt-sec">—</span></td>
                <td data-label="Estado"><span className="pt-estado" data-t="verde">Activo</span></td>
                <td className="pt-celda-acc"><span className="pt-sec">Definido en Vercel</span></td>
              </tr>
            ))}

            {usuarios.map((u) => (
              <tr key={u.correo}>
                <td data-label="Usuario">
                  <div className="us-user">
                    <span className="us-av">{inicial(u)}</span>
                    <div><div className="us-nom">{u.nombre || u.correo.split('@')[0]}</div><div className="us-cor">{u.correo}</div></div>
                  </div>
                </td>
                <td data-label="Rol">
                  <select
                    className="pt-input us-rol"
                    aria-label={`Rol de ${u.correo}`}
                    value={esRol(u.rol) ? u.rol : ''}
                    disabled={ocupado}
                    onChange={(e) => correr(() => onRol(u.correo, e.target.value))}
                  >
                    {!esRol(u.rol) && <option value="" disabled>{u.rol}</option>}
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
                <td data-label="Último acceso"><span className="pt-sec">{fecha(u.ultimoAcceso)}</span></td>
                <td data-label="Estado">
                  <span className="pt-estado" data-t={u.activo ? 'verde' : 'gris'}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                </td>
                <td className="pt-celda-acc">
                  <div className="pt-fila-acc">
                    <button type="button" className="pt-ico pt-ver" disabled={ocupado} onClick={() => correr(() => onEstado(u.correo, !u.activo))}>
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" className="pt-ico del" aria-label={`Eliminar a ${u.correo}`} title="Eliminar" onClick={() => { setError(null); setBorrar(u.correo); }}>
                      <IcoBorrar />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {usuarios.length === 0 && principales.length === 0 && (
              <tr>
                <td colSpan={5} className="pt-vacio">
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
                    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
                  </svg>
                  <p>Aún no hay usuarios.<br />Agrega el primero con “Nuevo usuario”.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="pt-nota">
        Quien esté <b>Activo</b> puede entrar con “Continuar con Google” usando ese correo. Al desactivarlo pierde el acceso en menos de un minuto, sin borrarlo.
      </p>

      {/* ───────── Modal: nuevo usuario ───────── */}
      {nuevo && (
        <div className="pt-fondo" onClick={() => !ocupado && setNuevo(false)}>
          <form className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="us-nuevo-t" onClick={(e) => e.stopPropagation()} onSubmit={enviar}>
            <div className="pt-modal-cab">
              <h3 id="us-nuevo-t">Nuevo usuario</h3>
              <button type="button" className="pt-cerrar" onClick={() => setNuevo(false)} disabled={ocupado} aria-label="Cerrar">×</button>
            </div>
            <p className="pt-modal-sub">Se guarda en la hoja Configuración y queda autorizado para iniciar sesión.</p>

            <div className="pt-form">
              <div className="completo">
                <label htmlFor="us-correo">Correo de Google *</label>
                <input id="us-correo" name="correo" type="email" required autoFocus placeholder="persona@gmail.com" autoComplete="off" inputMode="email" />
              </div>
              <div>
                <label htmlFor="us-rol">Rol *</label>
                <select id="us-rol" name="rol" value={rolNuevo} onChange={(e) => setRolNuevo(e.target.value)}>
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="us-nombre">Nombre (opcional)</label>
                <input id="us-nombre" name="nombre" type="text" maxLength={80} placeholder="Para reconocerlo en la lista" autoComplete="off" />
              </div>
              {esRol(rolNuevo) && <p className="us-hint completo" style={{ gridColumn: '1 / -1' }}>{DESC_ROL[rolNuevo]}</p>}
            </div>

            {error && <p className="pt-error" role="alert">{error}</p>}

            <div className="pt-modal-pie">
              <button type="button" className="pt-btn linea" onClick={() => setNuevo(false)} disabled={ocupado}>Cancelar</button>
              <button type="submit" className="pt-btn dorado" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Autorizar usuario'}</button>
            </div>
          </form>
        </div>
      )}

      {/* ───────── Modal: confirmar eliminación ───────── */}
      {filaBorrar && (
        <div className="pt-fondo" onClick={() => !ocupado && setBorrar(null)}>
          <div className="pt-modal chico" role="alertdialog" aria-modal="true" aria-labelledby="us-del-t" onClick={(e) => e.stopPropagation()}>
            <div className="pt-modal-cab"><h3 id="us-del-t">¿Eliminar a {filaBorrar.nombre || filaBorrar.correo}?</h3></div>
            <p className="pt-modal-sub" style={{ paddingBottom: 14 }}>
              {filaBorrar.correo} dejará de poder iniciar sesión y se borrará de la hoja. Si solo quieres quitarle el acceso por un tiempo, usa “Desactivar”.
            </p>
            {error && <p className="pt-error" role="alert">{error}</p>}
            <div className="pt-modal-pie">
              <button type="button" className="pt-btn linea" onClick={() => setBorrar(null)} disabled={ocupado}>Cancelar</button>
              <button type="button" className="pt-btn peligro" disabled={ocupado} onClick={() => correr(() => onEliminar(filaBorrar.correo), () => setBorrar(null))}>
                {ocupado ? 'Eliminando…' : 'Eliminar usuario'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}