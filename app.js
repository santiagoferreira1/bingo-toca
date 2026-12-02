// Bingo da Toca do Roshan — site próprio (GitHub Pages + Firebase).
// Sem Firebase configurado em config.js, roda em modo demonstração.
import * as CONFIG from "./config.js?v=8";
const { firebaseConfig, emailsOrganizadores } = CONFIG;
// WhatsApp da loja para pedir cartelas (pode ser trocado em config.js com: export const whatsappLoja = "55...").
const WHATSAPP_LOJA = String(CONFIG.whatsappLoja || "5588921875345").replace(/\D/g, "");

/* ====================== regras do bingo ====================== */
const LETTERS = "BINGO";
const PATTERNS = { linha: "Linha (horizontal, vertical ou diagonal)", cantos: "Quatro cantos", cheia: "Cartela cheia" };
const LINES = [];
for (let i = 0; i < 5; i++) {
  LINES.push([0, 1, 2, 3, 4].map(c => i * 5 + c));
  LINES.push([0, 1, 2, 3, 4].map(r => r * 5 + i));
}
LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
const CORNERS = [0, 4, 20, 24];
const MAX_CARTELAS = 300;

function missing(nums, set, pattern) {
  const miss = idx => idx.filter(i => nums[i] !== 0 && !set.has(nums[i])).length;
  if (pattern === "cheia") return miss(nums.map((_, i) => i));
  if (pattern === "cantos") return miss(CORNERS);
  return Math.min(...LINES.map(miss));
}
function genCard(used) {
  for (let tries = 0; tries < 500; tries++) {
    const cols = [];
    for (let c = 0; c < 5; c++) {
      const pool = [];
      for (let n = c * 15 + 1; n <= c * 15 + 15; n++) pool.push(n);
      for (let k = pool.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [pool[k], pool[r]] = [pool[r], pool[k]]; }
      const pick = pool.slice(0, c === 2 ? 4 : 5).sort((a, b) => a - b);
      if (c === 2) pick.splice(2, 0, 0);
      cols.push(pick);
    }
    const nums = [];
    for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) nums.push(cols[col][row]);
    const key = nums.join(",");
    if (!used.has(key)) { used.add(key); return nums; }
  }
  return null;
}

/* ====================== utilidades ====================== */
const pad = n => (n < 10 ? "0" + n : String(n));
const letter = n => LETTERS[Math.floor((n - 1) / 15)];
const clone = o => JSON.parse(JSON.stringify(o));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const digits = s => String(s || "").replace(/\D/g, "");
function fmtTel(d) {
  d = digits(d);
  if (d.length < 3) return d;
  const ddd = d.slice(0, 2), r = d.slice(2);
  return r.length > 5 ? `(${ddd}) ${r.slice(0, r.length - 4)}-${r.slice(-4)}` : `(${ddd}) ${r}`;
}
const fullName = j => (j ? j.nome + (j.sobrenome ? " " + j.sobrenome : "") : "");
const local = {
  get(k, d) { try { const v = localStorage.getItem("bingo-toca:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { if (v == null) localStorage.removeItem("bingo-toca:" + k); else localStorage.setItem("bingo-toca:" + k, JSON.stringify(v)); } catch (e) {} }
};
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  const add = kid => {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) return kid.forEach(add);
    el.append(kid instanceof Node ? kid : String(kid));
  };
  kids.forEach(add);
  return el;
}
const emptyEstado = () => ({ eventoAtual: null, eventos: {} });

/* ====================== dados: Firebase ====================== */
async function makeFirebase(cfg) {
  const base = "https://www.gstatic.com/firebasejs/10.12.2/";
  const [appm, fsm, authm] = await Promise.all([
    import(base + "firebase-app.js"), import(base + "firebase-firestore.js"), import(base + "firebase-auth.js")
  ]);
  const app = appm.initializeApp(cfg);
  const fs = fsm.getFirestore(app);
  const auth = authm.getAuth(app);
  const estadoRef = fsm.doc(fs, "bingo", "estado");
  const jRef = tel => fsm.doc(fs, "jogadores", tel);
  return {
    demo: false,
    watchEstado: (cb, err) => fsm.onSnapshot(estadoRef, s => cb(s.exists() ? s.data() : emptyEstado()), err),
    watchJogador: (tel, cb, err) => fsm.onSnapshot(jRef(tel), s => cb(s.exists() ? s.data() : null), err),
    watchJogadores: (cb, err) => fsm.onSnapshot(fsm.collection(fs, "jogadores"), qs => cb(qs.docs.map(d => d.data())), err),
    async getJogador(tel) { const s = await fsm.getDoc(jRef(tel)); return s.exists() ? s.data() : null; },
    criarJogador: (tel, nome, sobrenome) =>
      fsm.setDoc(jRef(tel), { nome, sobrenome, telefone: tel, criadoEm: fsm.serverTimestamp(), cartelas: {} }),
    apagarJogador: tel => fsm.deleteDoc(jRef(tel)),
    // Transação: ler tudo primeiro (estado(), jogador()), depois gravar.
    tx: fn => fsm.runTransaction(fs, async t => fn({
      async estado() { const s = await t.get(estadoRef); return s.exists() ? s.data() : emptyEstado(); },
      async jogador(tel) { const s = await t.get(jRef(tel)); return s.exists() ? s.data() : null; },
      setEstado: v => t.set(estadoRef, v),
      setJogador: (tel, v) => t.set(jRef(tel), v)
    })),
    onAuth: cb => authm.onAuthStateChanged(auth, u => cb(u ? { email: (u.email || "").toLowerCase() } : null)),
    login: (e, p) => authm.signInWithEmailAndPassword(auth, e, p),
    logout: () => authm.signOut(auth)
  };
}

/* ====================== dados: demonstração ====================== */
function seedDemo() {
  const used = new Set();
  const ev = "exemplo";
  const pessoas = [["88900000001", "Ana", "Souza", 1], ["88900000002", "Bruno", "Lima", 2], ["88900000003", "Carla", "Dias", 1]];
  const jogadores = {};
  let n = 1;
  for (const [tel, nome, sobrenome, k] of pessoas) {
    const cs = [];
    for (let i = 0; i < k; i++) cs.push({ n: n++, nums: genCard(used), ativa: true });
    jogadores[tel] = { nome, sobrenome, telefone: tel, criadoEm: Date.now(), cartelas: { [ev]: cs } };
  }
  const sorteados = [];
  while (sorteados.length < 12) { const x = 1 + Math.floor(Math.random() * 75); if (!sorteados.includes(x)) sorteados.push(x); }
  return {
    estado: {
      eventoAtual: ev,
      eventos: { [ev]: { nome: "Exemplo · Bingo de teste", data: "", proxima: n,
        rodadas: [{ id: "r1", nome: "Rodada 1", premio: "Exemplo: caixa de bombons", padrao: "linha", sorteados, status: "aberta", bingo: [], ganhadores: [] }] } }
    },
    jogadores
  };
}
function makeDemo() {
  const KEY = "bingo-toca-demo-v1";
  const ch = "BroadcastChannel" in window ? new BroadcastChannel(KEY) : null;
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.estado) return v; } catch (e) {} return seedDemo(); };
  let data = load();
  const subs = new Set();
  const emit = () => subs.forEach(f => f());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} if (ch) ch.postMessage(1); emit(); };
  save();
  if (ch) ch.onmessage = () => { data = load(); emit(); };
  window.addEventListener("storage", e => { if (e.key === KEY) { data = load(); emit(); } });
  const sub = f => { subs.add(f); setTimeout(f); return () => subs.delete(f); };
  let user = null;
  try { if (sessionStorage.getItem(KEY + ":org")) user = { email: "organizador@demo" }; } catch (e) {}
  const authSubs = new Set();
  const setUser = u => { user = u; try { u ? sessionStorage.setItem(KEY + ":org", "1") : sessionStorage.removeItem(KEY + ":org"); } catch (e) {} authSubs.forEach(f => f(user)); };
  return {
    demo: true,
    watchEstado: cb => sub(() => cb(clone(data.estado))),
    watchJogador: (tel, cb) => sub(() => cb(data.jogadores[tel] ? clone(data.jogadores[tel]) : null)),
    watchJogadores: cb => sub(() => cb(Object.values(clone(data.jogadores)))),
    async getJogador(tel) { return data.jogadores[tel] ? clone(data.jogadores[tel]) : null; },
    async criarJogador(tel, nome, sobrenome) {
      if (data.jogadores[tel]) throw { code: "permission-denied" };
      data.jogadores[tel] = { nome, sobrenome, telefone: tel, criadoEm: Date.now(), cartelas: {} }; save();
    },
    async apagarJogador(tel) { delete data.jogadores[tel]; save(); },
    async tx(fn) {
      const next = clone(data);
      const r = await fn({
        async estado() { return clone(next.estado); },
        async jogador(tel) { return next.jogadores[tel] ? clone(next.jogadores[tel]) : null; },
        setEstado: v => { next.estado = clone(v); },
        setJogador: (tel, v) => { next.jogadores[tel] = clone(v); }
      });
      data = next; save(); return r;
    },
    onAuth(cb) { authSubs.add(cb); setTimeout(() => cb(user)); return () => authSubs.delete(cb); },
    async login(email) { setUser({ email: (email || "organizador@demo").toLowerCase() }); },
    async logout() { setUser(null); },
    reset() { data = seedDemo(); save(); }
  };
}

