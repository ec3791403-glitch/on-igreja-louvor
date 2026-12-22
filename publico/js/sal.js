/* sal.js — o sal dentro do site, com moderação:
   1. formarTitulo(): o título se forma aos poucos, grão por grão, e depois vira letra lisa (fica fácil de ler);
   2. dunaDeSal(): um montinho fino de sal no pé do topo da página inicial.
   As cores vêm do painel. Para quem desligou animações no aparelho, os grãos não caem: só vão aparecendo no lugar. */
const SAL = { calmo: matchMedia("(prefers-reduced-motion: reduce)").matches, off: "#f7f8f3", azul: "#8ccbee" };
const sorte = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
function pintarSal() {
  const e = getComputedStyle(document.documentElement), v = n => e.getPropertyValue(n).trim();
  SAL.off = v("--ink") || SAL.off; SAL.azul = v("--accent") || SAL.azul; document.querySelectorAll("canvas.duna").forEach(dunaDeSal);
}
function dunaDeSal(c) {
  const L = c.clientWidth, A = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!L || !A) return;
  c.width = L * d; c.height = A * d; const x = c.getContext("2d"), s = sorte(9); x.scale(d, d);
  const topo = p => A * (.5 - .24 * Math.sin(p * 2.1 + .5) - .12 * Math.sin(p * 5.3 + 2)), n = Math.min(5200, L * 4.2);
  for (let i = 0; i < n; i++) {
    const a = s() * L, base = topo(a / L * 3), y = base + (A - base) * Math.pow(s(), 3.2); if (y > A) continue;
    x.fillStyle = s() < .3 ? SAL.azul : SAL.off; x.globalAlpha = Math.max(0, (1 - (y - base) / (A - base + 1)) ** 1.6 * (.35 + s() * .5)); const t = .9 + s() * 1.1; x.fillRect(a, y, t, t);
  }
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
