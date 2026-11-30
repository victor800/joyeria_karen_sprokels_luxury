#!/usr/bin/env bash
# Optimiza fotos (→ WebP) y videos (→ MP4 liviano) de /public.
# Uso (desde la raíz del proyecto):  ./scripts/optimizar-medios.sh
# No borra nada: crea .webp junto a cada foto y guarda videos como *.opt.mp4
set -u
cd "$(dirname "$0")/.." || exit 1          # raíz del proyecto
RAIZ="public"
[ -d "$RAIZ" ] || { echo "No existe la carpeta $RAIZ"; exit 1; }

kb() { echo $(( $(stat -c %s "$1") / 1024 )); }

echo "── Fotos → WebP ──"
find "$RAIZ" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' \) -print0 |
while IFS= read -r -d '' f; do
  out="${f%.*}.webp"
  if [ -f "$out" ] && [ "$out" -nt "$f" ]; then continue; fi   # ya convertida
  if ffmpeg -nostdin -loglevel error -y -i "$f" \
       -vf "scale='min(1600,iw)':-2" -c:v libwebp -quality 78 "$out"; then
    printf '  %-55s %5s KB → %5s KB\n' "${f#"$RAIZ"/}" "$(kb "$f")" "$(kb "$out")"
  else
    echo "  ✗ falló: $f"
  fi
done

echo "── Videos → MP4 liviano ──"
find "$RAIZ" -type f -iname '*.mp4' ! -iname '*.opt.mp4' -print0 |
while IFS= read -r -d '' v; do
  out="${v%.*}.opt.mp4"
  if [ -f "$out" ] && [ "$out" -nt "$v" ]; then continue; fi
  if ffmpeg -nostdin -loglevel error -y -i "$v" \
       -vf "scale='min(1280,iw)':-2" -c:v libx264 -preset veryfast -crf 28 \
       -pix_fmt yuv420p -movflags +faststart -an "$out"; then
    printf '  %-55s %5s KB → %5s KB\n' "${v#"$RAIZ"/}" "$(kb "$v")" "$(kb "$out")"
  else
    echo "  ✗ falló: $v"
  fi
done
echo "Listo."