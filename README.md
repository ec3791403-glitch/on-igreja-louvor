# Banda Sais · Mapas Vocais — como publicar no Cloudflare

As músicas continuam no mesmo Supabase. **Não precisa rodar SQL nenhum** (os do zip antigo já foram usados).

## Publicar (ligado ao GitHub: atualiza sozinho a cada envio)
Cloudflare > Workers e Pages > projeto > Configurações da build: predefinição **Nenhum**, comando **vazio**, diretório de saída **publico**.
Para a IA: Configurações > Ligações > Adicionar > **Workers AI**, nome **AI**. Depois, Implantações > Repetir implantação.
Para conferir: `/api/maestro` tem que mostrar `{"ligada":true}`.

## Mexer no código
O site está em `publico/`. O `_worker.js` é montado por `sh montar.sh` a partir de `maestro.worker.js` + `publico/js/harmonia.js`: edite esses dois, não o `_worker.js`. Testes em `testes/`.

## O que tem em cada arquivo
- `index.html` — as telas. `css/estilo.css` — a aparência.
- `js/abertura.js` — o nome se formando. `js/app.js` — o site de sempre (funções do banco iguais às originais).
- `js/sal.js` — os grãos de sal (títulos, quadradinhos, duna).
- `js/vozes.js` — mapa, tom, minha voz, som. `js/harmonia.js` — as contas de música. `js/maestro.js` — a janela da IA.
- `_worker.js` — a IA no servidor. `_routes.json` — diz ao Cloudflare que só `/api/` usa o servidor.
- `lib/` e `fontes/` — biblioteca do Supabase e letras, agora dentro do site.

## Bom saber
- A IA usa a cota grátis diária do Cloudflare. Se acabar, ela avisa e volta às 21h (Brasília). O tom e as vozes calculadas não dependem dela.
- Mudar o tom, o tamanho da letra e "minha voz" fica só no aparelho de cada um.
- Como antes, quem tiver o link pode editar e excluir músicas.
