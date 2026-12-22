/* ensaios.js — gravar o ensaio na página da música, salvar para a banda e ouvir depois.
   Enquanto grava, cada pedacinho fica guardado no aparelho: se a internet cair ou a página fechar, a gravação não se perde. */
let ensaios = [], estadoEnsaios = "carregando", gravando = null, pendentes = [], tocandoE = null, enviandoE = null, pedindoMic = false;
const somE = new Audio(), prontosE = new Map(), LIMITE_GRAVACAO = 30 * 60, PEDACO = 510000;
const relogio = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
const quandoE = t => { const d = new Date(t * 1000), h = new Date(), dia = x => x.toDateString(); return dia(d) === dia(h) ? "hoje" : dia(d) === dia(new Date(h - 864e5)) ? "ontem" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: d.getFullYear() === h.getFullYear() ? undefined : "2-digit" }) };
const extensao = t => /mp4|m4a|aac/.test(t) ? "m4a" : /ogg/.test(t) ? "ogg" : /mpeg|mp3/.test(t) ? "mp3" : /wav/.test(t) ? "wav" : "webm";
async function apiE(rota, corpo, puro) {
  const h = { "x-senha": encodeURIComponent(guarda.ler("senha_ensaio", "")) }; if (corpo !== undefined && !puro) h["content-type"] = "application/json";
  const r = await fetch("api/ensaios" + rota, corpo === undefined ? { headers: h } : { method: "POST", headers: h, body: puro ? corpo : JSON.stringify(corpo) });
  if (!r.ok) { let m = ""; try { m = (await r.json()).erro } catch (e) {} throw Object.assign(new Error(m || "O servidor não respondeu."), { s: r.status }) }
  return r;
}

// ---------- caixa do aparelho (IndexedDB)
const caixa = new Promise(ok => { try { const p = indexedDB.open("sais_ensaios", 1); p.onupgradeneeded = () => p.result.createObjectStore("g", { keyPath: "id" }); p.onsuccess = () => ok(p.result); p.onerror = () => ok(null) } catch (e) { ok(null) } });
const naCaixa = async (modo, f) => { const b = await caixa; if (!b) return null; return new Promise(ok => { try { const t = b.transaction("g", modo), r = f(t.objectStore("g")); t.oncomplete = () => ok(r.result ?? true); t.onerror = t.onabort = () => ok(null) } catch (e) { ok(null) } }) };
const guardarNaCaixa = g => naCaixa("readwrite", s => s.put({ id: g.id, musica: g.musica, titulo: g.titulo, nota: g.nota, seg: g.seg, tipo: g.tipo, em: g.em, partes: g.partes })), tirarDaCaixa = id => naCaixa("readwrite", s => s.delete(id));

// ---------- lista do servidor
async function buscarEnsaios() {
  try { ensaios = (await (await apiE("")).json()).lista; estadoEnsaios = "ok" } catch (e) { estadoEnsaios = e.s === 401 ? "senha" : e.s === 503 || e.s === 404 ? "desligado" : "erro" }
  mostrarEnsaios(); marcarCartoes();
}
function marcarCartoes() { document.querySelectorAll("[data-song]").forEach(c => { const n = ensaios.filter(e => e.musica === c.dataset.song).length; let m = c.querySelector(".temensaio"); if (!n) return m?.remove(); if (!m) { m = document.createElement("span"); m.className = "temensaio"; c.querySelector(".corpo").append(m) } const t = n + (n === 1 ? " gravação de ensaio" : " gravações de ensaio"); if (m.textContent !== t) m.textContent = t }) }
new MutationObserver(marcarCartoes).observe($("songGrid"), { childList: true });

