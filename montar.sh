#!/bin/sh
# Junta js/harmonia.js com maestro.worker.js -> site/_worker.js, e faz o zip para o Cloudflare
cd "$(dirname "$0")" && python3 - <<'P'
h=open('site/js/harmonia.js',encoding='utf-8').read().split('if (typeof module')[0]
w=open('maestro.worker.js',encoding='utf-8').read().replace('//__HARMONIA__',h.strip()); open('site/_worker.js','w',encoding='utf-8').write(w)
P
rm -f banda-sais.zip; (cd site && zip -qr ../banda-sais.zip .); echo "pronto: banda-sais.zip"
