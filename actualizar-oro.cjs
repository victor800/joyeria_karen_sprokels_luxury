// Ejecutar desde la raíz del proyecto:  node actualizar-oro.cjs
const fs = require('fs');
const dir = 'src/app/dashboard/hans/';

function editar(archivo, cambios) {
  const ruta = dir + archivo;
  let txt = fs.readFileSync(ruta, 'utf8');
  for (const [buscar, poner] of cambios) txt = txt.replace(buscar, poner);
  fs.writeFileSync(ruta, txt);
  console.log('Actualizado:', ruta);
}

editar('HansConfig.tsx', [
  [/^[ \t]*calc18desde24: \(\) => void;\r?\n/m, ''],
  ['calc18desde24, guardarConfig', 'guardarConfig'],
  [/>18k <(b|em)>/g, '>Nacional <$1>'],
  [/>24k <(b|em)>/g, '>Italiano <$1>'],
  ['(el 24 k se calcula ×{DENS_24})', '(igual para Nacional e Italiano)'],
  [/oro 18 k/g, 'oro 18k'],
  [/^[ \t]*\{\/\* ===== PRECIO DEL ORO ===== \*\/\}\r?\n(?=[ \t]*\{\/\* ===== PRECIO)/m, ''],
  ['24K y 18K lado a lado', 'Nacional e Italiano lado a lado'],
]);

editar('HansPanel.tsx', [
  [/^[ \t]*calc18desde24=\{calc18desde24\}\r?\n/m, ''],
  [/^[ \t]*const calc18desde24 = \(\) => (?:avisar\([^\r\n]*\);|\{[\s\S]*?^  \};)\r?\n/m, ''],
  [/^const FACTOR_18K = [^\r\n]*\r?\n/m, ''],
]);