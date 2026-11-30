#!/usr/bin/env bash
# Aplica la optimización: deja la versión liviana, guarda los originales en .backup-medios/
# y actualiza las rutas en src/. Uso (raíz del proyecto):  ./scripts/aplicar-medios.sh
set -u
cd "$(dirname "$0")/.." || exit 1
RAIZ="public"; BK=".backup-medios"; mkdir -p "$BK"
size() { stat -c %s "$1"; }
respaldar() { mkdir -p "$BK/$(dirname "$1")"; mv "$1" "$BK/$1"; }

echo "── Fotos ──"
find "$RAIZ" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' \) -print0 |
while IFS= read -r -d '' f; do
  w="${f%.*}.webp"
  [ -f "$w" ] || continue
  if [ "$(size "$w")" -lt "$(size "$f")" ]; then
    respaldar "$f"
    viejo="/${f#"$RAIZ"/}"; nuevo="/${w#"$RAIZ"/}"
    # reescribe referencias en el código (ruta completa y solo el nombre)
    OLD="$viejo" NEW="$nuevo" grep -rlF --include='*.ts' --include='*.tsx' --include='*.css' --include='*.json' -e "$viejo" src 2>/dev/null |
      while IFS= read -r a; do OLD="$viejo" NEW="$nuevo" perl -pi -e 's/\Q$ENV{OLD}\E/$ENV{NEW}/g' "$a"; echo "  ruta actualizada en $a"; done
    echo "  ✓ $viejo → $nuevo"
  else
    rm -f "$w"; echo "  = se queda el original: ${f#"$RAIZ"/} (el webp no era más liviano)"
  fi
done

echo "── Videos ──"
find "$RAIZ" -type f -iname '*.opt.mp4' -print0 |
while IFS= read -r -d '' o; do
  v="${o%.opt.mp4}.mp4"
  [ -f "$v" ] || continue
  if [ "$(size "$o")" -lt "$(size "$v")" ]; then
    cp "$v" "$BK/$(basename "$v")"; mv "$o" "$v"      # mismo nombre: no hay que tocar el código
    echo "  ✓ ${v#"$RAIZ"/} reemplazado por la versión liviana"
  else
    rm -f "$o"; echo "  = se queda el original: ${v#"$RAIZ"/} (la compresión pesaba más)"
  fi
done
echo "Listo. Prueba la tienda; si todo bien, borra la carpeta $BK"