/* ====================== estado da tela ====================== */
const S = {
  estado: emptyEstado(), estadoOk: false,
  jogadores: [], user: null, isOrg: false, orgDenied: false,
  meuTel: local.get("tel", null), eu: undefined, cadastroTel: null,
  tab: "sorteio", busy: false, notice: "", confirm: null,
  lastSeen: null, fresh: null,
  abertos: new Set(), destaque: null
};
let db;
let unJogadores = null, unEu = null;
const skipRestore = new Set();

const evAtual = () => (S.estado.eventoAtual && S.estado.eventos[S.estado.eventoAtual]) ? S.estado.eventos[S.estado.eventoAtual] : null;
const rodadaAberta = ev => (ev ? ev.rodadas.find(r => r.status === "aberta") || null : null);
const rodadaMostrada = ev => (ev ? rodadaAberta(ev) || ev.rodadas[ev.rodadas.length - 1] || null : null);

// Todas as cartelas do evento atual (só o organizador tem a lista de jogadores).
function todasCartelas(evId) {
  const out = [];
  for (const j of S.jogadores) for (const c of (j.cartelas && j.cartelas[evId]) || []) out.push({ ...c, tel: j.telefone, dono: fullName(j), primeiro: j.nome });
  return out.sort((a, b) => a.n - b.n);
}
function quemBateu(evId, rodada) {
  const set = new Set(rodada.sorteados);
  return todasCartelas(evId).filter(c => c.ativa && missing(c.nums, set, rodada.padrao) === 0).map(c => ({ n: c.n, nome: c.dono }));
}

function errMsg(e) {
  const c = e && e.code;
  if (c === "permission-denied") return "Sem permissão para essa ação. Confira se entrou com a conta do organizador.";
  if (c === "unavailable" || c === "failed-precondition") return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found" || c === "auth/invalid-email") return "E-mail ou senha incorretos.";
  if (c === "auth/too-many-requests") return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  return (e && e.message) || "Algo deu errado. Tente de novo.";
}
async function run(fn, clearIds) {
  if (S.busy) return;
  S.busy = true; S.notice = ""; render();
  try { await fn(); (clearIds || []).forEach(id => skipRestore.add(id)); S.confirm = null; }
  catch (e) { if (e && e.cancel) S.notice = e.cancel; else S.notice = errMsg(e); console.error(e); }
  finally { S.busy = false; render(); }
}
const stop = msg => { throw { cancel: msg }; };
const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };

