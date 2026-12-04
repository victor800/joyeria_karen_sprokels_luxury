// 📁 RUTA: src/app/dashboard/pedidos/page.tsx   (REEMPLAZA TODO EL ARCHIVO — si tu página de pedidos está en otra carpeta, pégalo ahí)
import QRCode from 'qrcode';
import PedidosTabla from '@/components/dashboard/PedidosTabla';
import type { DatosTienda } from '@/components/dashboard/TicketPedido';
import PedidosEnVivo from '@/components/dashboard/PedidosEnVivo';   // pedidos en vivo con sonido
import ReintentarLectura from '@/components/dashboard/ReintentarLectura'; // reintenta solo si la hoja falló
import type { Campo } from '@/lib/campos';
import type { Cel } from '@/lib/datos-dashboard';
import { joyeriaActual } from '@/lib/joyeria';
import { leerConfig, origenSitio, urlTienda } from '@/lib/configuracion';
import { ESTADOS, PAGOS, leerPedidos } from '@/lib/pedidos';
import { domiciliariosAsignables, type OpcionDomiciliario } from '@/lib/domiciliarios-lista';
import { leerSeguro, reintentar } from '@/lib/lectura-segura';
import { crearPedidoAction, editarPedidoAction, eliminarPedidoAction } from './actions';

export const dynamic = 'force-dynamic';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** "https://instagram.com/usuario/" o "usuario" → "@usuario" */
const instagramTxt = (v?: string) => {
  const s = (v || '').trim();
  if (!s) return '';
  const m = s.match(/instagram\.com\/([^/?#]+)/i);
  return '@' + (m ? m[1] : s.replace(/^@/, ''));
};

export default async function Pedidos() {
  let filas: Cel[][] = [];
  let domiciliarios: OpcionDomiciliario[] = [];
  let aviso: string | undefined;
  let leido = false;   // solo se compara la cantidad si la hoja se leyó bien (evita falsas alarmas)
  try {
    // joyeriaActual depende de la sesión: solo se reintenta, no se guarda en caché
    const id = await reintentar(() => joyeriaActual());
    // Reintentos + caché de 5 s + último dato bueno si la hoja falla
    [filas, domiciliarios] = await Promise.all([
      leerSeguro(`pedidos:${id}`, () => leerPedidos(id)),
      leerSeguro(`domis:${id}`, () => domiciliariosAsignables(id)),
    ]);
    leido = true;
  } catch (e) {
    console.error('Pedidos', e);
    aviso = 'No se pudo leer la hoja de pedidos en este momento. Reintentando automáticamente… Si persiste, revisa las variables de Google Sheets y JOYERIA_ID.';
  }

  // Datos de la tienda + QR para el ticket (si falla, el resto de la página sigue funcionando)
  let tienda: DatosTienda | undefined;
  try {
    const cfg = await leerConfig();
    const url = cfg.slug ? urlTienda(origenSitio(), cfg.slug) : origenSitio();
    const qr = await QRCode.toDataURL(url, { margin: 0, width: 320, errorCorrectionLevel: 'M' });
    tienda = {
      nombre: cfg.nombre || process.env.NOMBRE_JOYERIA || 'nuestra joyería',
      nit: cfg.nit || undefined,
      telefono: cfg.telefono || undefined,
      direccion: cfg.direccion || undefined,
      horario: cfg.horario || undefined,
      instagram: instagramTxt(cfg.instagram) || undefined,
      url,
      qr,
    };
  } catch (e) {
    console.error('Pedidos: datos de la tienda para el ticket', e);
  }

  // Teléfono de cada domiciliario (nombre normalizado → teléfono) para el mensaje de WhatsApp.
  const telefonosDomi: Record<string, string> = {};
  for (const d of domiciliarios) {
    const tel = (d as OpcionDomiciliario & { telefono?: string }).telefono;
    if (tel) telefonosDomi[norm(d.nombre)] = tel;
  }

  // Nombre de la joyería para el saludo de WhatsApp
  const nombreJoyeria = tienda?.nombre || process.env.NOMBRE_JOYERIA || 'nuestra joyería';

  const campos: Campo[] = [
    { name: 'cliente', label: 'Cliente', tipo: 'text', requerido: true, placeholder: 'Nombre del cliente', completo: true },
    { name: 'telefono', label: 'Teléfono / WhatsApp', tipo: 'text', placeholder: '300 123 4567' },
    { name: 'destino', label: 'Dirección de entrega', tipo: 'text', placeholder: 'Barrio, calle, referencia' },
    { name: 'prenda', label: 'Artículos', tipo: 'text', requerido: true, placeholder: 'Ej. Anillo oro 18K, collar plata', completo: true },
    { name: 'total', label: 'Valor del pedido (COP)', tipo: 'number', requerido: true, placeholder: '0' },
    { name: 'valorDomicilio', label: 'Valor domicilio (COP)', tipo: 'number', placeholder: '0' },
    { name: 'entrega', label: 'Entrega', tipo: 'date' },
    { name: 'estado', label: 'Estado del pedido', tipo: 'select', opciones: [...ESTADOS] },
    { name: 'pago', label: 'Pago', tipo: 'select', opciones: [...PAGOS] },
    {
      name: 'domiciliarioId',
      label: 'Domiciliario',
      tipo: 'select',
      opciones: [{ value: '', label: 'Sin asignar' }, ...domiciliarios.map((d) => ({ value: d.id, label: d.nombre }))],
    },
    { name: 'nota', label: 'Nota', tipo: 'textarea', placeholder: 'Indicaciones, detalles…', completo: true },
  ];

  return (
    <>
      <PedidosTabla
        filas={filas}
        campos={campos}
        onCrear={crearPedidoAction}
        onEditar={editarPedidoAction}
        onEliminar={eliminarPedidoAction}
        nombreJoyeria={nombreJoyeria}
        telefonosDomi={telefonosDomi}
        tienda={tienda}
        aviso={aviso}
      />
      {/* Cada 15 s: menos lecturas a Google Sheets y mismo aviso con sonido */}
      {leido && <PedidosEnVivo cantidad={filas.length} cadaSegundos={15} />}
      {/* Si la lectura falló, vuelve a intentarlo sola a los 5 s */}
      {!leido && <ReintentarLectura key={Date.now()} segundos={5} />}
    </>
  );
}