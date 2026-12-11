#!/bin/sh
set -eu

PORT="${PORT:-4173}"
ORIGIN="${ORIGIN:-http://localhost:$PORT}"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "Falta cloudflared. Instálalo con: brew install cloudflared" >&2
  exit 1
fi

if ! curl -fsS "$ORIGIN" >/dev/null 2>&1; then
  echo "Forge no responde en $ORIGIN. Ejecuta primero: npm run build && npm run preview -- --host 0.0.0.0 --port $PORT" >&2
  exit 1
fi

echo "Abriendo túnel temporal hacia $ORIGIN"
echo "Recuerda: cada túnel genera un origen nuevo y por lo tanto un IndexedDB vacío."
echo "No ingreses datos reales hasta tener un origen estable. Exporta JSON antes de moverte."
exec cloudflared tunnel --url "$ORIGIN"