/* ====================== ações do organizador ====================== */
const acoes = {
  criarEvento(nome, data) {
    if (!nome) { S.notice = "Dê um nome ao evento."; return render(); }
    run(() => db.tx(async t => {
      const est = await t.estado(); const id = uid("e");
      est.eventos[id] = { nome, data, proxima: 1, rodadas: [] }; est.eventoAtual = id; t.setEstado(est);
    }), ["ev-nome", "ev-data"]);
  },
  escolherEvento(id) { run(() => db.tx(async t => { const est = await t.estado(); est.eventoAtual = id; t.setEstado(est); })); },
  apagarEvento(id) {
    run(() => db.tx(async t => {
      const est = await t.estado();
      const js = [];
      for (const j of S.jogadores) { const d = await t.jogador(j.telefone); if (d && d.cartelas && d.cartelas[id]) js.push(d); }
      delete est.eventos[id];
      if (est.eventoAtual === id) est.eventoAtual = Object.keys(est.eventos).pop() || null;
      t.setEstado(est);
      js.forEach(d => { delete d.cartelas[id]; t.setJogador(d.telefone, d); });
    }));
  },
  abrirRodada(nome, premio, padrao) {
    const ev = evAtual();
    if (!todasCartelas(S.estado.eventoAtual).length) { S.notice = "Dê cartelas aos jogadores antes de abrir uma rodada."; return render(); }
    run(() => db.tx(async t => {
      const est = await t.estado(); const e = est.eventos[est.eventoAtual];
      if (rodadaAberta(e)) stop("Já existe uma rodada aberta.");
      e.rodadas.push({ id: uid("r"), nome: nome || "Rodada " + (ev.rodadas.length + 1), premio, padrao, sorteados: [], status: "aberta", bingo: [], ganhadores: [] });
      t.setEstado(est);
    }), ["rd-nome", "rd-premio"]);
  },
  cantar(n) {
    run(() => db.tx(async t => {
      const est = await t.estado(); const e = est.eventos[est.eventoAtual]; const r = rodadaAberta(e);
      if (!r) stop("Não há rodada aberta.");
      if (r.sorteados.includes(n)) stop(letter(n) + " " + n + " já foi cantado.");
      r.sorteados.push(n); r.bingo = quemBateu(est.eventoAtual, r); t.setEstado(est);
    }), ["call-input"]);
  },
  desfazer() {
    run(() => db.tx(async t => {
      const est = await t.estado(); const e = est.eventos[est.eventoAtual]; const r = rodadaAberta(e);
      if (!r || !r.sorteados.length) return;
      r.sorteados.pop(); r.bingo = quemBateu(est.eventoAtual, r); t.setEstado(est);
    }));
  },
  encerrar() {
    run(() => db.tx(async t => {
      const est = await t.estado(); const e = est.eventos[est.eventoAtual]; const r = rodadaAberta(e);
      if (!r) return;
      r.bingo = quemBateu(est.eventoAtual, r); r.ganhadores = r.bingo; r.status = "encerrada";
      // Cartela premiada sai das próximas rodadas deste evento.
      const ganhou = new Set(r.ganhadores.map(w => w.n));
      const tels = [...new Set(todasCartelas(est.eventoAtual).filter(c => ganhou.has(c.n)).map(c => c.tel))];
      const ds = [];
      for (const tel of tels) ds.push(await t.jogador(tel));
      t.setEstado(est);
      ds.forEach(d => {
        if (!d) return;
        (d.cartelas[est.eventoAtual] || []).forEach(c => { if (ganhou.has(c.n)) { c.ativa = false; c.premiada = r.nome; } });
        t.setJogador(d.telefone, d);
      });
    }));
  },
  cadastrarJogador(tel, nome, sobrenome, qtd) {
    tel = digits(tel);
    if (!nome) { S.notice = "Escreva pelo menos o nome do jogador."; return render(); }
    if (tel.length < 10 || tel.length > 11) { S.notice = "Telefone inválido. Use DDD + número, como (88) 99999-9999."; return render(); }
    if (S.jogadores.some(j => j.telefone === tel)) { S.notice = "Esse telefone já está cadastrado."; return render(); }
    run(async () => {
      await db.criarJogador(tel, nome, sobrenome);
      if (qtd > 0 && S.estado.eventoAtual) await darCartelas([tel], qtd, { [tel]: { nome, sobrenome, telefone: tel, cartelas: {} } });
    }, ["pl-tel", "pl-nome", "pl-sobrenome"]);
  },
  adicionarCartelas(tel) {
    const k = parseInt(val("qtd-" + tel), 10);
    if (!(k >= 1 && k <= 20)) { S.notice = "Escolha de 1 a 20 cartelas para adicionar."; return render(); }
    run(() => darCartelas([tel], k), ["qtd-" + tel]);
  },
  paraQuemNaoTem() {
    const ev = S.estado.eventoAtual;
    const tels = S.jogadores.filter(j => !((j.cartelas && j.cartelas[ev]) || []).length).map(j => j.telefone);
    if (!tels.length) { S.notice = "Todos os jogadores já têm cartela neste evento."; return render(); }
    run(() => darCartelas(tels, 1));
  },
  removerJogador(tel) { run(() => db.apagarJogador(tel)); },
  salvarNome(tel) {
    const nome = val("jn-" + tel), sobrenome = val("js-" + tel);
    const j = S.jogadores.find(x => x.telefone === tel);
    if (!nome) { S.notice = "O nome não pode ficar vazio."; return render(); }
    if (j && nome === j.nome && sobrenome === (j.sobrenome || "")) { S.notice = "O nome não mudou."; return render(); }
    run(() => db.tx(async t => {
      const d = await t.jogador(tel); if (!d) return;
      d.nome = nome; d.sobrenome = sobrenome; t.setJogador(tel, d);
    }));
  },
  marcarCartela(tel, n, ativa) {
    const ev = S.estado.eventoAtual;
    run(() => db.tx(async t => {
      const d = await t.jogador(tel); if (!d) return;
      (d.cartelas[ev] || []).forEach(c => { if (c.n === n) { c.ativa = ativa; if (ativa) delete c.premiada; } });
      t.setJogador(tel, d);
    }));
  },
  removerCartela(tel, n) {
    const ev = S.estado.eventoAtual;
    run(() => db.tx(async t => {
      const d = await t.jogador(tel); if (!d) return;
      d.cartelas[ev] = (d.cartelas[ev] || []).filter(c => c.n !== n); t.setJogador(tel, d);
    }));
  }
};
// Dá k cartelas para cada telefone, no evento atual, sem repetir cartela.
async function darCartelas(tels, k, novos) {
  const evId = S.estado.eventoAtual;
  if (!evId) stop("Crie um evento antes de dar cartelas.");
  if (todasCartelas(evId).length + tels.length * k > MAX_CARTELAS) stop("O limite é de " + MAX_CARTELAS + " cartelas por evento.");
  const used = new Set(todasCartelas(evId).map(c => c.nums.join(",")));
  await db.tx(async t => {
    const est = await t.estado();
    const ds = [];
    for (const tel of tels) ds.push((await t.jogador(tel)) || (novos && novos[tel] ? clone(novos[tel]) : null));
    const e = est.eventos[evId];
    ds.forEach(d => {
      if (!d) return;
      d.cartelas = d.cartelas || {};
      const lista = d.cartelas[evId] || (d.cartelas[evId] = []);
      for (let i = 0; i < k; i++) { const nums = genCard(used); if (nums) lista.push({ n: e.proxima++, nums, ativa: true }); }
    });
    t.setEstado(est);
    ds.forEach(d => d && t.setJogador(d.telefone, d));
  });
}

// Abre o jogador dono da cartela e destaca ela na lista.
function acharCartela(raw) {
  const n = parseInt(raw, 10);
  const c = todasCartelas(S.estado.eventoAtual).find(x => x.n === n);
  if (!c) { S.notice = "Não existe cartela nº " + (raw || "?") + " neste evento."; return render(); }
  S.notice = ""; S.abertos.add(c.tel); S.destaque = n; skipRestore.add("achar-n"); render();
  const el = document.getElementById("pc-" + n);
  if (el) try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { el.scrollIntoView(); }
}

/* ====================== ações do jogador ====================== */
async function entrarComTelefone(raw) {
  const tel = digits(raw);
  if (tel.length < 10 || tel.length > 11) { S.notice = "Digite o telefone com DDD, como (88) 99999-9999."; return render(); }
  await run(async () => {
    const j = await db.getJogador(tel);
    if (j) { S.cadastroTel = null; setMeuTel(tel); }
    else S.cadastroTel = tel;
  }, ["tel-input"]);
}
function criarCadastro(nome, sobrenome) {
  if (!nome) { S.notice = "Escreva seu nome."; return render(); }
  const tel = S.cadastroTel;
  run(async () => { await db.criarJogador(tel, nome.slice(0, 40), sobrenome.slice(0, 60)); S.cadastroTel = null; setMeuTel(tel); }, ["cad-nome", "cad-sobrenome"]);
}
function setMeuTel(tel) {
  S.meuTel = tel; local.set("tel", tel);
  if (unEu) { unEu(); unEu = null; }
  S.eu = undefined;
  if (tel) unEu = db.watchJogador(tel, j => { S.eu = j; if (!j) { local.set("tel", null); S.meuTel = null; } render(); }, e => { S.notice = errMsg(e); render(); });
}

