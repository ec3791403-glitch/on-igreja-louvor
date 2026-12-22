# Banda Sais · Mapas Vocais — como publicar no Cloudflare

As músicas continuam no mesmo Supabase. **Não precisa rodar SQL nenhum** (os do zip antigo já foram usados).

## 1. Publicar
1. Entre em dash.cloudflare.com > **Workers e Pages** > **Criar** > aba **Pages** > **Fazer upload de arquivos** (Direct Upload).
2. Nome do projeto: `banda-sais` (o endereço fica banda-sais.pages.dev, se estiver livre).
3. Arraste o arquivo **banda-sais.zip**, sem abrir, e clique em **Implantar**. O site já funciona; falta só a IA.

## 2. Ligar a inteligência artificial (uma vez só)
1. No projeto: **Configurações** > **Ligações** (Bindings) > **Adicionar** > **Workers AI**.
2. Nome da variável: **AI** (duas letras maiúsculas). Salve.
3. Volte em **Implantações** > **Criar implantação** e envie o mesmo zip de novo. A ligação só vale a partir de uma implantação nova.

Para conferir: abra `/api/maestro` no endereço do site. Tem que aparecer `{"ligada":true}`.

## 3. Atualizar depois
Mudou algum arquivo? Envie o zip novo em **Criar implantação**. As músicas não são afetadas.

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
