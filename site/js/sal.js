/* sal.js — o sal do site. Faz três coisas, sempre com as cores escolhidas no painel:
   1. pintarSal(): desenha "azulejos" de grãos que o CSS usa nos quadradinhos do mapa, nas linhas e no fundo;
   2. tituloDeSal(): escreve um título com grãos que caem no lugar e fogem do dedo (ou do mouse);
   3. dunaDeSal(): o montinho de sal no pé do topo e do rodapé.
   Quando nada se mexe, nada gasta bateria: o desenho só roda enquanto há grão em movimento. */
const SAL = { calmo: matchMedia("(prefers-reduced-motion: reduce)").matches, off: "#f7f8f3", azul: "#8ccbee" };
const sorte = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
function grao(x, cx, cy, t, r) { x.save(); x.translate(cx, cy); x.rotate(r); x.fillRect(-t / 2, -t / 2, t, t); x.restore() }

function azulejo(cor, lado, quantos, tam, semente, forca = 1) {          // um quadrado de grãos que emenda nas bordas
  const c = document.createElement("canvas"), k = 2, x = c.getContext("2d"), s = sorte(semente); c.width = c.height = lado * k; x.scale(k, k); x.fillStyle = cor;
  for (let i = 0; i < quantos; i++) {
    const a = s() * lado, b = s() * lado, t = tam * (.55 + s() * .8), r = s() * 6.3; x.globalAlpha = forca * (.55 + s() * .45);
    for (const dx of [0, lado, -lado]) for (const dy of [0, lado, -lado]) if (a + dx > -4 && a + dx < lado + 4 && b + dy > -4 && b + dy < lado + 4) grao(x, a + dx, b + dy, t, r);
  }
  return `url(${c.toDataURL("image/png")})`;
}
let corPintada = "";
function pintarSal() {
  const e = getComputedStyle(document.documentElement), v = n => e.getPropertyValue(n).trim(); SAL.off = v("--ink") || SAL.off; SAL.azul = v("--accent") || SAL.azul;
  if (corPintada !== SAL.off + SAL.azul) {
    corPintada = SAL.off + SAL.azul; const R = document.documentElement.style;
    R.setProperty("--sal-off", azulejo(SAL.off, 72, 1500, 2.1, 7)); R.setProperty("--sal-azul", azulejo(SAL.azul, 72, 1500, 2.1, 21)); R.setProperty("--sal-ralo", azulejo(SAL.azul, 72, 90, 1.7, 33, .5)); R.setProperty("--sal-chao", azulejo(SAL.off, 260, 62, 1.7, 45, .2));
    R.setProperty("--sal-linha", azulejo(SAL.azul, 90, 3300, 1.7, 58, .75));
  }
  document.querySelectorAll("canvas.duna").forEach(dunaDeSal); TITULOS.forEach(t => t.refazer(false));
}

function dunaDeSal(c) {
  const L = c.clientWidth, A = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!L || !A) return;
  c.width = L * d; c.height = A * d; const x = c.getContext("2d"), s = sorte(+c.dataset.semente || 9); x.scale(d, d);
  const topo = p => A * (.46 - .2 * Math.sin(p * 2.1 + .5) - .11 * Math.sin(p * 5.3 + 2) - .035 * Math.sin(p * 13)), n = Math.min(26000, L * A / 5.2);
  for (let i = 0; i < n; i++) {
    const a = s() * L, base = topo(a / L * 3), prof = Math.pow(s(), 1.7), y = base + (A - base) * prof + (s() < .05 ? -s() * 22 : 0); if (y > A) continue;
    x.fillStyle = s() < .27 ? SAL.azul : SAL.off; x.globalAlpha = Math.max(0, Math.min(1, (1 - (y - base) / (A - base + 1)) ** 1.25 * (.55 + s() * .45))); grao(x, a, y, 1.1 + s() * 1.7, s() * 6.3);
  }
}

