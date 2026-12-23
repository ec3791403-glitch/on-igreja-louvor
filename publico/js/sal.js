/* sal.js — o sal dentro do site, com moderação:
   1. formarTitulo(): o título se forma aos poucos, grão por grão, e depois vira letra lisa (fica fácil de ler);
   2. as dunas do topo da página inicial, que andam: o vento empurra os grãos e a duna inteira vai junto.
   As cores vêm do painel. Para quem desligou animações no aparelho, os grãos não caem: só vão aparecendo no lugar. */
const SAL = { calmo: matchMedia("(prefers-reduced-motion: reduce)").matches, off: "#f7f8f3", azul: "#8ccbee" };
const sorte = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
function pintarSal() {
  const e = getComputedStyle(document.documentElement), v = n => e.getPropertyValue(n).trim();
  SAL.off = v("--ink") || SAL.off; SAL.azul = v("--accent") || SAL.azul; document.querySelectorAll("canvas.duna").forEach(dunaDeSal);
}
/* A areia andando. Duas dunas (a de trás azul, a da frente off white). Cada grão corre pela superfície, a duna caminha mais devagar
   e alguns grãos dão pulinhos no vento. Só desenha quando está na tela. Com "reduzir movimento" ligado, anda bem devagar. */
const dunas = new Map(), PASSO = 1000 / 30;
const onda = (x, a) => { const p = x / 78 + a; return .5 * Math.sin(p + .55 * Math.sin(p)) + .22 * Math.sin(x / 31 + a * 2.1) };
function dunaDeSal(c) {
  const L = c.clientWidth, A = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!L || !A) return;
  let D = dunas.get(c); if (!D) { D = { c, x: c.getContext("2d"), t: 0, ultimo: 0, vendo: true }; dunas.set(c, D); new IntersectionObserver(l => { D.vendo = l.at(-1).isIntersecting; if (D.vendo) andar(D) }).observe(c) }
  c.width = L * d; c.height = A * d; const s = sorte(9), n = Math.min(4200, L * 5); Object.assign(D, { L, A, d, g: [] });
  for (let i = 0; i < n; i++) { const tras = i < n * .34, q = Math.pow(s(), 2.6), voa = !tras && s() < .012; D.g.push({ x: s() * L, q, tras, voa, f: s() * 6.28, h: 3 + s() * 8, v: voa ? 46 + s() * 40 : 13 + (1 - q) * (1 - q) * (12 + s() * 26), t: (tras ? .8 : .9) + s() * 1.1, a: .5 + s() * .6, azul: tras ? s() < .8 : s() < .22 }) }
  D.g.sort((a, b) => a.azul - b.azul); desenharDuna(D); andar(D);
}
function desenharDuna(D) {
  const { x, L, A, d, g, t } = D; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, A); let cor = null;
  for (const p of g) {
    if (p.azul !== cor) { cor = p.azul; x.fillStyle = cor ? SAL.azul : SAL.off }
    const a = (p.x + p.v * t) % L, w = p.tras ? a + 130 : a, fase = -(p.tras ? 7 : 12) * t / 78, y0 = p.tras ? A * .34 : A * .52, alt = A * (p.tras ? .2 : .22), h = onda(w, fase), base = y0 - alt * h;
    // o lado virado para o vento fica mais claro: é o que dá volume
    const luz = .5 + .5 * Math.max(-1, Math.min(1, (onda(w + 5, fase) - h) * 7)), fundo = A - base;
    let y = base + p.q * fundo, al = p.a * (1 - p.q) ** 1.5 * (.45 + .65 * luz) * (p.tras ? .3 : .5);
    if (p.voa) { y = base - Math.abs(Math.sin(t * 1.5 + p.f)) * p.h; al = p.a * .55 }
    const borda = Math.min(1, a / 14, (L - a) / 14); if (al * borda < .02) continue;
    x.globalAlpha = Math.min(1, al * borda); x.fillRect(a, y, p.t, p.t);
  }
  x.globalAlpha = 1;
}
function andar(D) {
  if (D.ligada) return; D.ligada = true; D.ultimo = 0;
  const quadro = agora => {
    if (!D.vendo || !D.c.clientWidth) { D.ligada = false; return }
    requestAnimationFrame(quadro); if (!D.ultimo) D.ultimo = agora; const dt = agora - D.ultimo; if (dt < PASSO - 2) return;
    D.ultimo = agora; D.t += Math.min(dt, 100) / 1000 * (SAL.calmo ? .25 : .45); desenharDuna(D);
  };
  requestAnimationFrame(quadro);
}

