#!/bin/zsh -l
cd "${0:A:h}"
if (( $+commands[node] )); then
  exec node server.cjs --open
elif [[ -x "$HOME/.local/share/mise/installs/node/lts/bin/node" ]]; then
  exec "$HOME/.local/share/mise/installs/node/lts/bin/node" server.cjs --open
else
  /usr/bin/open "$PWD/index.html"
fi