/* ====================== peças visuais ====================== */
let logoSeq = 0;
function logo() {
  const NS = "http://www.w3.org/2000/svg", gid = "joia" + (++logoSeq);
  const s = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const svg = s("svg", { viewBox: "0 0 400 260", "aria-hidden": "true", class: "toca-logo" });
  const defs = s("defs", {}), g = s("radialGradient", { id: gid, cx: "35%", cy: "30%", r: "70%" });
  [["0%", "#FFFFFF"], ["55%", "#FFF4E6"], ["100%", "#F6C98A"]].forEach(x => g.append(s("stop", { offset: x[0], "stop-color": x[1] })));
  defs.append(g); svg.append(defs);
  [["10,250 80,130 100,148 140,70 205,8 240,70 262,58 300,96 330,150 352,140 392,250", "#D2610F"],
   ["80,130 100,148 140,70 205,8 180,105 140,160 118,250 45,250", "#F28C1B"],
   ["205,8 240,70 262,58 300,96 330,150 352,140 392,250 300,250 280,160 230,110 212,60", "#9A3208"],
   ["262,58 300,96 288,120 268,86", "#B84A0C"]].forEach(p => svg.append(s("polygon", { points: p[0], fill: p[1] })));
  [["205,8 180,105 140,160 118,250", "6"], ["205,8 212,60 230,110 280,160 300,250", "6"],
   ["80,130 92,190 84,250", "5"], ["352,140 344,200 360,250", "5"]].forEach(l =>
    svg.append(s("polyline", { points: l[0], fill: "none", "stroke-width": l[1], class: "seam" })));
  svg.append(s("polygon", { points: "150,250 162,200 185,165 205,152 226,162 248,196 258,250", fill: "#1E1C1A" }));
  svg.append(s("circle", { cx: "205", cy: "190", r: "16", fill: "#F28C1B", opacity: ".25" }));
  svg.append(s("circle", { cx: "205", cy: "190", r: "10", fill: "url(#" + gid + ")" }));
  svg.append(s("polygon", { points: "180,207 199,218 185,218", fill: "#FFF4E6" }));
  svg.append(s("polygon", { points: "230,207 211,218 225,218", fill: "#FFF4E6" }));
  return svg;
}
function miniLogo() {
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const svg = s("svg", { viewBox: "0 0 64 48", "aria-hidden": "true" });
  [["2,46 20,16 27,22 32,4 40,14 47,10 62,46", "#D2610F"], ["32,4 40,14 47,10 62,46 38,46", "#9A3208"],
   ["20,16 27,22 32,4 26,46 2,46", "#F28C1B"], ["21,46 26,30 32,24 39,30 44,46", "#1E1C1A"]]
    .forEach(p => svg.append(s("polygon", { points: p[0], fill: p[1] })));
  svg.append(s("circle", { cx: "32.5", cy: "32", r: "2.6", fill: "#FFF4E6" }));
  svg.append(s("path", { d: "M26.5 39.5 L30 38.6 L30 39.6 Z M38.5 39.5 L35 38.6 L35 39.6 Z", fill: "#FFF4E6" }));
  return svg;
}

function cardEl(card, dono, set, pattern) {
  const miss = set ? missing(card.nums, set, pattern) : null;
  const st = !card.ativa ? h("span", { class: "status" + (card.premiada ? " prize" : ""), text: card.premiada ? "premiada · " + card.premiada : "fora desta vez" })
    : miss === null ? null
    : miss === 0 ? h("span", { class: "status won", text: "BINGO!" })
    : h("span", { class: "status" + (miss <= 2 ? " close" : ""), text: miss === 1 ? "falta 1" : "faltam " + miss });
  const grid = h("div", { class: "grid" });
  for (const l of LETTERS) grid.append(h("div", { class: "h", text: l }));
  card.nums.forEach(n => {
    if (n === 0) { const fc = h("div", { class: "cell free", title: "Toca do Roshan" }); fc.append(miniLogo()); grid.append(fc); return; }
    const hit = set && set.has(n);
    grid.append(h("div", { class: "cell" + (hit ? " hit" : "") + (hit && S.fresh === n ? " fresh" : ""), text: n }));
  });
  return h("article", { class: "card" + (miss === 0 && card.ativa ? " won" : "") + (card.ativa ? "" : " off") },
    h("div", { class: "card-head" }, h("div", { class: "who" }, h("div", { class: "num", text: "Nº " + pad(card.n) }), h("div", { class: "owner", text: dono || "" })), st),
    grid);
}
function callerBoard(sorteados, onPick) {
  const set = new Set(sorteados), last = sorteados[sorteados.length - 1];
  const b = h("div", { class: "board", role: "group", "aria-label": "Números de 1 a 75" });
  for (let c = 0; c < 5; c++) {
    const row = h("div", { class: "board-row" }, h("div", { class: "h", text: LETTERS[c] }));
    for (let n = c * 15 + 1; n <= c * 15 + 15; n++) {
      const cls = "bn" + (set.has(n) ? " on" : "") + (n === last ? " last" : "");
      row.append(onPick
        ? h("button", { class: cls, type: "button", disabled: set.has(n) || S.busy, "aria-label": "Cantar " + letter(n) + " " + n, onclick: () => onPick(n), text: n })
        : h("div", { class: cls, text: n }));
    }
    b.append(row);
  }
  return b;
}
function stage(ev, r) {
  const sorteados = r ? r.sorteados : [], last = sorteados[sorteados.length - 1];
  const ball = h("div", { class: "ball" + (last ? "" : " idle") + (last && S.fresh === last ? " pop" : "") },
    h("div", { class: "ball-in" }, last ? [h("b", { text: letter(last) }), h("strong", { text: last })] : h("strong", { text: "—" })));
  const info = h("div", { class: "stage-info" });
  if (!r) {
    info.append(h("span", { class: "label", text: ev.nome }), h("h2", { text: "Aguardando a primeira rodada" }),
      h("p", { class: "small", text: "As cartelas já estão prontas. A marcação começa quando o primeiro número for cantado." }));
  } else {
    info.append(h("span", { class: "label", text: ev.nome }), h("h2", { text: r.nome }),
      h("div", { class: "pills" },
        h("span", { class: "pill" + (r.status === "aberta" ? " live" : ""), text: r.status === "aberta" ? "Ao vivo" : "Encerrada" }),
        h("span", { class: "pill", text: PATTERNS[r.padrao] }),
        r.premio ? h("span", { class: "pill", text: "Prêmio: " + r.premio }) : null),
      h("p", { class: "small", text: sorteados.length + " de 75 números cantados" }));
    const rec = sorteados.slice(-7, -1).reverse();
    if (rec.length) info.append(h("div", { class: "recent" }, h("span", { class: "label", text: "Antes:" }), rec.map(n => h("span", { class: "mini-ball", text: letter(n) + " " + n }))));
  }
  return h("div", { class: "stage" }, ball, info);
}
function winnerBanner(r) {
  const w = r ? (r.status === "encerrada" ? r.ganhadores : r.bingo) || [] : [];
  if (!w.length) return null;
  // Nos aparelhos dos jogadores aparece só o primeiro nome.
  const nome = x => (S.isOrg ? x.nome : String(x.nome || "").split(" ")[0]);
  return h("div", { class: "winner", role: "status" }, h("strong", { text: "BINGO!" }),
    h("span", { text: w.map(x => "Cartela " + pad(x.n) + (x.nome ? " · " + nome(x) : "")).join("  |  ") }));
}

