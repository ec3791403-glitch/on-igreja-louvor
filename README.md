# Banda Sais · Mapas Vocais — como publicar no Cloudflare

As músicas continuam no mesmo Supabase. **Não precisa rodar SQL nenhum** (os do zip antigo já foram usados).

## Publicar (ligado ao GitHub: atualiza sozinho a cada envio)
Cloudflare > Workers e Pages > projeto > Configurações da build: predefinição **Nenhum**, comando **vazio**, diretório de saída **publico**.
Para a IA: Configurações > Ligações > Adicionar > **Workers AI**, nome **AI**. Depois, Implantações > Repetir implantação.
Para conferir: `/api/maestro` tem que mostrar `{"ligada":true}`.

## Gravações dos ensaios (precisa ligar uma vez)
1. Cloudflare > Armazenamento e bancos de dados > **D1** > criar um banco chamado `banda-sais`.
2. No projeto: Configurações > Ligações > Adicionar > **D1**, nome **DB**, escolhendo esse banco. As tabelas nascem sozinhas.
3. Recomendado: em Variáveis, criar **SENHA_ENSAIO** (tipo Texto). Com ela, só ouve, grava e apaga quem souber a senha.
4. Implantações > Repetir implantação.

Grava até 30 minutos por vez; áudio enviado vai até 20 MB. O espaço dá para mais ou menos 10 horas de gravação; quando enche, o site avisa.

## Mexer no código
O site está em `publico/`. O `_worker.js` é montado por `sh montar.sh` a partir de `maestro.worker.js` + `ensaios.worker.js` + `publico/js/harmonia.js`: edite esses três, não o `_worker.js`. Testes em `testes/`.

## O que tem em cada arquivo
- `index.html` — as telas. `css/estilo.css` — a aparência.
- `js/abertura.js` — o nome se formando. `js/app.js` — o site de sempre (funções do banco iguais às originais).
- `js/sal.js` — os grãos de sal (títulos, quadradinhos, duna).
- `js/vozes.js` — mapa, tom, minha voz, som. `js/harmonia.js` — as contas de música. `js/maestro.js` — a janela da IA.
- `js/ensaios.js` — gravar, salvar e ouvir os ensaios.
- `_worker.js` — a IA e as gravações no servidor. `_routes.json` — diz ao Cloudflare que só `/api/` usa o servidor.
- `lib/` e `fontes/` — biblioteca do Supabase e letras, agora dentro do site.

## Bom saber
- A IA usa a cota grátis diária do Cloudflare. Se acabar, ela avisa e volta às 21h (Brasília). O tom e as vozes calculadas não dependem dela.
- Mudar o tom, o tamanho da letra e "minha voz" fica só no aparelho de cada um.
- Como antes, quem tiver o link pode editar e excluir músicas.
