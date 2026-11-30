// 📁 RUTA: scripts/proteger-apis.mjs
// Agrega la verificación de admin (getAdmin) a cada método de cada API privada.
// Uso (desde la raíz del proyecto):
//   node scripts/proteger-apis.mjs           → solo muestra qué haría (no cambia nada)
//   node scripts/proteger-apis.mjs --apply   → aplica los cambios
// Haz commit antes de aplicar:  git add -A && git commit -m "antes de proteger apis"
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = 'src/app/api';
const APLICAR = process.argv.includes('--apply');

// Rutas (relativas a src/app/api) que la tienda pública necesita SIN sesión.
//  true       = toda la ruta es pública
//  ['POST']   = solo esos métodos son públicos; los demás quedan protegidos
const PUBLICAS = {
  'auth/session': true,
  'auth/salir': true,
  'domi/login': true,
  'domi/logout': true,
  likes: true,
  'pedido-web': true,
  'hans/pedido-web': true,
  apartados: ['POST'],
  analitica: ['POST'],
  personalizados: ['POST'],
};

// Rutas con su propia autenticación (bóveda, domiciliarios): NO se tocan, se listan para revisar a mano.
const PROPIA_AUTH = ['boveda', 'domi/pedidos', 'domi/estado'];

const GUARDA =
  "  if (!(await getAdmin())) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });";
const IMPORT = "import { getAdmin } from '@/lib/auth';";
const METODOS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function rutas(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...rutas(p));
    else if (e.name === 'route.ts' || e.name === 'route.js') out.push(p);
  }
  return out;
}

const resumen = { protegidas: [], yaTenian: [], publicas: [], propia: [], manual: [] };

for (const archivo of rutas(RAIZ).sort()) {
  const rel = path.dirname(path.relative(RAIZ, archivo)).replace(/\\/g, '/');
  let src = fs.readFileSync(archivo, 'utf8');

  if (PROPIA_AUTH.some((p) => rel === p || rel.startsWith(p + '/'))) { resumen.propia.push(rel); continue; }
  if (src.includes('getAdmin')) { resumen.yaTenian.push(rel); continue; }

  const cfg = PUBLICAS[rel];
  if (cfg === true) { resumen.publicas.push(`${rel} (toda pública)`); continue; }
  const metodosPublicos = Array.isArray(cfg) ? cfg : [];

  // Handlers declarados como: export async function GET(...) { ... }
  const re = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(([^)]*)\)\s*(?::\s*[^{]+)?\{/g;
  let cambios = 0;
  const protegidos = [];
  src = src.replace(re, (m, metodo) => {
    if (metodosPublicos.includes(metodo)) return m;
    cambios++;
    protegidos.push(metodo);
    return `${m}\n${GUARDA}`;
  });

  // Handlers con otra forma (export const GET = ...): no se pueden editar con seguridad
  const otros = METODOS.filter((mt) => new RegExp(`export\\s+(const|let)\\s+${mt}\\b`).test(src));
  if (otros.length) resumen.manual.push(`${rel} (${otros.join(', ')} con "export const": ponles la guarda a mano)`);

  if (cambios === 0) {
    if (!otros.length) resumen.publicas.push(`${rel} (sin métodos que proteger)`);
    continue;
  }

  // Import de getAdmin después del último import del archivo
  if (!src.includes(IMPORT)) {
    let ultimo = -1;
    for (const mm of src.matchAll(/^import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm)) ultimo = mm.index + mm[0].length;
    if (ultimo === -1) for (const mm of src.matchAll(/^import\s+['"][^'"]+['"];?[ \t]*$/gm)) ultimo = mm.index + mm[0].length;
    src = ultimo === -1 ? `${IMPORT}\n${src}` : `${src.slice(0, ultimo)}\n${IMPORT}${src.slice(ultimo)}`;
  }

  if (APLICAR) fs.writeFileSync(archivo, src);
  resumen.protegidas.push(`${rel}  [${protegidos.join(', ')}]`);
}

const lista = (t, a) => console.log(`\n${t} (${a.length})\n${a.map((x) => '  - ' + x).join('\n') || '  (ninguna)'}`);
console.log(APLICAR ? '=== CAMBIOS APLICADOS ===' : '=== SIMULACIÓN (no se cambió nada; usa --apply) ===');
lista('Se protegen', resumen.protegidas);
lista('Ya tenían getAdmin', resumen.yaTenian);
lista('Quedan públicas a propósito', resumen.publicas);
lista('Con autenticación propia: REVISAR A MANO', resumen.propia);
lista('Requieren edición manual', resumen.manual);