/* ====================== aba Sorteio ====================== */
function viewSorteio() {
  const ev = evAtual();
  if (!ev) {
    const aviso = h("div", { class: "empty" }, h("h2", { text: "Nenhum bingo marcado ainda" }),
      h("p", { class: "muted", text: S.isOrg ? "Abra a aba Cadastro para criar o próximo evento. Os jogadores já podem se cadastrar." : (S.meuTel && S.eu ? "Quando o próximo bingo começar, suas cartelas aparecem aqui." : "Faça seu cadastro agora. Quando o próximo bingo começar, suas cartelas aparecem aqui.") }));
    // Sem evento, o jogador ainda pode entrar e se cadastrar na plataforma.
    return S.isOrg ? [aviso] : [aviso, viewJogador(null, null, "linha")];
  }
  const r = rodadaMostrada(ev);
  const set = r ? new Set(r.sorteados) : null, padrao = r ? r.padrao : "linha";
  const out = [stage(ev, r), winnerBanner(r)];
  if (S.isOrg) {
    out.push(roundPanel(ev));
    const all = todasCartelas(S.estado.eventoAtual).sort((a, b) => {
      if (!set) return a.n - b.n;
      const ma = a.ativa ? missing(a.nums, set, padrao) : 99, mb = b.ativa ? missing(b.nums, set, padrao) : 99;
      return ma - mb || a.n - b.n;
    });
    out.push(h("section", { class: "block" }, h("h2", { text: "Todas as cartelas (" + all.length + ")" }),
      h("p", { class: "muted small", text: "Só você vê todas, das mais perto de ganhar para as mais longe. Cada jogador vê só as dele." }),
      all.length ? h("div", { class: "cards small-cards" }, all.map(c => cardEl(c, c.dono, set, padrao)))
        : h("p", { class: "muted", text: "Nenhuma cartela neste evento. Dê cartelas na aba Cadastro." })));
    return out;
  }
  out.push(viewJogador(ev, set, padrao));
  if (r) out.push(h("section", { class: "block" }, h("h2", { text: "Painel do sorteio" }), callerBoard(r.sorteados, null)));
  return out;
}
function viewJogador(ev, set, padrao) {
  if (S.meuTel && S.eu === undefined) return h("p", { class: "muted", text: "Carregando suas cartelas…" });
  if (S.meuTel && S.eu) {
    const mine = (S.eu.cartelas && S.eu.cartelas[S.estado.eventoAtual]) || [];
    return h("section", { class: "block" },
      h("div", { class: "row", style: "justify-content:space-between" }, h("h2", { text: (ev ? "Suas cartelas, " : "Olá, ") + S.eu.nome }),
        h("button", { class: "link", type: "button", text: "Sair", onclick: () => { setMeuTel(null); render(); } })),
      mine.length ? h("div", { class: "cards" }, mine.map(c => cardEl(c, fullName(S.eu), set, padrao)))
        : h("p", { class: "muted", text: ev ? "Seu cadastro está feito. Assim que o organizador liberar suas cartelas, elas aparecem aqui sozinhas." : "Seu cadastro está feito. Você não precisa fazer mais nada." }),
      pedirCartelas(ev, mine.length));
  }
  if (S.cadastroTel) {
    return h("div", { class: "panel login" }, h("h2", { text: "Primeira vez por aqui" }),
      h("p", { class: "small", text: "Não achamos o telefone " + fmtTel(S.cadastroTel) + ". Faça seu cadastro:" }),
      h("form", { class: "stack", onsubmit: e => { e.preventDefault(); criarCadastro(val("cad-nome"), val("cad-sobrenome")); } },
        h("div", { class: "field" }, h("label", { for: "cad-nome", class: "label", text: "Nome" }), h("input", { type: "text", id: "cad-nome", autocomplete: "given-name", maxlength: "40" })),
        h("div", { class: "field" }, h("label", { for: "cad-sobrenome", class: "label", text: "Sobrenome" }), h("input", { type: "text", id: "cad-sobrenome", autocomplete: "family-name", maxlength: "60" })),
        h("div", { class: "row" }, h("button", { class: "btn hot", type: "submit", disabled: S.busy, text: "Fazer cadastro" }),
          h("button", { class: "btn alt", type: "button", text: "Digitei errado", onclick: () => { S.cadastroTel = null; render(); } }))));
  }
  return h("div", { class: "panel login" }, h("h2", { text: "Entre com seu telefone" }),
    h("form", { class: "row", onsubmit: e => { e.preventDefault(); entrarComTelefone(val("tel-input")); } },
      h("input", { type: "tel", id: "tel-input", inputmode: "numeric", autocomplete: "tel-national", placeholder: "(88) 99999-9999", "aria-label": "Telefone com DDD", class: "tel-input",
        oninput: e => { const d = digits(e.target.value).slice(0, 11); e.target.value = fmtTel(d); } }),
      h("button", { class: "btn hot", type: "submit", disabled: S.busy, text: "Entrar" })),
    h("p", { class: "muted small", text: "Use o seu número com DDD. Na primeira vez, você faz um cadastro rápido com nome e sobrenome." }));
}

