// 📁 RUTA: src/components/ticket/QrTienda.tsx   (ARCHIVO NUEVO)
// Bloque del QR que lleva a la tienda, para el pie de cualquier ticket (pedidos, compras, apartados).
// Úsalo en JSX:            {tienda?.qr && <QrTienda tienda={tienda} />}
// O en tickets armados como texto HTML (window.open / iframe):   ${qrTiendaHtml(tienda)}
import type { TiendaTicket } from '@/types/proveedor';

const limpiarUrl = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

export default function QrTienda({ tienda, texto = 'Escanea y visita nuestra tienda', tam = 120 }: {
  tienda: Pick<TiendaTicket, 'qr' | 'url'>;
  texto?: string;
  tam?: number;
}) {
  if (!tienda.qr) return null;
  return (
    <div
      className="ticket-qr"
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
        marginTop: 10, paddingTop: 10, borderTop: '1px dashed #000',
        breakInside: 'avoid', pageBreakInside: 'avoid', textAlign: 'center',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={tienda.qr}
        alt="QR de la tienda"
        width={tam}
        height={tam}
        style={{ width: tam, height: tam, imageRendering: 'pixelated', display: 'block' }}
      />
      <b style={{ fontSize: 11, letterSpacing: '.02em' }}>{texto}</b>
      {tienda.url && <small style={{ fontSize: 9, wordBreak: 'break-all', lineHeight: 1.2 }}>{limpiarUrl(tienda.url)}</small>}
    </div>
  );
}

/** Misma pieza como texto HTML, para tickets que se imprimen desde un string. */
export function qrTiendaHtml(tienda: Pick<TiendaTicket, 'qr' | 'url'> | null | undefined, texto = 'Escanea y visita nuestra tienda', tam = 120): string {
  if (!tienda?.qr) return '';
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
  return `
<div style="display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:10px;padding-top:10px;border-top:1px dashed #000;page-break-inside:avoid;break-inside:avoid;text-align:center">
  <img src="${tienda.qr}" alt="QR de la tienda" width="${tam}" height="${tam}" style="width:${tam}px;height:${tam}px;image-rendering:pixelated;display:block" />
  <b style="font-size:11px">${esc(texto)}</b>
  ${tienda.url ? `<small style="font-size:9px;word-break:break-all">${esc(limpiarUrl(tienda.url))}</small>` : ''}
</div>`;
}