// Título que se forma com grãos. duasCores: a última palavra fica em azul claro, como na abertura.
function tituloDeSal(h, duasCores) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), F = 40; c.className = "titulosal"; c.setAttribute("aria-hidden", "true"); let vez = 0, ultimo = null;
  function colorir() {
    const t = h.textContent, k = t.trimEnd().lastIndexOf(" "); if (!duasCores || k < 1 || h.querySelector("span")) return;
    const s = document.createElement("span"); s.className = "azulclaro"; s.textContent = t.slice(k + 1); h.textContent = t.slice(0, k + 1); h.append(s);
  }
  async function formar() {
    const id = ++vez; colorir(); ultimo = h.textContent; c.remove(); h.classList.remove("formando"); if (!h.offsetWidth || !ultimo.trim()) return;
    h.classList.add("formando"); const acabar = () => { if (id === vez) { h.classList.remove("formando"); c.classList.add("sumindo"); setTimeout(() => id === vez && c.remove(), 450) } };
    try {
      await Promise.race([document.fonts.load("800 40px Bricolage"), new Promise(r => setTimeout(r, 1200))]); if (id !== vez) return;
      const L = h.offsetWidth + F * 2, A = h.offsetHeight + F * 2, d = Math.min(devicePixelRatio || 1, 2), e = getComputedStyle(h), tam = parseFloat(e.fontSize), b = h.getBoundingClientRect();
      c.width = L * d; c.height = A * d; c.classList.remove("sumindo"); Object.assign(c.style, { width: L + "px", height: A + "px", left: h.offsetLeft - F + "px", top: h.offsetTop - F + "px" }); h.after(c);
      x.setTransform(d, 0, 0, d, 0, 0); x.font = `${e.fontWeight} ${tam}px Bricolage, sans-serif`; const sobe = x.measureText("M").fontBoundingBoxAscent || tam * .93, r = document.createRange();
      for (const no of [...h.childNodes].map(n => n.nodeType === 3 ? n : n.firstChild)) for (let i = 0; no && i < no.data.length; i++) {
        if (!no.data[i].trim()) continue; r.setStart(no, i); r.setEnd(no, i + 1); const q = r.getClientRects()[0]; if (!q) continue;
        x.fillStyle = no.parentNode === h ? "#f00" : "#00f"; x.fillText(no.data[i], q.left - b.left + F, q.top - b.top + F + sobe);
      }
      const img = x.getImageData(0, 0, c.width, c.height).data, passo = Math.max(1.6, Math.min(tam / 32, 3)), g = [];
      for (let y = 0; y < A; y += passo) for (let a = 0; a < L; a += passo) { const k = ((y * d | 0) * c.width + (a * d | 0)) * 4; if (img[k + 3] > 120) g.push({ x: a, y, az: img[k + 2] > 128, t: passo * (.85 + Math.random() * .4), de: -20 - Math.random() * A * .6, esp: a / L * 1000 + (1 - y / A) * 260 + Math.random() * 240 }) }
      const t0 = performance.now();
      const quadro = t => {
        if (id !== vez) return; let falta = false; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, A);
        for (const az of [false, true]) { x.fillStyle = az ? SAL.azul : SAL.off; for (const p of g) { if (p.az !== az) continue; const q = (t - t0 - p.esp) / 560; if (q < 1) falta = true; if (q <= 0) continue; const m = Math.min(1, q); x.globalAlpha = SAL.calmo ? m : Math.min(1, m * m * 1.6); x.fillRect(p.x, SAL.calmo ? p.y : p.de + (p.y - p.de) * m * m, p.t, p.t) } }
        falta ? requestAnimationFrame(quadro) : acabar();
      };
      requestAnimationFrame(quadro); setTimeout(acabar, 4500);
    } catch (erro) { console.error(erro); acabar() }
  }
  new MutationObserver(() => { if (h.textContent !== ultimo) formar() }).observe(h, { childList: true, characterData: true, subtree: true });
  colorir(); ultimo = h.textContent; return formar;
}
const formarTopo = tituloDeSal(document.getElementById("heroTitle"), true), formarMusica = tituloDeSal(document.getElementById("songTitle"), false), formarSobre = tituloDeSal(document.querySelector("#aboutView .songtitle"), false);
let larguraVista = innerWidth; addEventListener("resize", () => { if (innerWidth !== larguraVista) { larguraVista = innerWidth; document.querySelectorAll("canvas.duna").forEach(dunaDeSal) } });
document.addEventListener("sais:abriu", () => formarTopo());
document.addEventListener("sais:tela", e => requestAnimationFrame(() => { if (e.detail === "homeView") document.querySelectorAll("canvas.duna").forEach(dunaDeSal); if (e.detail === "songView") formarMusica(); if (e.detail === "aboutView") formarSobre() }));
