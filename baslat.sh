#!/bin/sh
# Fast Tournament sunucusunu başlatır (macOS / Linux). Kapatmak için Ctrl+C.
# Starts the Fast Tournament server and opens the editor (macOS / Linux). Ctrl+C to stop.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js bulunamadı / Node.js not found: https://nodejs.org"
  exit 1
fi
( sleep 1; (command -v open >/dev/null && open http://localhost:3000/duzenle.html) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000/duzenle.html) ) >/dev/null 2>&1 &
exec node server.js