const TITULOS = new Set();
function tituloDeSal(h, duasCores) {
  const pai = h.parentElement, c = document.createElement("canvas"), x = c.getContext("2d"), F = 46; c.className = "titulosal"; c.setAttribute("aria-hidden", "true"); h.after(c);
  let g = [], L = 0, A = 0, d = 1, rodando = false, inicio = 0, dedo = null, chave = "";
  function letras() {                                         // onde o navegador colocou cada letra
    const no = h.firstChild, r = document.createRange(), b = h.getBoundingClientRect(), e = getComputedStyle(h), l = []; if (!no || no.nodeType !== 3) return { l, e };
    const t = no.data, ultima = duasCores ? t.trimEnd().lastIndexOf(" ") : -1;
    for (let i = 0; i < t.length; i++) { if (!t[i].trim()) continue; r.setStart(no, i); r.setEnd(no, i + 1); const q = r.getClientRects()[0]; if (q) l.push([t[i], q.left - b.left + F, q.top - b.top + F, ultima > 0 && i > ultima]) }
    return { l, e };
  }
  async function refazer(cair) {
    if (!h.offsetWidth) return; try { await document.fonts.load(`800 40px Bricolage`) } catch (e) {} if (!h.offsetWidth) return;
    L = h.offsetWidth + F * 2; A = h.offsetHeight + F * 2; const nova = [h.textContent, L, A, corPintada].join(); if (nova === chave && !cair) return; chave = nova;
    d = Math.min(devicePixelRatio || 1, 2); c.width = L * d; c.height = A * d; Object.assign(c.style, { width: L + "px", height: A + "px", left: h.offsetLeft - F + "px", top: h.offsetTop - F + "px" });
    const { l, e } = letras(), tam = parseFloat(e.fontSize); if (!l.length) { h.classList.remove("desalgada"); g = []; return }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, A); x.font = `${e.fontWeight} ${tam}px Bricolage, sans-serif`; x.textBaseline = "alphabetic"; const sobe = x.measureText("M").fontBoundingBoxAscent || tam * .93;
    for (const [s, a, b, az] of l) { x.fillStyle = az ? "#00f" : "#f00"; x.fillText(s, a, b + sobe) }
    const img = x.getImageData(0, 0, c.width, c.height).data, passo = Math.max(1.35, Math.min(tam / 36, 2.7)), cheio = tam < 60 ? 1.28 : 1.05; g = [];
    for (let b = 0; b < A; b += passo) for (let a = 0; a < L; a += passo) { const k = ((b * d | 0) * c.width + (a * d | 0)) * 4; if (img[k + 3] > 120) g.push({ X: a + (Math.random() - .5) * passo * .7, Y: b + (Math.random() - .5) * passo * .7, az: img[k + 2] > 128, t: passo * cheio * (.75 + Math.random() * .45), r: Math.random() * 6.3, x: 0, y: 0, vx: 0, vy: 0, luz: .72 + Math.random() * .28, de: -20 - Math.random() * (A * .7), esp: a / L * 380 + Math.random() * 260 }) }
    h.classList.add("desalgada"); if (cair && !SAL.calmo) { inicio = performance.now(); acordar() } else { inicio = 0; g.forEach(p => { p.x = p.X; p.y = p.Y }); desenhar() }
  }
  function desenhar() {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    for (const az of [false, true]) { x.fillStyle = az ? SAL.azul : SAL.off; for (const p of g) if (p.az === az && p.y > -9) { const co = Math.cos(p.r) * d, se = Math.sin(p.r) * d; x.globalAlpha = p.luz; x.setTransform(co, se, -se, co, p.x * d, p.y * d); x.fillRect(-p.t / 2, -p.t / 2, p.t, p.t) } }
    x.globalAlpha = 1;
  }
  function quadro(t) {
    let vivo = false; const caindo = inicio && t - inicio < 1500;
    for (const p of g) {
      if (caindo) { const q = Math.max(0, Math.min(1, (t - inicio - p.esp) / 620)); p.x = p.X; p.y = q ? p.de + (p.Y - p.de) * q * q : -99; vivo = true; continue }
      if (dedo) { const a = p.x - dedo.x, b = p.y - dedo.y, q = a * a + b * b, R = dedo.r; if (q < R * R) { const m = Math.sqrt(q) || 1, f = (1 - m / R) * 2.6; p.vx += a / m * f; p.vy += b / m * f } }
      p.vx = (p.vx + (p.X - p.x) * .035) * .86; p.vy = (p.vy + (p.Y - p.y) * .035) * .86; p.x += p.vx; p.y += p.vy; p.r += p.vx * .03;
      if (Math.abs(p.vx) + Math.abs(p.vy) > .02 || Math.abs(p.X - p.x) > .3) vivo = true;
    }
    if (!caindo) inicio = 0; desenhar(); if (vivo || dedo) requestAnimationFrame(quadro); else rodando = false;
  }
  const acordar = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro) } };
  const mexe = e => { if (SAL.calmo || !g.length) return; const b = c.getBoundingClientRect(), n = { x: e.clientX - b.left, y: e.clientY - b.top, r: Math.min(64, A * .3) }; dedo = n.x > -30 && n.y > -30 && n.x < L + 30 && n.y < A + 30 ? n : null; if (dedo) acordar() };
  pai.addEventListener("pointermove", mexe); pai.addEventListener("pointerdown", mexe); for (const n of ["pointerleave", "pointerup", "pointercancel"]) pai.addEventListener(n, () => dedo = null);
  new ResizeObserver(() => refazer(false)).observe(h); new MutationObserver(() => refazer(true)).observe(h, { childList: true, characterData: true, subtree: true });
  const eu = { refazer, h }; TITULOS.add(eu); return eu;
}
let larguraVista = innerWidth; addEventListener("resize", () => { if (innerWidth !== larguraVista) { larguraVista = innerWidth; document.querySelectorAll("canvas.duna").forEach(dunaDeSal) } });
const salDoTopo = tituloDeSal(document.getElementById("heroTitle"), true), salDaMusica = tituloDeSal(document.getElementById("songTitle"), false), salDoSobre = tituloDeSal(document.querySelector("#aboutView .songtitle"), false);
document.addEventListener("sais:tela", e => requestAnimationFrame(() => { if (e.detail === "homeView") { salDoTopo.refazer(false); document.querySelectorAll("canvas.duna").forEach(dunaDeSal) } if (e.detail === "songView") salDaMusica.refazer(true); if (e.detail === "aboutView") salDoSobre.refazer(true) }));