function mostrarEnsaios() {
  const c = $("ensaios"); if (!currentSong) { c.innerHTML = ""; return }
  if (c.contains(document.activeElement) && document.activeElement.matches("input:not([type=range])")) return;          // não apaga o que a pessoa está escrevendo
  const id = currentSong.id, l = ensaios.filter(e => e.musica === id), p = pendentes.filter(g => g.musica === id), aqui = gravando?.musica === id;
  c.innerHTML = `<div class="ens-topo"><h3>Ensaios</h3>${gravando ? `<span class="muted">${aqui ? "Gravando esta música" : "Gravando " + esc(gravando.titulo)}</span>` : `<div class="grupo"><button type="button" class="btn primary" id="gravarE"${pedindoMic ? " disabled" : ""}><i class="bolinha"></i>Gravar ensaio</button><label class="linkbtn" tabindex="0">Enviar um áudio<input type="file" id="arquivoE" accept="audio/*,.m4a,.mp3,.ogg,.opus,.wav" hidden></label></div>`}</div>` +
    p.map(g => `<form class="ens-novo" data-pend="${g.id}"><p><strong>${g.recuperada ? "Gravação que não tinha sido salva" : "Gravação pronta"}</strong> <span class="muted">${g.seg ? relogio(g.seg) : ""}</span></p>${tocador("p:" + g.id, g.seg)}<div class="two"><label>Nome<input name="nota" maxlength="80" value="${esc(g.nota)}"></label><label>Quem gravou (opcional)<input name="quem" maxlength="40" value="${esc(guarda.ler("quem_grava", ""))}"></label></div>${enviandoE?.id === g.id ? `<p class="ens-envio" role="status"><i style="width:${enviandoE.pct}%"></i><span>Enviando ${enviandoE.pct}%</span></p>` : `<div class="ens-acoes"><button class="btn primary">Salvar para a banda</button><button type="button" class="btn" data-baixar="p:${g.id}">Baixar</button><button type="button" class="btn danger" data-descartar="${g.id}">Descartar</button></div>`}</form>`).join("") +
    (estadoEnsaios === "senha" ? `<form class="ens-senha" id="senhaE"><label>Senha dos ensaios<input name="senha" type="password" autocomplete="off" required></label><button class="btn primary">Entrar</button></form>` :
      estadoEnsaios === "desligado" ? `<p class="dica">O banco dos ensaios ainda não foi ligado. Dá para gravar e baixar no aparelho, mas ainda não dá para salvar para a banda.</p>` : estadoEnsaios === "erro" ? `<p class="dica">Não consegui buscar as gravações. <button type="button" class="linkbtn" id="denovoE">Tentar de novo</button></p>` :
      l.length ? `<ul class="ens-lista">${l.map(e => `<li><div class="ens-nome"><strong>${esc(e.nota || "Ensaio")}</strong><span class="muted">${[quandoE(e.em), e.quem && "por " + e.quem].filter(Boolean).map(esc).join(", ")}</span></div>${tocador(e.id, e.seg)}<div class="ens-mini"><button type="button" class="linkbtn" data-baixar="${e.id}">Baixar</button><button type="button" class="linkbtn" data-apagar="${e.id}">Apagar</button></div></li>`).join("")}</ul>` :
      estadoEnsaios === "ok" && !p.length && !aqui ? `<p class="dica">Nenhuma gravação ainda. Grave a passada da música para a banda ouvir como ficou.</p>` : "");
  pintarTocador();
}
const tocador = (id, seg) => `<div class="toca" data-toca="${id}" data-seg="${seg || 0}"><button type="button" class="btn quad" data-play="${id}" aria-label="Ouvir"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ip" d="M8 5.500v13l11-6.500z"/><path class="is" d="M8 5v14M16 5v14"/></svg></button><input type="range" min="0" max="1000" value="0" aria-label="Posição do áudio"><span class="tempo">${seg ? relogio(seg) : "0:00"}</span></div>`;

