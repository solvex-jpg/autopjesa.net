#!/bin/zsh
cd "${0:A:h}" || exit 1
export HOST=127.0.0.1 PORT=8787
url="http://$HOST:$PORT"
ready() {
  curl -fsS --max-time 2 "$url/api/auth/me" 2>/dev/null | grep -q '"user":'
}
if ready; then
  open "$url"
  exit
fi
runtime=$(command -v node || true)
[[ -x "$runtime" ]] || runtime="/Applications/ChatGPT.app/Contents/Resources/node"
if [[ ! -x "$runtime" ]]; then
  echo "Nuk u gjet Node.js. Instalo Node.js për ta hapur faqen lokalisht."
  exit 1
fi
(
  for attempt in {1..30}; do
    if ready; then open "$url"; exit; fi
    sleep 0.3
  done
) &
echo "Mbaje këtë dritare hapur gjatë testimit të AUTOPJESA."
exec "$runtime" server.js