// Pedido de cartelas: monta a mensagem e abre o WhatsApp da loja.
function linkPedido(ev) {
  const q = Math.min(Math.max(parseInt(val("pedir-qtd"), 10) || 1, 1), 20);
  const quem = fullName(S.eu) + ", telefone " + fmtTel(S.eu.telefone) + ",";
  const para = ev ? "para o " + ev.nome : "para o próximo bingo";
  const msg = "Olá, Toca do Roshan! Sou " + quem + " e quero " + q + (q > 1 ? " cartelas " : " cartela ") + para + ".";
  return "https://wa.me/" + WHATSAPP_LOJA + "?text=" + encodeURIComponent(msg);
}
function pedirCartelas(ev, tem) {
  return h("div", { class: "panel pedir" }, h("h2", { text: tem ? "Quer mais cartelas?" : "Pedir cartelas" }),
    h("p", { class: "small muted", text: "Escolha quantas e mande o pedido pelo WhatsApp da loja. Depois que o pedido for confirmado, as cartelas aparecem aqui sozinhas." }),
    h("div", { class: "row" },
      h("span", { class: "add-cards" },
        h("input", { type: "number", id: "pedir-qtd", class: "qtd", min: "1", max: "20", value: "1", inputmode: "numeric", "aria-label": "Quantidade de cartelas" }),
        h("a", { class: "btn hot", id: "pedir-link", href: "https://wa.me/" + WHATSAPP_LOJA, target: "_blank", rel: "noopener",
          onclick: e => { e.currentTarget.href = linkPedido(ev); }, text: "Pedir pelo WhatsApp" }))),
    h("p", { class: "small muted", text: "WhatsApp da loja: " + fmtTel(WHATSAPP_LOJA.replace(/^55/, "")) }));
}

/* ====================== controle da rodada ====================== */
function roundPanel(ev) {
  const r = rodadaAberta(ev);
  const p = h("div", { class: "panel" });
  if (r) {
    p.append(h("div", { class: "row", style: "justify-content:space-between" }, h("h2", { text: r.nome + " · ao vivo" }),
      h("span", { class: "muted small", text: PATTERNS[r.padrao] + (r.premio ? " · " + r.premio : "") })));
    p.append(h("form", { class: "row", onsubmit: e => {
        e.preventDefault(); const n = parseInt(val("call-input"), 10);
        if (!(n >= 1 && n <= 75)) { S.notice = "Digite um número de 1 a 75."; return render(); }
        acoes.cantar(n);
      } },
      h("input", { type: "number", id: "call-input", min: "1", max: "75", inputmode: "numeric", placeholder: "Número sorteado", "aria-label": "Número sorteado", style: "width:170px" }),
      h("button", { class: "btn hot", type: "submit", disabled: S.busy, text: "Cantar número" }),
      h("button", { class: "btn alt", type: "button", disabled: S.busy || !r.sorteados.length, text: "Desfazer último", onclick: acoes.desfazer })));
    p.append(h("p", { class: "muted small", text: "Ou toque no número no painel abaixo. Cada número aparece na hora nas cartelas de todo mundo." }));
    p.append(callerBoard(r.sorteados, acoes.cantar));
    if (S.confirm === "encerrar") p.append(h("div", { class: "confirm" },
      h("span", { text: "Encerrar " + r.nome + "? " + ((r.bingo || []).length ? "Os ganhadores ficam no histórico, e as cartelas premiadas saem das próximas rodadas deste evento." : "Ainda não há ganhador.") }),
      h("button", { class: "btn", type: "button", text: "Encerrar rodada", onclick: acoes.encerrar }),
      h("button", { class: "btn alt", type: "button", text: "Cancelar", onclick: () => { S.confirm = null; render(); } })));
    else p.append(h("div", { class: "row" }, h("button", { class: "btn alt", type: "button", text: "Encerrar rodada", onclick: () => { S.confirm = "encerrar"; render(); } })));
  } else {
    p.append(h("h2", { text: "Nova rodada" }), h("p", { class: "muted small", text: "As mesmas cartelas do evento voltam limpas. Só os números desta rodada contam." }));
    p.append(h("form", { class: "row", onsubmit: e => { e.preventDefault(); acoes.abrirRodada(val("rd-nome"), val("rd-premio"), document.getElementById("rd-padrao").value); } },
      h("div", { class: "field" }, h("label", { for: "rd-nome", class: "label", text: "Nome" }), h("input", { type: "text", id: "rd-nome", placeholder: "Rodada " + (ev.rodadas.length + 1) })),
      h("div", { class: "field" }, h("label", { for: "rd-premio", class: "label", text: "Prêmio" }), h("input", { type: "text", id: "rd-premio", placeholder: "Opcional" })),
      h("div", { class: "field" }, h("label", { for: "rd-padrao", class: "label", text: "Para ganhar" }),
        h("select", { id: "rd-padrao" }, Object.keys(PATTERNS).map(k => h("option", { value: k, text: PATTERNS[k] })))),
      h("button", { class: "btn hot", type: "submit", disabled: S.busy, text: "Abrir rodada", style: "align-self:flex-end" })));
  }
  return p;
}

