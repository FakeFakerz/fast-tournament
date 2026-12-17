#!/bin/sh
# Kapışma sunucusunu başlatır (macOS / Linux). Kapatmak için Ctrl+C.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js bulunamadı. https://nodejs.org adresinden kurun."
  exit 1
fi
( sleep 1; (command -v open >/dev/null && open http://localhost:3000/duzenle.html) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000/duzenle.html) ) >/dev/null 2>&1 &
exec node server.js
