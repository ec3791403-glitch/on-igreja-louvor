/* harmonia.js — a "calculadora" de música do site.
   Analogia: a IA é o professor que explica; este arquivo é a calculadora que acerta a conta.
   Aqui não tem inteligência artificial: são regras de teoria musical, então o resultado é sempre o mesmo e sempre certo.
   É usado na página (transpor, abrir vozes, tocar) e também no servidor (_worker.js), para a IA não chutar nota. */
const Harmonia = (() => {
  const SUS = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"], BEM = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
  const LETRA = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
  const NOME = { C:"Dó", D:"Ré", E:"Mi", F:"Fá", G:"Sol", A:"Lá", B:"Si" };
  const COM_BEMOL = new Set([5, 10, 3, 8, 1]);            // F, Bb, Eb, Ab, Db maiores
  const mod = n => ((n % 12) + 12) % 12;
  const classe = nota => mod(LETRA[nota[0]] + (nota[1] === "#" ? 1 : nota[1] === "b" ? -1 : 0));
  const usaBemol = tom => COM_BEMOL.has(tom.menor ? mod(tom.pc + 3) : tom.pc);
  const escrever = (pc, bemol) => (bemol ? BEM : SUS)[mod(pc)];
  const falado = nota => NOME[nota[0]] + (nota[1] === "#" ? "♯" : nota[1] === "b" ? "♭" : "");
  const nomeTom = t => escrever(t.pc, usaBemol(t)) + (t.menor ? "m" : "");

  // ---------- ler acordes: "G – D/F# – Em7 – C9", "| A | Bm7 | D4 |", "7M", "m7(b5)", "sus4"
  const RE = /(^|[^A-Za-zÀ-ÿ#♯♭])([A-G][#b]?)((?:maj|min|m|M|dim|aug|sus|add|°|º|ø|\+|\d+|\((?:[#b]?\d+[,\/ ]?|sus\d?|add\d+|maj\d?|omit\d)+\)|[#b](?=\d)|-(?=5\b))*)(?:\/([A-G][#b]?|\d{1,2}))?(?![A-Za-zÀ-ÿ#])/g;
  function acordes(texto) {
    const t = String(texto || "").replace(/♯/g, "#").replace(/♭/g, "b"), lista = [];
    RE.lastIndex = 0; let m;
    while ((m = RE.exec(t))) {
      const ini = m.index + m[1].length, baixo = m[4] && /[A-G]/.test(m[4]) ? m[4] : "";
      const q = m[3] + (m[4] && !baixo ? "/" + m[4] : "");
      lista.push({ ini, fim: m.index + m[0].length, texto: t.slice(ini, m.index + m[0].length), raiz: m[2], tipo: q, baixo, ...intervalos(q), pc: classe(m[2]), pcBaixo: baixo ? classe(baixo) : classe(m[2]) });
      RE.lastIndex = m.index + m[0].length;                // o separador seguinte ainda vale para o próximo acorde
    }
    return lista;
  }
  function intervalos(q) {
    const menor = /^(m(?!aj)|min)/.test(q), dim = /dim|°|º/.test(q), meio = /ø|b5|-5/.test(q), aum = /aug|\+|#5/.test(q);
    const sus2 = /sus2|^2$/.test(q), sus4 = !sus2 && /sus|^7?4$|\(4\)|^4/.test(q);
    const terca = sus2 ? 2 : sus4 ? 5 : menor || dim || /ø/.test(q) ? 3 : 4;
    const quinta = dim || meio ? 6 : aum ? 8 : 7;
    let setima = null;
    if (/maj7|M7|7M|7\+|maj9|maj$/.test(q)) setima = 11; else if (dim && /7/.test(q)) setima = 9; else if (/7|ø|(^|[^d\/#b(\d])(9|11|13)/.test(q) && !/add|^m?9$|6/.test(q)) setima = 10;
    const nona = /9/.test(q) ? (/b9/.test(q) ? 1 : /#9/.test(q) ? 3 : 2) : null, sexta = /6/.test(q) ? 9 : null;
    return { terca, quinta, setima, nona, sexta, menor: terca === 3 };
  }
  const notasDo = a => [0, a.terca, a.quinta, a.sexta, a.setima, a.nona].filter(x => x !== null).map(i => mod(a.pc + i));

  // ---------- descobrir o tom provável pela combinação dos acordes
  const MAIOR = [0, 2, 4, 5, 7, 9, 11];
  function tom(lista) {
    if (!lista.length) return null;
    let melhor = null;
    for (let pc = 0; pc < 12; pc++) for (const menor of [false, true]) {
      const tonica = pc, rel = menor ? mod(pc + 3) : pc, esc = new Set(MAIOR.map(i => mod(rel + i)));
      let p = 0;
      for (const a of lista) {
        const tri = [a.pc, mod(a.pc + a.terca), mod(a.pc + a.quinta)], fora = tri.filter(n => !esc.has(n)).length;
        p += fora === 0 ? 2 : menor && a.pc === mod(pc + 7) && a.terca === 4 ? 1.6 : -1.4 * fora;
        if (a.pc === tonica && a.menor === menor) p += 0.9;
        if (a.pc === mod(tonica + 7) && !a.menor) p += 0.35;
        if (a.pc === mod(tonica + 5)) p += 0.2;
      }
      const u = lista[lista.length - 1], f = lista[0];
      if (f.pc === tonica && f.menor === menor) p += 1.3;
      if (u.pc === tonica && u.menor === menor) p += 0.9;
      p -= menor ? 0.15 : 0;
      if (!melhor || p > melhor.p) melhor = { pc, menor, p };
    }
    return { pc: melhor.pc, menor: melhor.menor };
  }
  const lerTom = s => { const m = String(s || "").trim().match(/^([A-G][#b]?)(m?)$/); return m ? { pc: classe(m[1]), menor: !!m[2] } : null };

  // ---------- transpor sem estragar o resto do texto ("Intro: G D (2x)" -> "Intro: A E (2x)")
  function transpor(texto, semitons, tomOriginal) {
    const lista = acordes(texto); if (!lista.length || !mod(semitons)) return texto;
    const base = tomOriginal || tom(lista), novo = { pc: mod(base.pc + semitons), menor: base.menor }, b = usaBemol(novo);
    let s = String(texto), saida = "", i = 0;
    for (const a of lista) {
      saida += s.slice(i, a.ini) + escrever(a.pc + semitons, b) + a.tipo + (a.baixo ? "/" + escrever(classe(a.baixo) + semitons, b) : ""); i = a.fim;
    }
    return saida + s.slice(i);
  }

  // ---------- campo harmônico e grau de cada acorde
  function campo(t) {
    const rel = t.menor ? [["", "m"], ["", "dim"], ["", ""], ["", "m"], ["", "m"], ["", ""], ["", ""]] : [["", ""], ["", "m"], ["", "m"], ["", ""], ["", ""], ["", "m"], ["", "dim"]];
    const passos = t.menor ? [0, 2, 3, 5, 7, 8, 10] : MAIOR, b = usaBemol(t);
    return passos.map((p, i) => escrever(t.pc + p, b) + rel[i][1]);
  }
  const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII"];
  function grau(a, t) {
    const passos = t.menor ? [0, 2, 3, 5, 7, 8, 10] : MAIOR, d = mod(a.pc - t.pc); let i = passos.indexOf(d), pre = "";
    if (i < 0) { i = passos.indexOf(mod(d + 1)); pre = "♭"; if (i < 0) return "?" }
    return pre + (a.menor ? ROMANOS[i].toLowerCase() : ROMANOS[i]);
  }

  // ---------- abrir vozes: 3 vozes + baixo, com o caminho mais curto entre um acorde e outro
  const FAIXAS = [[60, 74], [55, 69], [48, 64]];           // aguda, média, grave (MIDI; 60 = Dó central)
  const VOZES = ["Aguda", "Média", "Grave"];
  function jeitos(a) {
    const n = i => mod(a.pc + i), t3 = n(a.terca), t5 = n(a.quinta), r = a.pc;
    const cor = a.setima !== null ? n(a.setima) : a.sexta !== null ? n(a.sexta) : a.nona !== null ? n(a.nona) : null;
    const conj = cor === null ? [[r, t3, t5]] : [[t3, t5, cor], [r, t3, cor]], lista = [];
    for (const c of conj) for (let x = FAIXAS[0][0]; x <= FAIXAS[0][1]; x++) for (let y = FAIXAS[1][0]; y < x && y <= FAIXAS[1][1]; y++) for (let z = FAIXAS[2][0]; z < y && z <= FAIXAS[2][1]; z++) {
      if (x - z > 16 || x - y > 9 || y - z > 9) continue;
      const p = [mod(x), mod(y), mod(z)]; if (c.every(k => p.includes(k))) lista.push([x, y, z]);
    }
    return lista;
  }
  function vozes(lista) {
    const l = lista.slice(0, 32); if (!l.length) return [];
    const centro = v => Math.abs(v[0] - 67) * .25 + Math.abs(v[1] - 62) * .15 + Math.abs(v[2] - 56) * .15;
    let antes = null; const caminho = [];
    for (const a of l) {
      const op = jeitos(a), agora = op.map(v => {
        if (!antes) return { v, c: centro(v), de: -1 };
        let m = { c: Infinity, de: -1 };
        antes.forEach((p, i) => {
          const passo = v.map((n, k) => Math.abs(n - p.v[k])), c = p.c + passo[0] * 1.2 + passo[1] + passo[2] + passo.filter(x => x > 5).length * 4 + centro(v) * .5;
          if (c < m.c) m = { c, de: i };
        });
        return { v, ...m };
      });
      caminho.push(agora); antes = agora;
    }
    let i = antes.reduce((b, x, k) => x.c < antes[b].c ? k : b, 0); const saida = [];
    for (let k = l.length - 1; k >= 0; k--) { saida.unshift(caminho[k][i].v); i = caminho[k][i].de }
    const t = tom(l), b = usaBemol(t);
    return l.map((a, k) => ({ acorde: a.texto, notas: saida[k].map(m => ({ midi: m, nota: grafia(m, a, b) })), baixo: { midi: 36 + mod(a.pcBaixo - 0) + (mod(a.pcBaixo) < 4 ? 12 : 0), nota: escrever(a.pcBaixo, /b/.test(a.baixo || a.raiz) || (b && !/#/.test(a.baixo || a.raiz))) } }));
  }
  // escreve a nota pela letra certa do acorde (a terça de D é F#, nunca Gb; a terça de Cm é Eb, nunca D#)
  function grafia(midi, a, bemol) {
    const pc = mod(midi), letras = "CDEFGAB", i0 = letras.indexOf(a.raiz[0]);
    for (const [semi, salto] of [[0, 0], [a.terca, a.terca === 2 ? 1 : a.terca === 5 ? 3 : 2], [a.quinta, 4], [a.setima, 6], [a.sexta, 5], [a.nona, 1]]) {
      if (semi === null || mod(a.pc + semi) !== pc) continue;
      const L = letras[(i0 + salto) % 7], d = mod(pc - LETRA[L]); if (d === 0) return L; if (d === 1) return L + "#"; if (d === 11) return L + "b";
    }
    return escrever(pc, bemol);
  }
  return { acordes, tom, lerTom, nomeTom, transpor, campo, grau, vozes, notasDo, falado, escrever, usaBemol, classe, VOZES };
})();
if (typeof module !== "undefined") module.exports = Harmonia;