// ---------- ouvir
async function audioDe(id, avisa) {
  if (prontosE.has(id)) return prontosE.get(id); let blob, nome, seg;
  if (id.startsWith("p:")) { const g = pendentes.find(x => x.id === id.slice(2)); blob = new Blob(g.partes, { type: g.tipo }); nome = g.nota; seg = g.seg }
  else { const e = ensaios.find(x => x.id === id), l = []; for (let n = 0; n < e.partes; n++) { const t = atob(await (await apiE(`/parte?id=${id}&n=${n}`)).text()), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); l.push(b); avisa?.(Math.round((n + 1) / e.partes * 100)) } blob = new Blob(l, { type: e.tipo }); nome = e.nota || "Ensaio"; seg = e.seg }
  const r = { blob, url: URL.createObjectURL(blob), nome, seg }; prontosE.set(id, r); return r;
}
const pararE = () => { somE.pause(); tocandoE = null; pintarTocador() };
async function ouvir(id) {
  if (tocandoE === id) { somE.paused ? somE.play() : somE.pause(); return }
  parar(); somE.pause(); tocandoE = id; const cx = document.querySelector(`[data-toca="${id}"]`), t = cx?.querySelector(".tempo"); if (navigator.audioSession) navigator.audioSession.type = "playback";
  try { const a = await audioDe(id, p => { if (p < 100 && t) t.textContent = p + "%" }); if (tocandoE !== id) return; somE.src = a.url; await somE.play() } catch (e) { if (tocandoE === id) tocandoE = null; if (e.name !== "AbortError") toast(e.name === "NotSupportedError" ? "Este aparelho não toca esse tipo de áudio. Toque em Baixar." : e.name === "NotAllowedError" ? "Toque de novo para ouvir." : e.message); pintarTocador() }
}
const duracaoE = cx => isFinite(somE.duration) && somE.duration > 0 ? somE.duration : +cx.dataset.seg || 0;
function pintarTocador() { document.querySelectorAll("[data-toca]").forEach(cx => { const eu = cx.dataset.toca === tocandoE, d = eu ? duracaoE(cx) : +cx.dataset.seg, r = cx.querySelector("input"); cx.classList.toggle("tocando", eu && !somE.paused); cx.querySelector("button").setAttribute("aria-label", eu && !somE.paused ? "Pausar" : "Ouvir"); if (!r.matches(":active")) r.value = eu && d ? somE.currentTime / d * 1000 : 0; r.style.setProperty("--p", r.value / 10 + "%"); if (eu && somE.src) cx.querySelector(".tempo").textContent = relogio(somE.currentTime) + " / " + relogio(d); else if (!eu) cx.querySelector(".tempo").textContent = relogio(d) }) }
for (const e of ["play", "pause", "timeupdate", "loadedmetadata"]) somE.addEventListener(e, pintarTocador); somE.addEventListener("ended", () => { tocandoE = null; pintarTocador() });

// ---------- gravar
const melhorTipo = () => ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t)) || "";
async function gravarEnsaio() {
  if (gravando || pedindoMic || !currentSong) return; if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("Este navegador não grava. Use o Chrome ou o Safari atualizado.");
  const s = currentSong; pedindoMic = true; parar(); pararE(); if (navigator.audioSession) navigator.audioSession.type = "auto"; mostrarEnsaios(); let mic;
  // sem "limpeza" de ruído: ela é feita para conversa e estraga canto e violão
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }) } catch (e) { pedindoMic = false; mostrarEnsaios(); return toast(e.name === "NotAllowedError" ? "Libere o microfone para este site nas configurações do navegador." : "Não achei o microfone deste aparelho.") }
  pedindoMic = false; const tipo = melhorTipo(), rec = new MediaRecorder(mic, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: 64000 }), h = new Date();
  const g = gravando = { id: "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), musica: s.id, titulo: s.title, nota: "Ensaio de " + h.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), tipo: (rec.mimeType || tipo || "audio/webm"), em: Date.now(), seg: 0, partes: [], rec, mic };
  let ult = performance.now(); g.conta = setInterval(() => { const n = performance.now(); if (rec.state === "recording") g.seg += (n - ult) / 1000; ult = n; $("barraTempo").textContent = relogio(g.seg); if (g.seg >= LIMITE_GRAVACAO) { toast("Chegou a 30 minutos: parei a gravação."); terminarGravacao() } }, 250);
  rec.ondataavailable = e => { if (e.data.size) { g.partes.push(e.data); guardarNaCaixa(g) } };
  rec.onstop = () => { clearInterval(g.conta); mic.getTracks().forEach(t => t.stop()); g.ctx?.close(); g.trava?.release?.().catch(() => {}); gravando = null; $("barraGravar").hidden = true; document.body.classList.remove("gravando"); if (!g.partes.length) { mostrarEnsaios(); return toast("Não gravou nada. Confira o microfone.") } pendentes.unshift(g); guardarNaCaixa(g); if (currentSong?.id !== g.musica && songs.some(x => x.id === g.musica)) openSong(g.musica); else mostrarEnsaios(); document.querySelector(`[data-pend="${g.id}"]`)?.scrollIntoView({ block: "center" }) };
  mic.getAudioTracks()[0].onended = () => { if (rec.state !== "inactive") terminarGravacao() };
  rec.start(4000); medidor(g); try { g.trava = await navigator.wakeLock?.request("screen") } catch (e) {}
  $("barraNome").textContent = s.title; $("barraTempo").textContent = "0:00"; $("barraAviso").textContent = ""; $("pausarE").textContent = "Pausar"; $("barraGravar").hidden = false; document.body.classList.add("gravando"); mostrarEnsaios();
}
const terminarGravacao = () => { if (gravando && gravando.rec.state !== "inactive") gravando.rec.stop() };
function medidor(g) {
  try {
    g.ctx = new (window.AudioContext || window.webkitAudioContext)(); g.ctx.resume(); const a = g.ctx.createAnalyser(); a.fftSize = 1024; g.ctx.createMediaStreamSource(g.mic).connect(a); const v = new Float32Array(1024), c = $("barraOnda"), x = c.getContext("2d"), alt = Array(40).fill(0); let ult = 0, cheio = 0, mudo = 0;
    const anda = t => {
      if (gravando !== g) return; requestAnimationFrame(anda); if (t - ult < 70) return; ult = t; a.getFloatTimeDomainData(v); let p = 0; for (const n of v) p = Math.max(p, Math.abs(n)); const pausa = g.rec.state === "paused"; if (!pausa) { alt.push(p); alt.shift(); cheio = p > .985 ? 30 : Math.max(0, cheio - 1); mudo = p < .004 ? mudo + 1 : 0 }
      $("barraAviso").textContent = pausa ? "Em pausa" : cheio ? "Muito alto: afaste um pouco o celular" : mudo > 60 ? "Não estou ouvindo nada" : ""; x.clearRect(0, 0, c.width, c.height); x.fillStyle = getComputedStyle(c).color; alt.forEach((n, i) => { const h = Math.max(1, Math.round(Math.sqrt(n) * 9)); for (let k = 0; k < h; k++) x.fillRect(i * 6, c.height / 2 - h * 2.5 + k * 5, 3.500, 3.500) });
    }; requestAnimationFrame(anda);
  } catch (e) {}
}

