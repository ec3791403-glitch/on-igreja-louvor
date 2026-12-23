/* entradas.js — entende quem canta, quem entra, quem continua e quem para em cada trecho.
   No banco os nomes são texto livre: "Arthur", "Arthur entra", "Arthur e Sofia", "Joao Vítor".
   Aqui eles viram pessoas de verdade (sem repetir). Nada é mudado no banco: é só leitura. */
const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const ehTodos = k => /^(todos|todas|todo mundo|banda|grupo|coro|coral|geral)$/.test(k);

// "Sofia e João Vítor entram" -> [{Sofia, entra}, {João Vítor, entra}]
function lerNomes(bruto) {
  let t = " " + String(bruto || "").replace(/\s+/g, " ") + " ";
  const entra = /\s(entra|entram|entrando)\s/i.test(t), sai = /\s(sai|saem|para|param)\s/i.test(t);
  t = t.replace(/\s(entra|entram|entrando|sai|saem|para|param)(?=\s)/gi, "");
  return t.split(/\s+e\s+|\s*[+&\/]\s*/i).map(n => n.trim()).filter(Boolean).map(nome => ({ nome, k: semAcento(nome), entra, sai }));
}
// Se alguém escreveu "Joao" e outro "João", mostra a versão com acento
const acentos = n => (n.normalize("NFD").match(/[\u0300-\u036f]/g) || []).length;
function guardarNome(m, k, nome) { if (!m.has(k) || acentos(nome) > acentos(m.get(k))) m.set(k, nome) }

// Pessoas de uma música, na ordem em que aparecem: Map(chave -> nome bonito)
function cantoresDe(s) {
  const m = new Map(); (s.sections || []).forEach(t => (t.singers || []).forEach(n => lerNomes(n.name).forEach(p => guardarNome(m, p.k, p.nome)))); return m;
}

/* Lê a música inteira, trecho por trecho. Cada item: canta (Map chave -> {topo}), entram, ficam, param, comeca.
   Regra do "entra": se no trecho só está escrito "Arthur entra", ele se junta a quem já estava cantando.
   Se o trecho lista mais gente ("Stefane, Arthur entra"), vale a lista. */
function lerEntradas(s) {
  let antes = new Map(), jaCantou = false;
  return (s.sections || []).map(t => {
    const lidos = (t.singers || []).flatMap(n => lerNomes(n.name).map(p => ({ ...p, topo: !!n.top }))), canta = new Map(), forcados = new Set();
    const soMudanca = lidos.length && lidos.every(p => p.entra || p.sai), antesTodos = [...antes.keys()].some(ehTodos);
    if (soMudanca && !(antesTodos && lidos.some(p => p.entra))) antes.forEach((v, k) => canta.set(k, { topo: false }));
    lidos.forEach(p => { if (p.sai) return canta.delete(p.k); canta.set(p.k, { topo: p.topo }); if (p.entra) forcados.add(p.k) });
    const todos = [...canta.keys()].some(ehTodos);
    const entram = [...canta.keys()].filter(k => forcados.has(k) || (!antes.has(k) && !antesTodos && !(todos && !ehTodos(k)))), ficam = [...canta.keys()].filter(k => !entram.includes(k));
    const param = todos ? [] : [...antes.keys()].filter(k => !canta.has(k) && !ehTodos(k));
    const r = { canta, todos, antesTodos, entram, ficam, param, comeca: canta.size > 0 && !jaCantou };
    if (canta.size) jaCantou = true; antes = canta; return r;
  });
}

// Linhas do mapa: uma por pessoa; "Todos" fica por último
const linhasDoMapa = s => [...cantoresDe(s)].sort((a, b) => ehTodos(a[0]) - ehTodos(b[0]));
// Está cantando no trecho i? ("Todos" acende todo mundo)
const cantaNo = (e, k, i) => !!e[i] && (e[i].canta.has(k) || (e[i].todos && !ehTodos(k)));
// Classes de um quadradinho: canta, entra (começo da barra) e fim (última antes de parar)
function estadoCelula(e, k, i) { if (!cantaNo(e, k, i)) return ""; return "canta" + (!cantaNo(e, k, i - 1) || e[i].entram.includes(k) ? " entra" : "") + (cantaNo(e, k, i + 1) && !e[i + 1].entram.includes(k) ? "" : " fim") }

// ---------- frases curtas para a tela
function juntar(ks, nomes, eu) {
  const l = [...ks].sort((a, b) => (b === eu) - (a === eu)).map(k => k === eu ? "você" : nomes.get(k) || k);
  return l.length < 2 ? l[0] || "" : l.slice(0, -1).join(", ") + " e " + l.at(-1);
}
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const verbo = (ks, um, varios) => ks.length > 1 || ehTodos(ks[0] || "") ? varios : um;

// A frase grande ("Arthur entra") e a linha de apoio ("Cantando: Stefane e Arthur").
function frase(e, nomes, eu) {
  const ks = [...e.canta.keys()], geral = ks.filter(ehTodos), J = l => juntar(l, nomes, eu), menores = [];
  if (!ks.length) return { tipo: "nada", grande: "Sem voz marcada", menores };
  let tipo, grande, foco;
  if (e.comeca) { foco = geral.length ? geral : ks; tipo = "entra"; grande = `${maiuscula(J(foco))} ${verbo(foco, "começa", "começam")}` }
  else if (e.entram.length) { foco = e.entram; tipo = "entra"; grande = `${maiuscula(J(foco))} ${verbo(foco, "entra", "entram")}` }
  else if (!e.todos && (e.param.length || e.antesTodos)) { foco = ks; tipo = "menos"; grande = `Agora só ${J(ks)}` }
  else { foco = geral.length ? geral : ks; tipo = "segue"; grande = `${maiuscula(J(foco))} ${verbo(foco, "continua", "continuam")}` }
  if (ks.length > foco.length) menores.push(`Cantando: ${J(ks)}`);
  if (e.param.length) menores.push(`${maiuscula(J(e.param))} ${verbo(e.param, "para", "param")}`);
  const cima = ks.filter(k => e.canta.get(k).topo), topo = !cima.length ? "" : cima.length === ks.length ? "voz de cima" : `${J(cima)} na voz de cima`;
  return { tipo, grande, menores, topo };
}
/* O aviso de cada trecho pode ser escrito à mão (campos "aviso" e "apoio" do trecho). Vazio = automático; "-" = não mostrar. */
function avisoDoTrecho(t, e, nomes, eu) {
  const f = frase(e, nomes, eu), a = String(t.aviso || "").trim(), b = String(t.apoio || "").trim();
  return { ...f, automatico: f.grande, grande: a === "-" ? "" : a || f.grande, menores: b === "-" ? [] : b ? [b] : a ? [] : f.menores };
}
if (typeof module !== "undefined") module.exports = { lerNomes, lerEntradas, cantoresDe, frase, avisoDoTrecho, semAcento };
