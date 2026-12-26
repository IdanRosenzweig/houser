#!/bin/sh
# run this to start houser: sh deploy/start_linux.sh. control-c stops it.
cd "$(dirname "$0")/.." || exit 1
if command -v node >/dev/null; then exec node deploy/server.cjs --open; fi
# without node the page still plays; only jam room codes need the server.
echo "node is not installed, so houser opens as a file, without jam room codes."
xdg-open src/index.html || echo "open $(pwd)/src/index.html in a browser."
