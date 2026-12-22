/* abertura.js — "Banda Sais" se formando com grãos de sal.
   Como funciona: escrevo o nome num desenho escondido, leio onde tem tinta, e cada pontinho vira o destino de um grão.
   "Banda" em off white, "Sais" em azul claro. Um toque pula.
   Aparelho com animações desligadas: os grãos não caem, mas o nome também se forma aos poucos, letra por letra. */
const tocarAbertura = (() => {
  const TELA = document.getElementById("abertura"), CV = TELA.querySelector("canvas"), X = CV.getContext("2d");
  const OFF = "#f7f8f3", AZUL = "#8ccbee", FUNDO = "#0c2231"; let rodada = 0;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  function fechar(id) {
    if (id !== rodada) return; rodada++;
    TELA.classList.add("subindo"); setTimeout(() => document.dispatchEvent(new Event("sais:abriu")), calmo ? 0 : 260);
    setTimeout(() => { TELA.classList.remove("subindo"); document.documentElement.classList.remove("abrindo") }, calmo ? 0 : 720);
  }
  function letreiro(L, A) {                                   // mede e posiciona o nome (duas linhas no celular)
    const linhas = L < A * .9 ? [["Banda", OFF], ["Sais", AZUL]] : [["Banda", OFF, 1], ["Sais", AZUL]];
    const emUma = linhas[0][2], fonte = t => `800 ${t}px Bricolage, sans-serif`; let t = 100; X.font = fonte(t);
    const larg = () => emUma ? X.measureText("Banda Sais").width : X.measureText("Banda").width;
    t = Math.min(t * (L * (emUma ? .74 : .8)) / larg(), A * (emUma ? .5 : .3)); X.font = fonte(t);
    if (emUma) { const x = (L - larg()) / 2, y = A / 2 + t * .33; return { fonte: fonte(t), t, p: [["Banda", OFF, x, y], ["Sais", AZUL, x + X.measureText("Banda ").width, y]] } }
    const x = (L - larg()) / 2; return { fonte: fonte(t), t, p: [["Banda", OFF, x, A / 2 - t * .08], ["Sais", AZUL, x, A / 2 + t * .8]] };
  }
  const escrever = l => { X.font = l.fonte; X.textBaseline = "alphabetic"; for (const [s, c, x, y] of l.p) { X.fillStyle = c; X.fillText(s, x, y) } };
  return async function tocar() {
    const id = ++rodada; document.documentElement.classList.add("abrindo"); TELA.classList.remove("subindo");
    document.getElementById("pularAbertura").onclick = TELA.onclick = () => fechar(id);
    await Promise.race([document.fonts.load("800 100px Bricolage", "Banda Sais").catch(() => {}), dorme(1500)]); if (id !== rodada) return;
    const L = innerWidth, A = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    CV.width = L * d; CV.height = A * d; X.setTransform(d, 0, 0, d, 0, 0);
    const l = letreiro(L, A), limpar = () => { X.globalAlpha = 1; X.fillStyle = FUNDO; X.fillRect(0, 0, L, A) };
    // onde tem tinta?
    X.clearRect(0, 0, L, A); escrever(l);
    const img = X.getImageData(0, 0, CV.width, CV.height).data, passo = Math.max(2.4, Math.sqrt(l.t * l.t * 1.9 / (L < 700 ? 3000 : 5600))), graos = [];
    const x0 = Math.min(...l.p.map(p => p[2])), larg = L - 2 * x0;
    for (let y = 0; y < A; y += passo) for (let x = 0; x < L; x += passo) {
      const k = ((y * d | 0) * CV.width + (x * d | 0)) * 4; if (img[k + 3] < 130) continue;
      const linha2 = l.p[1][3] !== l.p[0][3] && y > l.p[0][3] + l.t * .1, ordem = (x - x0) / larg * (linha2 ? .55 : 1) + (linha2 ? .45 : 0);
      graos.push({ x, y, azul: img[k] < 190, t: passo * (.62 + Math.random() * .5), giro: Math.random() * 6.3, volta: (Math.random() - .5) * 9,
        de: x + (Math.random() - .5) * L * .22, alto: -A * (.08 + Math.random() * .75), espera: ordem * 2300 + (1 - (y - l.p[linha2 ? 1 : 0][3] + l.t * .8) / l.t) * 380 + Math.random() * 380, dura: 700 + Math.random() * 380, quica: 3 + Math.random() * 9 });
    }
    let t0 = 0; const PRONTO = Math.max(...graos.map(g => g.espera + g.dura)) + 280, SEGURA = PRONTO + 1500;
    function quadro(t) {
      if (id !== rodada) return; t0 = t0 || t; const e = t - t0; limpar();
      const nitido = Math.max(0, Math.min(1, (e - PRONTO) / 450));
      if (nitido < 1) for (const cor of [0, 1]) {
        X.fillStyle = cor ? AZUL : OFF;
        for (const g of graos) {
          if (g.azul != cor) continue; const p = (e - g.espera) / g.dura; if (p <= 0) continue;
          let x = g.x, y = g.y, r = 0;
          if (calmo) { X.globalAlpha = Math.min(1, p); X.fillRect(x - g.t / 2, y - g.t / 2, g.t, g.t); X.globalAlpha = 1; continue }
          if (p < 1) { const q = p * p, s = 1 - (1 - p) ** 3; x = g.de + (g.x - g.de) * s; y = g.alto + (g.y - g.alto) * q; r = g.giro + g.volta * p }
          else { const b = (e - g.espera - g.dura) / 260; if (b < 1) y -= Math.sin(b * Math.PI) * g.quica * (1 - b); r = g.giro * Math.max(0, 1 - b) }
          if (Math.abs(r) < .02) X.fillRect(x - g.t / 2, y - g.t / 2, g.t, g.t);
          else { const c = Math.cos(r) * d, n = Math.sin(r) * d; X.setTransform(c, n, -n, c, x * d, y * d); X.fillRect(-g.t / 2, -g.t / 2, g.t, g.t); X.setTransform(d, 0, 0, d, 0, 0) }
        }
      }
      if (nitido > 0) {
        X.globalAlpha = nitido; escrever(l); X.globalAlpha = 1;
        const b = (e - PRONTO - 300) / 750; if (b > 0 && b < 1) {          // um brilho passa pelas letras, como luz no cristal
          X.save(); X.globalCompositeOperation = "source-atop"; const cx = x0 - 120 + (larg + 240) * b, gr = X.createLinearGradient(cx - 70, 0, cx + 70, 40);
          gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(.5, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          X.font = l.fonte; X.fillStyle = gr; for (const [s, , x, y] of l.p) X.fillText(s, x, y); X.restore();
        }
      }
      if (e < SEGURA) requestAnimationFrame(quadro); else fechar(id);
    }
    requestAnimationFrame(quadro);
    setTimeout(() => fechar(id), 12000);                          // garantia: nunca prende ninguém na abertura
  };
})();
if (document.documentElement.classList.contains("abrindo")) tocarAbertura();
document.addEventListener("keydown", e => { if (document.documentElement.classList.contains("abrindo") && ["Escape", "Enter", " "].includes(e.key)) { e.preventDefault(); document.getElementById("pularAbertura").click() } });