/* ====================== aba Cadastro ====================== */
function viewCadastro() {
  const out = [];
  const ev = evAtual(), evId = S.estado.eventoAtual;
  // eventos
  const evP = h("div", { class: "panel" }, h("h2", { text: "Eventos" }));
  const ids = Object.keys(S.estado.eventos);
  if (ids.length > 1) evP.append(h("div", { class: "events" }, ids.map(id =>
    h("button", { class: "chip", type: "button", "aria-pressed": String(id === evId), text: S.estado.eventos[id].nome, onclick: () => id !== evId && acoes.escolherEvento(id) }))));
  if (ev) {
    evP.append(h("p", {}, h("strong", { text: ev.nome }), ev.data ? h("span", { class: "muted", text: " · " + ev.data.split("-").reverse().join("/") }) : null,
      h("span", { class: "muted", text: " · " + todasCartelas(evId).length + " cartelas · " + ev.rodadas.length + " rodadas" })));
    evP.append(h("p", { class: "muted small", text: "O evento marcado é o que os jogadores veem." }));
    if (S.confirm === "apagar-evento") evP.append(h("div", { class: "confirm" }, h("span", { text: "Apagar este evento, com as cartelas e rodadas dele? Não dá para desfazer." }),
      h("button", { class: "btn hot", type: "button", text: "Apagar evento", onclick: () => acoes.apagarEvento(evId) }),
      h("button", { class: "btn alt", type: "button", text: "Cancelar", onclick: () => { S.confirm = null; render(); } })));
    else evP.append(h("div", { class: "row" }, h("button", { class: "btn alt", type: "button", text: "Apagar este evento", onclick: () => { S.confirm = "apagar-evento"; render(); } })));
  }
  evP.append(h("form", { class: "row", onsubmit: e => { e.preventDefault(); acoes.criarEvento(val("ev-nome"), val("ev-data")); } },
    h("div", { class: "field" }, h("label", { for: "ev-nome", class: "label", text: "Novo evento" }), h("input", { type: "text", id: "ev-nome", placeholder: "Ex.: Bingo de Natal" })),
    h("div", { class: "field" }, h("label", { for: "ev-data", class: "label", text: "Data" }), h("input", { type: "date", id: "ev-data" })),
    h("button", { class: "btn", type: "submit", disabled: S.busy, text: "Criar evento", style: "align-self:flex-end" })));
  out.push(evP);

  // jogadores: um bloco que abre e fecha para cada pessoa, com as cartelas dela
  const jP = h("div", { class: "panel" }, h("h2", { text: "Jogadores (" + S.jogadores.length + ")" }),
    h("p", { class: "muted small", text: "Os jogadores se cadastram sozinhos pelo telefone. Você também pode cadastrar alguém aqui. Toque no nome para ver e mexer nas cartelas da pessoa." }));
  jP.append(h("form", { class: "row", style: "align-items:flex-end", onsubmit: e => { e.preventDefault();
      acoes.cadastrarJogador(val("pl-tel"), val("pl-nome"), val("pl-sobrenome"), Math.min(Math.max(parseInt(val("pl-qtd"), 10) || 0, 0), 20)); } },
    h("div", { class: "field" }, h("label", { for: "pl-nome", class: "label", text: "Nome" }), h("input", { type: "text", id: "pl-nome", placeholder: "Ana" })),
    h("div", { class: "field" }, h("label", { for: "pl-sobrenome", class: "label", text: "Sobrenome" }), h("input", { type: "text", id: "pl-sobrenome", placeholder: "Souza" })),
    h("div", { class: "field" }, h("label", { for: "pl-tel", class: "label", text: "Telefone" }), h("input", { type: "tel", id: "pl-tel", inputmode: "numeric", placeholder: "(88) 99999-9999",
      oninput: e => { e.target.value = fmtTel(digits(e.target.value).slice(0, 11)); } })),
    evId ? h("div", { class: "field" }, h("label", { for: "pl-qtd", class: "label", text: "Cartelas agora" }), h("input", { type: "number", id: "pl-qtd", min: "0", max: "20", value: "1", style: "width:96px" })) : null,
    h("button", { class: "btn", type: "submit", disabled: S.busy, text: "Cadastrar" })));
  const js = S.jogadores.slice().sort((a, b) => fullName(a).localeCompare(fullName(b), "pt-BR"));
  if (js.length) {
    if (evId) jP.append(h("div", { class: "row" },
      h("form", { class: "row", onsubmit: e => { e.preventDefault(); acharCartela(val("achar-n")); } },
        h("input", { type: "number", id: "achar-n", class: "qtd", min: "1", inputmode: "numeric", placeholder: "Nº", "aria-label": "Número da cartela" }),
        h("button", { class: "btn alt", type: "submit", text: "Achar cartela" })),
      h("button", { class: "btn alt", type: "button", disabled: S.busy, text: "1 cartela para quem ainda não tem", onclick: acoes.paraQuemNaoTem })));
    const lista = h("div", { class: "players-list" });
    js.forEach(j => {
      const tel = j.telefone;
      const cs = ((j.cartelas && j.cartelas[evId]) || []).slice().sort((a, b) => a.n - b.n);
      const resumo = !evId ? "" : cs.length ? cs.length + (cs.length > 1 ? " cartelas · " : " cartela · ") + cs.map(c => pad(c.n)).join(", ") : "sem cartelas";
      const box = h("details", { class: "player-box", id: "pb-" + tel, open: S.abertos.has(tel) ? "open" : null,
        ontoggle: e => { if (e.target.open) S.abertos.add(tel); else S.abertos.delete(tel); } },
        h("summary", {}, h("span", { class: "p-name", text: fullName(j) }), h("span", { class: "p-meta", text: fmtTel(tel) + (resumo ? " · " + resumo : "") })));
      const body = h("div", { class: "p-body" });
      if (evId) {
        body.append(h("div", { class: "row" }, h("span", { class: "label", text: "Adicionar cartelas" }),
          h("span", { class: "add-cards" },
            h("input", { type: "number", id: "qtd-" + tel, class: "qtd", min: "1", max: "20", value: "1", inputmode: "numeric", "aria-label": "Quantas cartelas adicionar para " + j.nome,
              onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); acoes.adicionarCartelas(tel); } } }),
            h("button", { class: "btn alt", type: "button", disabled: S.busy, text: "Adicionar", onclick: () => acoes.adicionarCartelas(tel) }))));
        if (cs.length) {
          const ul = h("ul", { class: "p-cards" });
          cs.forEach(c => ul.append(h("li", { id: "pc-" + c.n, class: S.destaque === c.n ? "hl" : null },
            h("span", { class: "n", text: "Nº " + pad(c.n) }),
            c.premiada ? h("span", { class: "tag-prize", text: "premiada · " + c.premiada }) : h("span", {}),
            h("label", { class: "joga" }, h("input", { type: "checkbox", checked: c.ativa, disabled: S.busy, onchange: e => acoes.marcarCartela(tel, c.n, e.target.checked) }), "Joga"),
            S.confirm === "rmc-" + c.n
              ? h("span", { class: "row" }, h("button", { class: "btn hot", type: "button", text: "Excluir", onclick: () => acoes.removerCartela(tel, c.n) }),
                  h("button", { class: "btn alt", type: "button", text: "Cancelar", onclick: () => { S.confirm = null; render(); } }))
              : h("button", { class: "link", type: "button", text: "Excluir", onclick: () => { S.confirm = "rmc-" + c.n; render(); } }))));
          body.append(ul);
        } else body.append(h("p", { class: "muted small", text: "Nenhuma cartela neste evento." }));
      } else body.append(h("p", { class: "muted small", text: "Crie um evento para dar cartelas." }));
      body.append(h("div", { class: "row p-edit" },
        h("input", { type: "text", id: "jn-" + tel, value: j.nome, "aria-label": "Nome" }),
        h("input", { type: "text", id: "js-" + tel, value: j.sobrenome || "", "aria-label": "Sobrenome" }),
        h("button", { class: "btn alt", type: "button", disabled: S.busy, text: "Salvar nome", onclick: () => acoes.salvarNome(tel) })));
      body.append(S.confirm === "rm-" + tel
        ? h("div", { class: "confirm" }, h("span", { text: "Remover " + j.nome + " da plataforma, com todas as cartelas?" }),
            h("button", { class: "btn hot", type: "button", text: "Remover", onclick: () => acoes.removerJogador(tel) }),
            h("button", { class: "btn alt", type: "button", text: "Cancelar", onclick: () => { S.confirm = null; render(); } }))
        : h("div", {}, h("button", { class: "link", type: "button", text: "Remover jogador", onclick: () => { S.confirm = "rm-" + tel; render(); } })));
      box.append(body);
      lista.append(box);
    });
    jP.append(lista);
    if (evId) jP.append(h("p", { class: "muted small", text: "As cartelas são fixas: os números não mudam de uma rodada para outra. Cartela que ganha uma rodada sai sozinha das próximas rodadas do evento. Marque “Joga” para devolver uma cartela ao jogo." }));
  } else jP.append(h("p", { class: "muted", text: "Ninguém cadastrado ainda. Mande o link do site para os amigos ou cadastre aqui." }));
  out.push(jP);

  if (ev) {

    const feitas = ev.rodadas.filter(r => r.status === "encerrada");
    if (feitas.length) out.push(h("div", { class: "panel" }, h("h2", { text: "Histórico de rodadas" }), h("ul", { class: "history" },
      feitas.slice().reverse().map(r => h("li", {}, h("strong", { text: r.nome }),
        h("span", { class: "muted", text: " · " + r.sorteados.length + " números · " + PATTERNS[r.padrao] + (r.premio ? " · " + r.premio : "") }),
        h("div", { class: "small", text: (r.ganhadores || []).length ? "Ganhou: " + r.ganhadores.map(w => "Nº " + pad(w.n) + (w.nome ? " (" + w.nome + ")" : "")).join(", ") : "Sem ganhador registrado" }))))));
  }
  return out;
}

