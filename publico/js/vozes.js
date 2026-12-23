/* vozes.js — a página da música: o mapa (quem canta em cada trecho), o tom, a minha voz e as vozes calculadas com som.
   Nada daqui muda o que está salvo no banco: transpor e abrir vozes é só na tela de quem está olhando. */
const guarda = { ler(k, p) { try { return JSON.parse(localStorage.getItem("sais_" + k)) ?? p } catch (e) { return p } }, por(k, v) { try { localStorage.setItem("sais_" + k, JSON.stringify(v)) } catch (e) {} } };
let desvio = 0, tomBase = null, minhaVoz = guarda.ler("minha_voz", ""), letraTam = guarda.ler("letra", 1), abertas = new Set();
const vaiSuave = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
let entradas = [];
const tomNaTela = () => tomBase ? Harmonia.nomeTom({ pc: (tomBase.pc + desvio + 12) % 12, menor: tomBase.menor }) : "";

function desenharMapa(s) {
  const a = (s.sections || []).flatMap(x => Harmonia.acordes(x.progression));
  tomBase = a.length ? Harmonia.tom(a) : null; desvio = guarda.ler("tom_" + s.id, 0); abertas.clear(); parar(); redesenhar(); window.mostrarEnsaios?.();
}
function redesenhar() {
  const s = currentSong, trechos = s.sections || [], nomes = cantoresDe(s), quem = linhasDoMapa(s), eu = nomes.has(minhaVoz) && !ehTodos(minhaVoz) ? minhaVoz : ""; entradas = lerEntradas(s);
  $("ferramentas").innerHTML =
    (tomBase ? `<div class="grupo"><span class="rot">Tom</span><button type="button" class="btn quad" data-tom="-1" aria-label="Descer meio tom">−</button><strong class="tomgrande" aria-live="polite">${esc(tomNaTela())}</strong><button type="button" class="btn quad" data-tom="1" aria-label="Subir meio tom">+</button>${desvio ? `<button type="button" class="linkbtn" data-tom="0">voltar ao original (${esc(Harmonia.nomeTom(tomBase))})</button>` : ""}</div>` : "") +
    `<div class="grupo"><span class="rot">Letra</span><button type="button" class="btn quad" data-letra="-1" aria-label="Diminuir a letra">A−</button><button type="button" class="btn quad" data-letra="1" aria-label="Aumentar a letra">A+</button></div>` +
    `<div class="grupo"><button type="button" class="btn" id="irEnsaios">Ensaios</button><button type="button" class="btn" id="perguntarMapa">Perguntar ao Maestro</button></div>`;
  $("mapaGrade").innerHTML = quem.length && trechos.length ? `<h3 class="tituloparte">Quem canta quando</h3><div class="grade" role="table" aria-label="Quem canta em cada trecho" style="--col:${trechos.length}"><div class="linha numeros" aria-hidden="true"><span class="nome"></span>${trechos.map((_, i) => `<span>${i + 1}</span>`).join("")}</div>` + quem.map(([k, v]) =>
    `<div class="linha${eu && eu !== k ? " apagada" : ""}" role="row"><button type="button" class="nome" data-eu="${esc(k)}" aria-pressed="${eu === k}"${ehTodos(k) ? " disabled" : ""}>${esc(v)}</button>` + trechos.map((t, i) => {
      const c = estadoCelula(entradas, k, i), topo = entradas[i].canta.get(k)?.topo;
      return `<button type="button" role="cell" class="cel ${c}" data-ir="${i}" aria-label="Trecho ${i + 1}: ${esc(v)} ${c ? (c.includes("entra") ? "entra" : "continua") + (topo ? ", voz de cima" : "") : "não canta"}">${c && topo ? "<b>↑</b>" : ""}</button>` }).join("") + "</div>").join("") +
    `</div><div class="legenda"><span><i class="cel canta entra fim"></i>entra</span><span><i class="cel canta"></i>continua</span><span><b>↑</b>voz de cima</span></div><p class="dica">${eu ? `Mostrando a parte de ${esc(nomes.get(eu))}. Toque no nome de novo para ver todos.` : "Toque no seu nome para ver só a sua parte. Toque num número da barra para ir até ele."}</p>` : "";
  $("mapSections").style.setProperty("--letra", letraTam);
  $("mapSections").innerHTML = trechos.map((t, i) => {
    const prog = Harmonia.transpor(t.progression || "", desvio, tomBase), ac = Harmonia.acordes(prog), e = entradas[i], meu = eu && cantaNo(entradas, eu, i), aberta = abertas.has(i), f = avisoDoTrecho(t, e, nomes, eu);
    return `<section class="mapsection${eu ? (meu ? " meu" : " outro") : ""}" id="trecho${i}"><div class="deixa ${f.tipo}"><span class="num">${i + 1}</span><div class="deixatxt">${f.grande ? `<strong>${esc(f.grande)}</strong>` : ""}${f.menores.map(m => `<span>${esc(m)}</span>`).join("")}${f.topo ? `<span class="cima"><b>↑↑</b> ${esc(f.topo)}</span>` : ""}</div><button type="button" class="editartrecho" data-editar="${i}" aria-label="Editar o trecho ${i + 1}">Editar</button></div><div class="miolo">${prog ? `<div class="progression">${esc(prog)}</div>` : ""}<p class="lyrics">${esc(t.lyrics || "")}</p>${ac.length ? `<button type="button" class="linkbtn" data-vozes="${i}" aria-expanded="${aberta}">${aberta ? "Fechar vozes" : "Abrir vozes destes acordes"}</button>${aberta ? painelVozes(ac, i) : ""}` : ""}</div></section>`;
  }).join("") || '<div class="empty">Este mapa ainda não tem trechos cadastrados.</div>';
  ligar(); ultimaFaixa = ""; seguirFaixa();
}
// ---------- faixa do topo: enquanto a letra rola, mostra quem canta agora e quem vem depois
let ultimaFaixa = "", marcada = false;
function seguirFaixa() {
  marcada = false; const f = $("faixaAgora"), l = $("mapSections"), r = l.getBoundingClientRect(), linha = innerHeight * .4;
  if (!currentSong || $("songView").classList.contains("hidden") || !entradas.length || r.top > 40 || r.bottom < linha) { f.classList.remove("aberta"); f.inert = true; return }
  let i = 0; entradas.forEach((_, n) => { if ($("trecho" + n)?.getBoundingClientRect().top <= linha) i = n });
  f.classList.add("aberta"); f.inert = false; const nomes = cantoresDe(currentSong), eu = nomes.has(minhaVoz) && !ehTodos(minhaVoz) ? minhaVoz : "", chave = [currentSong.id, i, eu].join("|"); if (chave === ultimaFaixa) return; ultimaFaixa = chave;
  const ks = [...entradas[i].canta.keys()], geral = ks.filter(ehTodos), agora = ks.length ? maiuscula(juntar(geral.length ? geral : ks, nomes, eu)) : "Sem voz marcada", d = entradas[i + 1] && avisoDoTrecho(currentSong.sections[i + 1], entradas[i + 1], nomes, eu);
  f.innerHTML = `<div><small>Agora</small><strong>${esc(agora)}</strong></div>` + (d ? `<button type="button" class="${d.tipo}"><small>Depois</small><strong>${esc(d.grande || d.automatico)}</strong></button>` : `<div><small>Depois</small><strong>Fim</strong></div>`);
  const b = f.querySelector("button"); if (b) b.onclick = () => $("trecho" + (i + 1)).scrollIntoView({ behavior: vaiSuave(), block: "start" });
}
const marcarFaixa = () => { if (!marcada) { marcada = true; requestAnimationFrame(seguirFaixa) } };
addEventListener("scroll", marcarFaixa, { passive: true }); addEventListener("resize", marcarFaixa); document.addEventListener("sais:tela", marcarFaixa);
function painelVozes(ac, i) {
  const v = Harmonia.vozes(ac), nota = n => `<td><b>${esc(n.nota)}</b><small>${esc(Harmonia.falado(n.nota))}</small></td>`;
  return `<div class="vozes"><div class="rolagem"><table><thead><tr><th></th>${v.map((x, k) => `<th scope="col"><button type="button" data-acorde="${i},${k}" title="Ouvir só este acorde">${esc(x.acorde)}</button></th>`).join("")}</tr></thead><tbody>` +
    Harmonia.VOZES.map((n, k) => `<tr class="v${k}"><th scope="row"><button type="button" data-linha="${i},${k}" title="Ouvir só esta voz">${n}</button></th>${v.map(x => nota(x.notas[k])).join("")}</tr>`).join("") +
    `</tbody></table></div><div class="vozacoes"><button type="button" class="btn primary" data-tocar="${i}">Ouvir as três vozes</button><button type="button" class="btn" data-parar>Parar</button></div><p class="dica">Toque no nome da voz para ouvir só ela, ou no acorde. As notas saem dos acordes; a melodia pode pedir um ajuste no ouvido.</p></div>`;
}
function ligar() {
  const cada = (q, f) => document.querySelectorAll("#songView " + q).forEach(e => e.onclick = () => f(e.dataset, e)), v = i => Harmonia.vozes(Harmonia.acordes(Harmonia.transpor(currentSong.sections[i].progression, desvio, tomBase)));
  cada("[data-tom]", d => { const n = +d.tom; desvio = n ? desvio + n : 0; if (desvio > 11 || desvio < -11) desvio = 0; guarda.por("tom_" + currentSong.id, desvio); parar(); redesenhar(); $("ferramentas").querySelector(`[data-tom="${n}"]`)?.focus() });
  cada("[data-letra]", d => { letraTam = Math.min(1.7, Math.max(.8, +(letraTam + d.letra * .1).toFixed(1))); guarda.por("letra", letraTam); $("mapSections").style.setProperty("--letra", letraTam) });
  cada("[data-eu]", d => { minhaVoz = minhaVoz === d.eu ? "" : d.eu; guarda.por("minha_voz", minhaVoz); redesenhar() });
  cada("[data-ir]", d => $("trecho" + d.ir).scrollIntoView({ behavior: vaiSuave(), block: "start" })); $("irEnsaios").onclick = () => $("ensaios").scrollIntoView({ behavior: vaiSuave(), block: "start" });
  cada("[data-vozes]", d => { const i = +d.vozes; abertas.has(i) ? abertas.delete(i) : abertas.add(i); parar(); redesenhar() });
  cada("[data-tocar]", d => tocar(v(+d.tocar), [0, 1, 2, 3], +d.tocar));
  cada("[data-linha]", d => { const [i, k] = d.linha.split(",").map(Number); tocar(v(i), [k], i) });
  cada("[data-acorde]", d => { const [i, k] = d.acorde.split(",").map(Number); tocar([v(i)[k]], [0, 1, 2, 3], i, k) });
  cada("[data-parar]", parar); cada("[data-editar]", d => openEditor(currentSong, +d.editar)); $("perguntarMapa").onclick = () => abrirMaestro();
}

