// 📁 RUTA: src/app/api/analitica/route.ts   (ARCHIVO NUEVO)
// Recibe los eventos que envía la tienda pública (visitas, clics, velocidad…). No requiere sesión.
import { NextRequest } from 'next/server';
import { guardarEventos } from '@/lib/analitica';
import { EVENTOS_VALIDOS, type D, type Dispositivo, type Evento } from '@/lib/analitica-tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pagespeed|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\//i;
const ID = /^[a-z0-9-]{6,40}$/i;

/* Límite sencillo por IP: 90 envíos por minuto */
const hits = new Map<string, { n: number; t: number }>();
function permitido(ip: string): boolean {
  const ahora = Date.now();
  const h = hits.get(ip);
  if (!h || ahora - h.t > 60_000) {
    hits.set(ip, { n: 1, t: ahora });
    if (hits.size > 5000) hits.clear();
    return true;
  }
  h.n++;
  return h.n <= 90;
}

function agente(ua: string): { dev: Dispositivo; nav: string; os: string } {
  const dev: Dispositivo = /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone|ipod/i.test(ua) ? 'movil' : 'escritorio';
  const nav = /Instagram/i.test(ua) ? 'Instagram (app)'
    : /FBAN|FBAV/i.test(ua) ? 'Facebook (app)'
    : /Edg\//i.test(ua) ? 'Edge'
    : /OPR\/|Opera/i.test(ua) ? 'Opera'
    : /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
    : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /Chrome|CriOS/i.test(ua) ? 'Chrome'
    : /Safari/i.test(ua) ? 'Safari' : 'Otro';
  const os = /Android/i.test(ua) ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux' : 'Otro';
  return { dev, nav, os };
}

function fuente(ref: string, utm: string): string {
  const t = `${utm} ${ref}`.toLowerCase().trim();
  if (!t) return 'Directo';
  if (/instagram|(^|\s)ig(\s|$)/.test(t)) return 'Instagram';
  if (/facebook|fb\.|(^|\s)fb(\s|$)/.test(t)) return 'Facebook';
  if (/whatsapp|wa\.me/.test(t)) return 'WhatsApp';
  if (/google/.test(t)) return 'Google';
  if (/tiktok/.test(t)) return 'TikTok';
  if (/youtube|youtu\.be/.test(t)) return 'YouTube';
  if (/bing/.test(t)) return 'Bing';
  if (/(^|\s|\.)t\.co|twitter|(^|\.)x\.com/.test(t)) return 'X';
  return ref ? ref.slice(0, 40) : utm.slice(0, 40) || 'Otros';
}

/** Solo valores simples y cortos */
function limpiarDatos(d: unknown): D | undefined {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return undefined;
  const out: D = {};
  let n = 0;
  for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
    if (n++ >= 14) break;
    const key = k.slice(0, 24);
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.round(v * 1000) / 1000;
    else if (typeof v === 'string' && v) out[key] = v.slice(0, 90);
  }
  return Object.keys(out).length ? out : undefined;
}

export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return new Response(null, { status: 204 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (!permitido(ip)) return new Response(null, { status: 429 });

  let cuerpo: { v?: unknown; s?: unknown; ev?: unknown };
  try {
    const txt = await req.text();
    if (txt.length > 20_000) return new Response(null, { status: 413 });
    cuerpo = JSON.parse(txt);
  } catch {
    return new Response(null, { status: 400 });
  }
  const v = String(cuerpo.v ?? '');
  const s = String(cuerpo.s ?? '');
  if (!ID.test(v) || !ID.test(s) || !Array.isArray(cuerpo.ev)) return new Response(null, { status: 400 });

  const a = agente(ua);
  const pais = (req.headers.get('x-vercel-ip-country') || '').slice(0, 2).toUpperCase();
  let ciudad = req.headers.get('x-vercel-ip-city') || '';
  try { ciudad = decodeURIComponent(ciudad); } catch { /* se deja tal cual */ }

  const ahora = Date.now();
  const evs: Evento[] = [];
  for (const it of (cuerpo.ev as unknown[]).slice(0, 25)) {
    if (!it || typeof it !== 'object') continue;
    const o = it as { e?: unknown; d?: unknown; p?: unknown };
    const e = String(o.e ?? '');
    if (!EVENTOS_VALIDOS.includes(e)) continue;
    let d = limpiarDatos(o.d);
    if (e === 'pv') {
      d = { ...(d ?? {}), fuente: fuente(String(d?.ref ?? ''), String(d?.utm_source ?? '')) };
    }
    evs.push({
      t: ahora, e, v, s, p: String(o.p ?? '/').slice(0, 100), d,
      dev: a.dev, nav: a.nav, os: a.os, pais: pais || undefined, ciudad: ciudad.slice(0, 40) || undefined,
    });
  }
  try {
    await guardarEventos(evs);
  } catch {
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}