// ---------- salvar para a banda
async function salvarEnsaio(g, f) {
  if (enviandoE) return; g.nota = f.nota.value.trim() || "Ensaio"; const quem = f.quem.value.trim(); guarda.por("quem_grava", quem); document.activeElement?.blur(); enviandoE = { id: g.id, pct: 0 }; guardarNaCaixa(g); mostrarEnsaios();
  try {
    const blob = new Blob(g.partes, { type: g.tipo }), n = Math.ceil(blob.size / PEDACO), { id } = await (await apiE("", { musica: g.musica, nota: g.nota, quem, seg: g.seg, tipo: g.tipo, tam: blob.size, partes: n })).json();
    for (let i = 0; i < n; i++) {
      const u = new Uint8Array(await blob.slice(i * PEDACO, (i + 1) * PEDACO).arrayBuffer()); let t = ""; for (let k = 0; k < u.length; k += 32768) t += String.fromCharCode(...u.subarray(k, k + 32768));
      for (let v = 1; ; v++) try { await apiE(`/parte?id=${id}&n=${i}`, btoa(t), true); break } catch (e) { if (v >= 4 || e.s && e.s < 500) throw e; await new Promise(r => setTimeout(r, v * 1500)) }
      enviandoE.pct = Math.round((i + 1) / n * 100); const b = document.querySelector(".ens-envio"); if (b) { b.firstChild.style.width = enviandoE.pct + "%"; b.lastChild.textContent = `Enviando ${enviandoE.pct}%` }
    }
    await apiE("/fim", { id }); prontosE.set(id, { blob, url: URL.createObjectURL(blob), nome: g.nota, seg: g.seg }); esquecer(g.id); enviandoE = null; toast("Salvo! A banda já pode ouvir."); await buscarEnsaios();
  } catch (e) { enviandoE = null; if (e.s === 401) estadoEnsaios = "senha"; if (e.s === 503) estadoEnsaios = "desligado"; mostrarEnsaios(); toast(e.s === 401 ? "Digite a senha dos ensaios e salve de novo." : e.s === 503 ? "O banco dos ensaios ainda não foi ligado. Por enquanto, toque em Baixar." : (e.s ? e.message : "Sem internet.") + " A gravação continua guardada neste aparelho.") }
}
function esquecer(id) { if (tocandoE === "p:" + id) pararE(); const u = prontosE.get("p:" + id); if (u) URL.revokeObjectURL(u.url); prontosE.delete("p:" + id); pendentes = pendentes.filter(g => g.id !== id); tirarDaCaixa(id) }
async function receberArquivo(f) {
  if (!f) return; const tipo = (f.type || ({ m4a: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav" })[f.name.split(".").pop().toLowerCase()] || "").replace(/^video\/mp4/, "audio/mp4"); if (!tipo.startsWith("audio/")) return toast("Escolha um arquivo de áudio."); if (f.size > 20e6) return toast("Áudio grande demais. O limite é 20 MB.");
  const seg = await new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(f), fim = v => { URL.revokeObjectURL(u); ok(v) }; a.onloadedmetadata = () => fim(isFinite(a.duration) ? a.duration : 0); a.onerror = () => fim(0); setTimeout(() => fim(0), 4000); a.src = u });
  const g = { id: "g" + Date.now().toString(36), musica: currentSong.id, titulo: currentSong.title, nota: f.name.replace(/\.[^.]+$/, "").slice(0, 80), tipo, em: Date.now(), seg, partes: [f] }; pendentes.unshift(g); guardarNaCaixa(g); mostrarEnsaios();
}
async function baixarE(id) { try { const a = await audioDe(id), l = document.createElement("a"), m = currentSong?.title || "Banda Sais"; l.href = a.url; l.download = `${m} - ${a.nome}`.replace(/[^\p{L}\p{N} _.-]/gu, " ").replace(/\s+/g, " ").trim() + "." + extensao(a.blob.type); l.click() } catch (e) { toast(e.message) } }
const duasVezes = (b, texto) => { if (b.dataset.certeza) return true; b.dataset.certeza = 1; const t = b.textContent; b.textContent = texto; setTimeout(() => { delete b.dataset.certeza; b.textContent = t }, 4000); return false };

$("ensaios").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (b.id === "gravarE") gravarEnsaio(); else if (b.id === "denovoE") buscarEnsaios(); else if (d.play) ouvir(d.play); else if (d.baixar) baixarE(d.baixar);
  else if (d.descartar) { if (duasVezes(b, "Descartar mesmo?")) { esquecer(d.descartar); mostrarEnsaios() } }
  else if (d.apagar && duasVezes(b, "Apagar para todos?")) { try { await apiE("/apagar", { id: d.apagar }); if (tocandoE === d.apagar) pararE(); ensaios = ensaios.filter(x => x.id !== d.apagar); mostrarEnsaios(); marcarCartoes(); toast("Gravação apagada.") } catch (x) { toast(x.message) } }
});
$("ensaios").addEventListener("submit", e => { e.preventDefault(); const f = e.target; if (f.id === "senhaE") { guarda.por("senha_ensaio", f.senha.value); document.activeElement?.blur(); buscarEnsaios().then(() => { if (estadoEnsaios === "senha") toast("Senha errada.") }) } else { const g = pendentes.find(x => x.id === f.dataset.pend); if (g) salvarEnsaio(g, f) } });
$("ensaios").addEventListener("input", e => { const r = e.target; if (r.type === "range") { const cx = r.closest("[data-toca]"); r.style.setProperty("--p", r.value / 10 + "%"); if (cx.dataset.toca === tocandoE) somE.currentTime = r.value / 1000 * duracaoE(cx) } else { const g = pendentes.find(x => x.id === r.closest("[data-pend]")?.dataset.pend); if (g && r.name === "nota") g.nota = r.value } });
$("ensaios").addEventListener("change", e => { if (e.target.id === "arquivoE") receberArquivo(e.target.files[0]) });
$("ensaios").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("label")) e.target.querySelector("input").click() });
$("pararE").onclick = terminarGravacao; $("pausarE").onclick = () => { const r = gravando?.rec; if (!r) return; if (r.state === "recording") { r.pause(); $("pausarE").textContent = "Continuar" } else if (r.state === "paused") { r.resume(); $("pausarE").textContent = "Pausar" } };
document.addEventListener("sais:tela", e => { if (e.detail !== "songView") { pararE(); mostrarEnsaios() } });
document.addEventListener("visibilitychange", async () => { if (!document.hidden && gravando) try { gravando.trava = await navigator.wakeLock?.request("screen") } catch (e) {} });
addEventListener("beforeunload", e => { if (gravando || enviandoE) e.preventDefault() });
naCaixa("readonly", s => s.getAll()).then(l => { if (!Array.isArray(l)) return; pendentes.push(...l.filter(g => g.partes?.length && g.id !== gravando?.id && !pendentes.some(p => p.id === g.id)).sort((a, b) => b.em - a.em).map(g => ({ ...g, recuperada: true }))); if (pendentes.length) { mostrarEnsaios(); setTimeout(() => toast(`Há gravação não salva em “${pendentes[0].titulo}”.`), 1500) } });
buscarEnsaios();
