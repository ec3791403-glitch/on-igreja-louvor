/* maestro.js — a janela de conversa. Manda a pergunta, o mapa aberto e a lista de músicas para /api/maestro (o _worker.js no Cloudflare).
   Tudo que a IA escreve entra como texto puro: nada vira código na página. */
let conversa = [], falando = null;
const IDEIAS = { casa: ["Monte um repertório de 5 músicas com o que temos", "Aquecimento vocal de 5 minutos", "Como abrir uma terça de ouvido?", "Quais as vozes de G D Em C?"], musica: ["Como dividir as vozes nesta música?", "Explique essa progressão", "Onde vale um uníssono e onde abrir vozes?", "Monte um ensaio de 20 minutos dela"] };
const RECADOS = { desligada: "Ainda não fui ligado neste site. Falta criar a ligação Workers AI com o nome AI no Cloudflare e publicar de novo (está no LEIA-ME). Enquanto isso, o tom e as vozes calculadas dentro de cada música funcionam normalmente.", cota: "A cota grátis de hoje acabou. Ela volta às 21h (horário de Brasília). O tom e as vozes calculadas dentro de cada música continuam funcionando.", calma: "Muitas perguntas seguidas. Espere um minutinho e mande de novo.", falhou: "Não consegui responder agora. Tente de novo em alguns segundos." };
function abrirMaestro() { $("maestro").hidden = false; document.body.classList.add("com-maestro"); $("maestroAbrir").setAttribute("aria-expanded", "true"); atualizarMaestro(); if (matchMedia("(hover:hover)").matches) $("maestroTexto").focus() }
function fecharMaestro() { $("maestro").hidden = true; document.body.classList.remove("com-maestro"); $("maestroAbrir").setAttribute("aria-expanded", "false"); $("maestroAbrir").focus() }
function atualizarMaestro() {
  $("maestroSobre").textContent = currentSong ? "Olhando o mapa: " + currentSong.title : "Louvor, vozes e harmonia";
  $("maestroIdeias").innerHTML = conversa.length > 5 ? "" : IDEIAS[currentSong ? "musica" : "casa"].filter(i => !conversa.some(c => c.content === i)).map(i => `<button type="button" class="ficha">${esc(i)}</button>`).join("");
  $("maestroIdeias").querySelectorAll("button").forEach(b => b.onclick = () => perguntar(b.textContent));
  if (!conversa.length && !$("maestroConversa").childElementCount) balao("ele", "Oi! Sou o Maestro da Banda Sais. Me pergunte sobre divisão de vozes, tom, harmonia, ensaio e repertório de louvor. Se você abrir uma música, eu já olho o mapa dela.");
}
function balao(de, t) { const b = document.createElement("div"); b.className = "balao " + de; escreverRico(b, t); $("maestroConversa").append(b); descer(); return b }
const descer = () => { const c = $("maestroConversa"); c.scrollTop = c.scrollHeight };
function escreverRico(d, t) {
  d.textContent = "";
  for (const linha of String(t).replace(/\n{3,}/g, "\n\n").split("\n")) {
    const p = document.createElement("p"), titulo = linha.match(/^#{1,6}\s+(.*)/), item = linha.match(/^\s*[-*•]\s+(.*)/); if (item) p.className = "item"; if (titulo) p.className = "tit";
    (titulo ? titulo[1] : item ? item[1] : linha).split(/(\*\*[^*]+\*\*)/).forEach(x => { if (/^\*\*.+\*\*$/.test(x)) { const b = document.createElement("strong"); b.textContent = x.slice(2, -2); p.append(b) } else p.append(x.replace(/(^|\s)\*([^*\s][^*]*)\*/g, "$1$2")) });
    if (linha.trim()) d.append(p);
  }
}
const mapaParaIA = s => { if (!s) return s; const e = lerEntradas(s), nomes = cantoresDe(s); return { titulo: s.title, descricao: s.description, tomNaTela: tomNaTela(), trechos: (s.sections || []).slice(0, 20).map((t, i) => ({ letra: String(t.lyrics || "").slice(0, 700), acordes: String(t.progression || "").slice(0, 220), cantores: [...e[i].canta].map(([k, v]) => ({ nome: nomes.get(k) || k, topo: v.topo })) })) } };
async function perguntar(t) {
  t = t.trim(); if (!t || falando) return;
  balao("eu", t); conversa.push({ role: "user", content: t }); $("maestroTexto").value = ""; ajustar(); $("maestroIdeias").innerHTML = "";
  const b = balao("ele", ""); b.classList.add("pensando"); falando = new AbortController(); $("maestroForm").querySelector("button").disabled = true; let r = "", erro = "";
  const limite = setTimeout(() => falando?.abort(), 90000);
  try {
    const resp = await fetch("api/maestro", { method: "POST", signal: falando.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ conversa: conversa.slice(-8), musica: mapaParaIA(currentSong), biblioteca: songs.slice(0, 60).map(s => ({ titulo: s.title, tom: tomDe(s), cantores: [...cantoresDe(s).values()] })) }) });
    if (!resp.ok || !/text\/plain/.test(resp.headers.get("content-type") || "")) { erro = (await resp.json().catch(() => ({}))).erro || "desligada" }
    else { const l = resp.body.getReader(), dec = new TextDecoder(); while (true) { const { value, done } = await l.read(); if (done) break; r += dec.decode(value, { stream: true }); b.classList.remove("pensando"); escreverRico(b, r); const c = $("maestroConversa"); if (c.scrollHeight - c.scrollTop - c.clientHeight < 160) descer() } }
  } catch (e) { if (!r) erro = "falhou" }
  clearTimeout(limite); b.classList.remove("pensando");
  if (r.trim()) conversa.push({ role: "assistant", content: r }); else { b.classList.add("aviso"); escreverRico(b, RECADOS[erro] || RECADOS.falhou); conversa.pop() }
  falando = null; $("maestroForm").querySelector("button").disabled = false; descer(); atualizarMaestro();
}
const ajustar = () => { const t = $("maestroTexto"); t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 120) + "px" };
$("maestroAbrir").onclick = abrirMaestro; $("maestroFechar").onclick = fecharMaestro; $("maestroTexto").oninput = ajustar;
$("maestroForm").onsubmit = e => { e.preventDefault(); perguntar($("maestroTexto").value) };
$("maestroTexto").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); perguntar($("maestroTexto").value) } };
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("maestro").hidden) fecharMaestro() });
document.addEventListener("sais:tela", e => { document.body.classList.toggle("na-musica", e.detail === "songView") });
document.addEventListener("sais:tela", () => setTimeout(() => { if (!$("maestro").hidden) atualizarMaestro() }));
// o botão flutuante só aparece quando o botão do topo sai da tela
new IntersectionObserver(l => document.body.classList.toggle("topo-a-vista", l[0].isIntersecting)).observe($("heroMaestro"));
