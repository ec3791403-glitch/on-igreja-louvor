/* vozes.js — a página da música: o mapa (quem canta em cada trecho), o tom, a minha voz e as vozes calculadas com som.
   Nada daqui muda o que está salvo no banco: transpor e abrir vozes é só na tela de quem está olhando. */
const guarda = { ler(k, p) { try { return JSON.parse(localStorage.getItem("sais_" + k)) ?? p } catch (e) { return p } }, por(k, v) { try { localStorage.setItem("sais_" + k, JSON.stringify(v)) } catch (e) {} } };
let desvio = 0, tomBase = null, minhaVoz = guarda.ler("minha_voz", ""), letraTam = guarda.ler("letra", 1), abertas = new Set();
const ehTodos = k => /^(todos|todas|banda|grupo|coro|coral|geral)$/.test(k);
const tomNaTela = () => tomBase ? Harmonia.nomeTom({ pc: (tomBase.pc + desvio + 12) % 12, menor: tomBase.menor }) : "";

function desenharMapa(s) {
  const a = (s.sections || []).flatMap(x => Harmonia.acordes(x.progression));
  tomBase = a.length ? Harmonia.tom(a) : null; desvio = guarda.ler("tom_" + s.id, 0); abertas.clear(); parar(); redesenhar(); window.mostrarEnsaios?.();
}
function redesenhar() {
  const s = currentSong, trechos = s.sections || [], quem = [...cantoresDe(s)], eu = quem.some(q => q[0] === minhaVoz) ? minhaVoz : "";
  const canta = (t, k) => (t.singers || []).some(n => { const x = semAcento(n.name); return x === k || ehTodos(x) });
  $("ferramentas").innerHTML =
    (tomBase ? `<div class="grupo"><span class="rot">Tom</span><button type="button" class="btn quad" data-tom="-1" aria-label="Descer meio tom">−</button><strong class="tomgrande" aria-live="polite">${esc(tomNaTela())}</strong><button type="button" class="btn quad" data-tom="1" aria-label="Subir meio tom">+</button>${desvio ? `<button type="button" class="linkbtn" data-tom="0">voltar ao original (${esc(Harmonia.nomeTom(tomBase))})</button>` : ""}</div>` : "") +
    `<div class="grupo"><span class="rot">Letra</span><button type="button" class="btn quad" data-letra="-1" aria-label="Diminuir a letra">A−</button><button type="button" class="btn quad" data-letra="1" aria-label="Aumentar a letra">A+</button></div>` +
    `<button type="button" class="btn" id="perguntarMapa">Perguntar ao Maestro</button>`;
  $("mapaGrade").innerHTML = quem.length && trechos.length ? `<div class="grade" role="table" aria-label="Quem canta em cada trecho" style="--col:${trechos.length}">` + quem.map(([k, v]) =>
    `<div class="linha${eu && eu !== k && !ehTodos(k) ? " apagada" : ""}" role="row"><button type="button" class="nome" data-eu="${esc(k)}" aria-pressed="${eu === k}">${esc(v)}</button>` + trechos.map((t, i) => {
      const n = (t.singers || []).find(n => semAcento(n.name) === k);
      return `<button type="button" role="cell" class="cel ${n ? (n.top ? "topo" : "canta") : ""}" data-ir="${i}" aria-label="Trecho ${i + 1}: ${esc(v)} ${n ? "canta" + (n.top ? ", voz de cima" : "") : "não canta"}">${n && n.top ? "<b>↑</b>" : ""}</button>` }).join("") + "</div>").join("") +
    `</div><p class="dica">${eu ? `Destacando os trechos de ${esc(quem.find(q => q[0] === eu)[1])}. Toque no nome para voltar.` : "Toque no seu nome para destacar só os seus trechos. ↑ é a voz de cima."}</p>` : "";
  $("mapSections").style.setProperty("--letra", letraTam);
  $("mapSections").innerHTML = trechos.map((t, i) => {
    const prog = Harmonia.transpor(t.progression || "", desvio, tomBase), ac = Harmonia.acordes(prog), meu = eu && canta(t, eu), aberta = abertas.has(i);
    return `<section class="mapsection${eu ? (meu ? " meu" : " outro") : ""}" id="trecho${i}"><div class="margem"><span class="num">${i + 1}</span>${(t.singers || []).map(n => `<span class="singer${eu && semAcento(n.name) === eu ? " sou" : ""}">${esc(n.name)}${n.top ? ' <span class="arrow">↑↑</span>' : ""}</span>`).join("")}</div><div class="miolo">${prog ? `<div class="progression">${esc(prog)}</div>` : ""}<p class="lyrics">${esc(t.lyrics || "")}</p>${ac.length ? `<button type="button" class="linkbtn" data-vozes="${i}" aria-expanded="${aberta}">${aberta ? "Fechar vozes" : "Abrir vozes destes acordes"}</button>${aberta ? painelVozes(ac, i) : ""}` : ""}</div></section>`;
  }).join("") || '<div class="empty">Este mapa ainda não tem trechos cadastrados.</div>';
  ligar();
}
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
  cada("[data-ir]", d => $("trecho" + d.ir).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
  cada("[data-vozes]", d => { const i = +d.vozes; abertas.has(i) ? abertas.delete(i) : abertas.add(i); parar(); redesenhar() });
  cada("[data-tocar]", d => tocar(v(+d.tocar), [0, 1, 2, 3], +d.tocar));
  cada("[data-linha]", d => { const [i, k] = d.linha.split(",").map(Number); tocar(v(i), [k], i) });
  cada("[data-acorde]", d => { const [i, k] = d.acorde.split(",").map(Number); tocar([v(i)[k]], [0, 1, 2, 3], i, k) });
  cada("[data-parar]", parar); $("perguntarMapa").onclick = () => abrirMaestro();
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