// ---------- som: um órgão simples feito na hora (sem arquivo de áudio)
let som = null, tocando = null;
function parar() { if (!tocando) return; clearTimeout(tocando.t); tocando.marcas.forEach(clearTimeout); try { tocando.g.gain.cancelScheduledValues(0); tocando.g.gain.setTargetAtTime(0, som.currentTime, .03); const g = tocando.g; setTimeout(() => g.disconnect(), 300) } catch (e) {} tocando = null; document.querySelectorAll(".soando").forEach(e => e.classList.remove("soando")) }
function tocar(lista, quais, trecho, coluna) {
  parar(); som = som || new (window.AudioContext || window.webkitAudioContext)(); som.resume();
  const g = som.createGain(), f = som.createBiquadFilter(), T = lista.length === 1 ? 2.2 : 1.55, ini = som.currentTime + .06, marcas = []; f.type = "lowpass"; f.frequency.value = 2100; g.gain.value = quais.length > 1 ? .5 : .75; g.connect(f); f.connect(som.destination);
  lista.forEach((x, i) => {
    quais.forEach(q => {
      const m = q === 3 ? x.baixo.midi : x.notas[q].midi, hz = 440 * 2 ** ((m - 69) / 12), t = ini + i * T, e = som.createGain(), pan = som.createStereoPanner ? som.createStereoPanner() : null;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(q === 3 ? .34 : .26, t + .07); e.gain.setValueAtTime(q === 3 ? .3 : .22, t + T - .16); e.gain.linearRampToValueAtTime(0, t + T + .05);
      for (const [mult, vol, tipo] of [[1, 1, "triangle"], [2, .22, "sine"], [3, .07, "sine"]]) { const o = som.createOscillator(), v = som.createGain(); o.type = tipo; o.frequency.value = hz * mult; v.gain.value = vol; o.connect(v); v.connect(e); o.start(t); o.stop(t + T + .1) }
      if (pan) { pan.pan.value = [.35, 0, -.35, 0][q]; e.connect(pan); pan.connect(g) } else e.connect(g);
    });
    marcas.push(setTimeout(() => { document.querySelectorAll(".soando").forEach(e => e.classList.remove("soando")); const c = coluna ?? i; document.querySelectorAll(`#trecho${trecho} .vozes tr > :nth-child(${c + 2})`).forEach(e => e.classList.add("soando")) }, (i * T + .06) * 1000));
  });
  tocando = { g, marcas, t: setTimeout(parar, (lista.length * T + .3) * 1000) };
}
document.addEventListener("sais:tela", e => { if (e.detail !== "songView") parar() });
