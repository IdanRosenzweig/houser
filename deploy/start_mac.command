#!/bin/sh
# double-click in Finder to start houser. close the window to stop it.
cd "$(dirname "$0")/.." || exit 1
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if command -v node >/dev/null; then exec node deploy/server.cjs --open; fi
# without node the page still plays; only jam room codes need the server.
echo "node is not installed, so houser opens as a file, without jam room codes."
open src/index.html
