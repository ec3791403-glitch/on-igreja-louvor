// ---------- gravações dos ensaios (banco D1 com o nome DB). O áudio vai em pedaços de texto (base64): o servidor só guarda e devolve.
const E_PEDACO = 700000, E_MAX_PARTES = 45, E_TOTAL = 430e6, E_POR_DIA = 150;
const erroE = (m, s = 400) => Object.assign(new Error(m), { s }), textoE = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
let bancoPronto = false; const errosSenha = new Map();
async function bancoE(env) {
  if (!env.DB) throw erroE("desligado", 503);
  if (!bancoPronto) { await env.DB.batch(["CREATE TABLE IF NOT EXISTS ensaios(id TEXT PRIMARY KEY, musica TEXT NOT NULL, nota TEXT, quem TEXT, seg REAL, tipo TEXT NOT NULL, tam INTEGER NOT NULL, partes INTEGER NOT NULL, pronto INTEGER NOT NULL DEFAULT 0, em INTEGER NOT NULL)", "CREATE TABLE IF NOT EXISTS ensaio_partes(id TEXT NOT NULL, n INTEGER NOT NULL, dados TEXT NOT NULL, PRIMARY KEY(id,n))"].map(s => env.DB.prepare(s))); bancoPronto = true }
  return env.DB;
}
// SENHA_ENSAIO é opcional: se existir na Cloudflare, só ouve e grava quem souber.
function conferirSenha(req, env) {
  if (!env.SENHA_ENSAIO) return; const ip = req.headers.get("cf-connecting-ip") || "?", t = Date.now(), l = (errosSenha.get(ip) || []).filter(x => t - x < 600000); if (l.length >= 12) throw erroE("Muitas tentativas. Espere 10 minutos.", 429);
  let s = ""; try { s = decodeURIComponent(req.headers.get("x-senha") || "") } catch {} const a = String(env.SENHA_ENSAIO); let d = a.length ^ s.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (s.charCodeAt(i) || 0);
  if (d) { if (s) { l.push(t); errosSenha.set(ip, l); if (errosSenha.size > 3000) errosSenha.clear() } throw erroE("senha", 401) }
}
async function ensaios(req, env, u) {
  try {
    const rota = u.pathname.slice("/api/ensaios".length).replace(/^\//, ""), db = await bancoE(env); conferirSenha(req, env); const agora = Math.floor(Date.now() / 1000);
    if (req.method === "POST" && req.headers.get("origin") && new URL(req.headers.get("origin")).host !== u.host) throw erroE("origem", 403);
    if (rota === "" && req.method === "GET") return json({ lista: (await db.prepare("SELECT id,musica,nota,quem,seg,tipo,tam,partes,em FROM ensaios WHERE pronto=1 ORDER BY em DESC LIMIT 500").all()).results });
    if (rota === "parte") {
      const id = textoE(u.searchParams.get("id"), 40), n = Number(u.searchParams.get("n")), e = await db.prepare("SELECT partes,pronto FROM ensaios WHERE id=?").bind(id).first(); if (!e || !Number.isInteger(n) || n < 0 || n >= e.partes) throw erroE("Essa gravação não existe mais.", 404);
      if (req.method === "GET") { const p = e.pronto && await db.prepare("SELECT dados FROM ensaio_partes WHERE id=? AND n=?").bind(id, n).first(); if (!p) throw erroE("Essa gravação não existe mais.", 404); return new Response(p.dados, { headers: { "content-type": "text/plain", "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" } }) }
      if (e.pronto) throw erroE("Essa gravação já foi salva."); const dados = await req.text(); if (!dados || dados.length > E_PEDACO) throw erroE("Pedaço grande demais.", 413);
      await db.prepare("INSERT OR REPLACE INTO ensaio_partes(id,n,dados) VALUES(?,?,?)").bind(id, n, dados).run(); return json({ ok: true });
    }
    if (req.method !== "POST") throw erroE("metodo", 405); const b = await req.json();
    if (rota === "") {
      const tipo = textoE(b.tipo, 60), tam = Math.floor(Number(b.tam)), partes = Math.floor(Number(b.partes)), musica = textoE(b.musica, 60);
      if (!musica || !/^audio\/[\w.+-]+(;.*)?$/.test(tipo)) throw erroE("Esse arquivo não é um áudio."); if (!(tam > 0) || !(partes > 0) || partes > E_MAX_PARTES) throw erroE("Áudio grande demais. O limite é de uns 20 MB.", 413);
      await db.batch([db.prepare("DELETE FROM ensaio_partes WHERE id IN (SELECT id FROM ensaios WHERE pronto=0 AND em<?)").bind(agora - 86400), db.prepare("DELETE FROM ensaios WHERE pronto=0 AND em<?").bind(agora - 86400)]);
      const s = await db.prepare("SELECT COALESCE(SUM(tam),0) t, COALESCE(SUM(em>?),0) h FROM ensaios").bind(agora - 86400).first(); if (s.t * 1.34 + tam * 1.34 > E_TOTAL) throw erroE("O espaço das gravações encheu. Apague alguma antiga.", 507); if (s.h >= E_POR_DIA) throw erroE("Muitas gravações hoje. Tente amanhã.", 429);
      const id = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
      await db.prepare("INSERT INTO ensaios(id,musica,nota,quem,seg,tipo,tam,partes,em) VALUES(?,?,?,?,?,?,?,?,?)").bind(id, musica, textoE(b.nota, 80), textoE(b.quem, 40), Math.min(36000, Math.max(0, Number(b.seg) || 0)), tipo, tam, partes, agora).run(); return json({ id });
    }
    const id = textoE(b.id, 40);
    if (rota === "fim") { const r = await db.prepare("SELECT e.partes, (SELECT COUNT(*) FROM ensaio_partes p WHERE p.id=e.id) c FROM ensaios e WHERE e.id=?").bind(id).first(); if (!r || r.c !== r.partes) throw erroE("Faltou um pedaço do áudio. Tente enviar de novo."); await db.prepare("UPDATE ensaios SET pronto=1 WHERE id=?").bind(id).run(); return json({ ok: true }) }
    if (rota === "nome") { await db.prepare("UPDATE ensaios SET nota=? WHERE id=?").bind(textoE(b.nota, 80), id).run(); return json({ ok: true }) }
    if (rota === "apagar") { await db.batch([db.prepare("DELETE FROM ensaio_partes WHERE id=?").bind(id), db.prepare("DELETE FROM ensaios WHERE id=?").bind(id)]); return json({ ok: true }) }
    throw erroE("nao existe", 404);
  } catch (e) { if (!e.s) console.error("ensaios", String(e).slice(0, 300)); return json({ erro: e.s ? e.message : "Deu um erro ao guardar. Tente de novo." }, e.s || 500) }
}

