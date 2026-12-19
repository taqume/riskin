#!/bin/sh
# New loopback chain, separate working directory and no dependency on .env.
set -eu
export CHAIN_ID=31337 RISKIN_MARKET=${RISKIN_MARKET:-amm} ANVIL_PORT=18653 PORT=18853 ENABLE_GEMINI=no
case "$RISKIN_MARKET" in amm|dex) ;; *) exit 1 ;; esac
root=$PWD
mkdir -p .coordination
lab=$(mktemp -d "$root/.coordination/amm-test.XXXXXXXX")
cleanup(){
  if [ -n "${ui:-}" ]; then kill "$ui" 2>/dev/null || true; fi
  if [ -n "${api:-}" ]; then kill "$api" 2>/dev/null || true; fi
  if [ -n "${evm:-}" ]; then kill "$evm" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 1' INT TERM
for dir in apps packages contracts examples tests scripts; do ln -s "$root/$dir" "$lab/$dir"; done
cd "$lab"
case "${1:-}" in --apple|--apple-browser) sh scripts/model.sh ;; esac
for port in "$ANVIL_PORT" "$PORT"; do
  if curl -s --max-time 1 "http://127.0.0.1:$port/" >/dev/null; then echo "Port $port occupied"; exit 1; fi
done
anvil --host 127.0.0.1 --port "$ANVIL_PORT" --chain-id 31337 --mnemonic-random 12 --quiet >/dev/null 2>&1 &
evm=$!
sleep 1
kill -0 "$evm"
node scripts/deploy.ts
node apps/api/server.ts &
api=$!
sleep 1
kill -0 "$api"
case "${1:-}" in
  --browser|--apple-browser)
    cd "$root"
    RISKIN_QA=amm node_modules/.bin/vite preview apps/web --host 127.0.0.1 --port 14187 --strictPort &
    ui=$!
    sleep 1
    kill -0 "$ui"
    cd "$lab"
    export RISKIN_BROWSER_PROBE=1
    ;;
esac
case "${1:-}" in --apple|--apple-browser) node tests/e2e/agent.ts ;; esac
node tests/e2e/amm.ts
if [ -n "${ui:-}" ]; then
  cd "$root"
  node tests/e2e/amm-browser.mjs
fi