/* ====================== área do organizador ====================== */
function viewLoginOrg() {
  return h("div", { class: "panel login" }, h("h2", { text: "Área do organizador" }),
    db.demo ? h("p", { class: "small", text: "Modo demonstração: qualquer e-mail e senha entram." }) : null,
    h("form", { class: "stack", onsubmit: e => { e.preventDefault(); run(() => db.login(val("org-email"), document.getElementById("org-senha").value), ["org-senha"]); } },
      h("div", { class: "field" }, h("label", { for: "org-email", class: "label", text: "E-mail" }), h("input", { type: "email", id: "org-email", autocomplete: "username" })),
      h("div", { class: "field" }, h("label", { for: "org-senha", class: "label", text: "Senha" }), h("input", { type: "password", id: "org-senha", autocomplete: "current-password" })),
      h("div", { class: "row" }, h("button", { class: "btn hot", type: "submit", disabled: S.busy, text: "Entrar" }),
        h("button", { class: "btn alt", type: "button", text: "Voltar ao sorteio", onclick: () => go("sorteio") }))));
}
function setUser(u) {
  S.user = u;
  const ok = !!u && (db.demo || emailsOrganizadores.map(x => x.toLowerCase()).includes(u.email));
  S.isOrg = ok; S.orgDenied = !!u && !ok;
  if (unJogadores) { unJogadores(); unJogadores = null; }
  S.jogadores = [];
  if (ok) unJogadores = db.watchJogadores(list => { S.jogadores = list; render(); },
    e => { S.notice = e && e.code === "permission-denied" ? "Esta conta não tem permissão de organizador nas regras do Firebase." : errMsg(e); S.isOrg = false; render(); });
  if (ok && S.tab === "login") S.tab = "sorteio";
  render();
}

/* ====================== montagem ====================== */
const root = () => document.getElementById("root");
function go(tab) {
  S.tab = tab; S.confirm = null; S.notice = "";
  try { history.replaceState(null, "", tab === "sorteio" ? location.pathname : "#" + (tab === "login" ? "organizador" : tab)); } catch (e) {}
  render();
}
function render() {
  const el = root();
  // guarda o que está digitado para não perder quando os dados mudam ao vivo
  const keep = {};
  el.querySelectorAll("input[id],select[id],textarea[id]").forEach(i => { keep[i.id] = i.type === "checkbox" ? { c: i.checked } : { v: i.value }; });
  const focus = document.activeElement && document.activeElement.id;

  let tab = S.tab;
  if ((tab === "cadastro") && !S.isOrg) tab = S.user ? "sorteio" : "login";
  if (tab === "login" && S.isOrg) tab = "sorteio";

  const tabs = S.isOrg ? h("div", { class: "tabs", role: "group", "aria-label": "Seções" },
    h("button", { type: "button", "aria-pressed": String(tab === "sorteio"), text: "Sorteio", onclick: () => go("sorteio") }),
    h("button", { type: "button", "aria-pressed": String(tab === "cadastro"), text: "Cadastro", onclick: () => go("cadastro") })) : null;
  const kids = [h("header", { class: "top" },
    h("div", { class: "brand" }, logo(), h("div", { class: "name" }, h("span", { class: "tocado", text: "TOCA DO" }), h("h1", { text: "ROSHAN" }), h("span", { class: "tag", text: "BINGO" }))),
    tabs)];
  if (db.demo) kids.push(h("div", { class: "demo" }, h("strong", { text: "Modo demonstração. " }),
    "Os dados ficam só neste navegador. Para usar de verdade, configure o Firebase (veja o README). ",
    h("button", { class: "link", type: "button", text: "Recomeçar exemplo", onclick: () => { db.reset(); S.notice = ""; } })));
  if (S.orgDenied) kids.push(h("div", { class: "notice", text: "A conta " + S.user.email + " não está na lista de organizadores em config.js." }));
  if (S.notice) kids.push(h("div", { class: "notice", role: "status", text: S.notice }));
  if (!S.estadoOk) kids.push(h("p", { class: "muted", text: "Carregando o bingo…" }));
  else if (tab === "login") kids.push(viewLoginOrg());
  else if (tab === "cadastro") kids.push(...viewCadastro());
  else kids.push(...viewSorteio().filter(Boolean));
  kids.push(h("footer", { class: "foot" },
    S.isOrg || S.user ? h("span", { class: "small muted" }, "Organizador: " + S.user.email + " · ", h("button", { class: "link", type: "button", text: "Sair", onclick: () => run(() => db.logout()) }))
      : tab !== "login" ? h("button", { class: "link", type: "button", text: "Área do organizador", onclick: () => go("login") }) : null));
  if (S.busy) kids.push(h("div", { class: "busy", role: "status", text: "Salvando…" }));
  el.replaceChildren(...kids);

  for (const id in keep) {
    if (skipRestore.has(id)) continue;
    const i = document.getElementById(id); if (!i) continue;
    if ("c" in keep[id]) i.checked = keep[id].c; else i.value = keep[id].v;
  }
  skipRestore.clear();
  if (focus) { const f = document.getElementById(focus); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
}

async function start() {
  window.__bingoOk = true;
  window.addEventListener("hashchange", () => {
    const hh = location.hash.replace("#", "");
    const tab = hh === "cadastro" ? "cadastro" : hh === "organizador" ? "login" : "sorteio";
    if (tab !== S.tab) { S.tab = tab; S.confirm = null; S.notice = ""; render(); }
  });
  try { db = firebaseConfig ? await makeFirebase(firebaseConfig) : makeDemo(); }
  catch (e) {
    console.error(e);
    root().replaceChildren(h("div", { class: "notice", text: "Não foi possível conectar ao Firebase. Confira o config.js e a internet." }));
    return;
  }
  const hash = location.hash.replace("#", "");
  S.tab = hash === "cadastro" ? "cadastro" : hash === "organizador" ? "login" : "sorteio";
  db.watchEstado(est => {
    const ev = est.eventoAtual && est.eventos[est.eventoAtual];
    const r = ev ? (ev.rodadas.find(x => x.status === "aberta") || ev.rodadas[ev.rodadas.length - 1]) : null;
    const last = r && r.sorteados.length ? r.sorteados[r.sorteados.length - 1] : null;
    S.fresh = S.estadoOk && last && last !== S.lastSeen ? last : null;
    S.lastSeen = last;
    S.estado = est; S.estadoOk = true; render();
  }, e => { S.notice = errMsg(e); S.estadoOk = true; render(); });
  db.onAuth(setUser);
  if (S.meuTel) setMeuTel(S.meuTel);
  render();
}
start();
