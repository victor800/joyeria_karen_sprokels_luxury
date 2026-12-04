// 📁 RUTA: src/components/dashboard/TicketPedido.tsx   (ARCHIVO NUEVO)
'use client';


export type DatosTienda = {
  nombre: string;
  nit?: string;
  telefono?: string;
  direccion?: string;
  horario?: string;
  instagram?: string;
  /** Enlace de la tienda (lo que abre el QR) */
  url: string;
  /** Imagen del QR (data URL) */
  qr: string;
};

export type DatosTicket = {
  numero: string;
  cliente: string;
  telefono: string;
  direccion: string;
  articulos: string[];
  valorPedido: number;
  valorDomicilio: number;
  total: number;
  pago: string;
  estado: string;
  entrega: string;
  domiciliario: string;
};

const cop = (n: number) => `$ ${n.toLocaleString('es-CO')}`;

/** Barras decorativas a partir del número de pedido (no es un código escaneable) */
function Barras({ valor }: { valor: string }) {
  const base = `${valor}#${valor}`;
  const barras: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 52; i++) {
    const w = ((base.charCodeAt(i % base.length) + i * 7) % 3) + 1;
    if (i % 2 === 0) barras.push({ x, w });
    x += w;
  }
  return (
    <svg className="tk-barras" viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" aria-hidden>
      {barras.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={40} fill="#111" />
      ))}
    </svg>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <div className="tk-f">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

export default function TicketPedido({ ticket: t, tienda, onCerrar }: { ticket: DatosTicket; tienda?: DatosTienda; onCerrar: () => void }) {
  const ahora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' });
  const web = tienda?.url.replace(/^https?:\/\//, '').replace(/\/$/, '') ?? '';

  return (
    <div className="tk-fondo" onClick={onCerrar}>
      <div className="tk-caja" role="dialog" aria-modal="true" aria-label={`Ticket del pedido ${t.numero}`} onClick={(e) => e.stopPropagation()}>
        <div className="tk-barra">
          <b>Ticket del pedido {t.numero}</b>
          <button type="button" className="tk-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
        </div>

        <div className="tk-scroll">
          <div className="tk-hoja">
            <div className="tk-papel">
              {/* Datos de la tienda */}
              <h2 className="tk-nom">{tienda?.nombre || 'Tienda'}</h2>
              {tienda?.nit && <p className="tk-c tk-peq">NIT {tienda.nit}</p>}
              {tienda?.direccion && <p className="tk-c tk-peq">{tienda.direccion}</p>}
              {tienda?.telefono && <p className="tk-c tk-peq">Tel. {tienda.telefono}</p>}
              {tienda?.instagram && <p className="tk-c tk-peq">{tienda.instagram}</p>}
              {tienda?.horario && <p className="tk-c tk-peq">{tienda.horario}</p>}

              <Barras valor={t.numero} />
              <p className="tk-c tk-peq">PEDIDO {t.numero}</p>

              <div className="tk-ast" aria-hidden />
              <p className="tk-tit">TICKET DE VENTA</p>
              <div className="tk-ast" aria-hidden />

              <Fila k="Impreso" v={ahora} />
              {t.entrega && <Fila k="Entrega" v={t.entrega} />}
              <Fila k="Estado" v={t.estado} />

              {/* Datos del cliente */}
              <div className="tk-gui" />
              <p className="tk-sec">Cliente</p>
              <Fila k="Nombre" v={t.cliente} />
              {t.telefono && <Fila k="Teléfono" v={t.telefono} />}
              {t.direccion && <Fila k="Dirección" v={t.direccion} />}
              {t.domiciliario && <Fila k="Domiciliario" v={t.domiciliario} />}

              {/* Artículos */}
              <div className="tk-gui" />
              <p className="tk-sec">Artículos</p>
              <ul className="tk-art">
                {t.articulos.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>

              {/* Totales */}
              <div className="tk-gui" />
              <Fila k="Valor del pedido" v={cop(t.valorPedido)} />
              <Fila k="Domicilio" v={cop(t.valorDomicilio)} />
              <div className="tk-tot"><span>TOTAL</span><span>{cop(t.total)}</span></div>
              <Fila k="Pago" v={t.pago || '—'} />

              <div className="tk-ast" aria-hidden />

              {/* QR de la tienda */}
              {tienda?.qr && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="tk-qr" src={tienda.qr} alt="Código QR de la tienda" />
                  <p className="tk-c tk-peq">Escanea y visita nuestra tienda</p>
                  {web && <p className="tk-c tk-peq tk-url">{web}</p>}
                </>
              )}

              <div className="tk-ast" aria-hidden />
              <p className="tk-gr">¡GRACIAS POR TU COMPRA!</p>
              <p className="tk-c tk-peq">Vuelve pronto</p>
            </div>
          </div>
        </div>

        <div className="tk-acc">
          <button type="button" className="tk-btn solid" onClick={() => window.print()}>Imprimir / PDF</button>
          <button type="button" className="tk-btn" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}