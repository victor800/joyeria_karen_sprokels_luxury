// Ejecutar desde la raíz del proyecto:  node precio-individual.cjs
const fs = require('fs');
const dir = 'src/app/dashboard/hans/';
const faltan = [];

function preparar(archivo, cambios) {
  const ruta = dir + archivo;
  const original = fs.readFileSync(ruta, 'utf8');
  let txt = original.replace(/\r\n/g, '\n');
  cambios.forEach(([buscar, poner], i) => {
    const hay = typeof buscar === 'string' ? txt.includes(buscar) : buscar.test(txt);
    if (!hay) faltan.push(`${archivo} (cambio ${i + 1})`);
    else txt = txt.replace(buscar, typeof poner === 'function' ? poner : () => poner);
  });
  return { ruta, txt: original.includes('\r\n') ? txt.replace(/\n/g, '\r\n') : txt };
}

const campo = (titulo, k, v) => `<div>
                      <span className="l">${titulo}</span>
                      <label className="cf-fld money"><em>$</em><input aria-label="${titulo} por unidad" inputMode="numeric" placeholder="automático" value={${v} ? ${v}.toLocaleString('es-CO') : ''} onChange={(e) => setPeso(i, '${k}', e.target.value.replace(/\\D/g, ''))} /></label>
                    </div>`;

const config = preparar('HansConfig.tsx', [
  [/pesos: \{ mm: string; g: string; v: string \}\[\];[^\n]*/, 'pesos: { mm: string; g: string; v: string; vi: string }[]; // precio manual opcional: v = Nacional, vi = Italiano'],
  ["k: 'mm' | 'g' | 'v', v: string", "k: 'mm' | 'g' | 'v' | 'vi', v: string"],
  ["g: String(est), v: '' }", "g: String(est), v: '', vi: '' }"],
  ['v = num(r.v);', 'v = num(r.v), vi = num(r.vi);'],
  [/\{v > 0 \? \([\s\S]*?<\/>\s*\)\}/, `<span>Nacional <em>{v > 0 ? copN(v) : p18 > 0 && g > 0 ? copN(g * p18) : '—'}</em>{v > 0 && <span className="fix"> · manual</span>}</span>
                      <span>Italiano <em>{vi > 0 ? copN(vi) : p24 > 0 && g > 0 ? copN(g * DENS_24 * p24) : '—'}</em>{vi > 0 && <span className="fix"> · manual</span>}</span>`],
  [/<div>\s*<span className="l">Valor fijo \(opcional\)<\/span>[\s\S]*?<\/label>\s*<\/div>/,
    campo('Precio Nacional', 'v', 'v') + '\n                    ' + campo('Precio Italiano', 'vi', 'vi')],
  [/El <b>valor fijo \$<\/b> es opcional:[\s\S]*?<\/b>\./, 'El <b>precio manual</b> es opcional y va aparte para Nacional e Italiano: si lo escribes, ese balín vale ese precio por unidad; si lo dejas vacío, vale <b>peso × precio del gramo</b>.'],
]);

const panel = preparar('HansPanel.tsx', [
  [/valores: Record<string, number>; \/\/[^\n]*/, (m) => m + '\n  valoresIta: Record<string, number>; // precio manual Italiano'],
  ['valores: {},', 'valores: {}, valoresIta: {},'],
  [/return \{\s*tipos: r\.tipos\.length/, (m) => `const valoresIta: Record<string, number> = {};
  Object.entries(r.valoresIta || {}).forEach(([k, v]) => { const n = Number(v); if (n > 0) valoresIta[k] = n; });
  ${m}`],
  [/valores,(\s*inicial: \{ \.\.\.DEF_PIEZAS)/, (m, resto) => 'valores, valoresIta,' + resto],
  ['const fijo = p.valores[String(b.mm)];', "const fijo = (oro === '24k' ? p.valoresIta : p.valores)?.[String(b.mm)];"],
  ["String(p.valores[String(n)]) : '' }", "String(p.valores[String(n)]) : '', vi: p.valoresIta?.[String(n)] ? String(p.valoresIta[String(n)]) : '' }"],
  [/const valores: Record<string, number> = \{\};(\s*pf\.pesos)/, (m, resto) => 'const valores: Record<string, number> = {};\n  const valoresIta: Record<string, number> = {};' + resto],
  ['if (v > 0) valores[String(mm)] = v; }', 'if (v > 0) valores[String(mm)] = v; if (num(r.vi) > 0) valoresIta[String(mm)] = num(r.vi); }'],
  ['pesos, valores, tipos,', 'pesos, valores, valoresIta, tipos,'],
]);

if (faltan.length) {
  console.log('No se modificó nada. No encontré:', faltan.join(', '));
  process.exit(1);
}
for (const f of [config, panel]) { fs.writeFileSync(f.ruta, f.txt); console.log('Actualizado:', f.ruta); }