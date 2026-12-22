#!/bin/sh
# Junta js/harmonia.js e ensaios.worker.js com maestro.worker.js -> publico/_worker.js, e faz o zip para o Cloudflare
cd "$(dirname "$0")" && python3 - <<'P'
h=open('publico/js/harmonia.js',encoding='utf-8').read().split('if (typeof module')[0]
w=open('maestro.worker.js',encoding='utf-8').read().replace('//__HARMONIA__',h.strip()).replace('//__ENSAIOS__',open('ensaios.worker.js',encoding='utf-8').read().strip()); open('publico/_worker.js','w',encoding='utf-8').write(w)
P
rm -f banda-sais.zip; (cd publico && zip -qr ../banda-sais.zip .); echo "pronto: banda-sais.zip"
cp publico/_worker.js testes/_worker.copia.mjs
