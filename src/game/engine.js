// ゲームの状態とシミュレーション。画面(React)には依存しない。
// 状態 G は1つのミュータブルなオブジェクトで、更新後に画面側が再描画する。
//
// 構造の要点
//  - 人類側の対抗は4つの研究ライン(解析・検査・治療・ワクチン)。1本のバーではない。
//    菌を広める側ではAIが、世界を救う側ではプレイヤーが、資金を配分して進める。
//  - 菌側は特性スロットに限りがあり、買い直しは半額しか戻らない。数日おきの特殊変異(ドラフト)と、
//    人類の研究を妨害する能力を使い分けて戦う。
//  - 世界を救う側は、資金・信頼・経済のバランスを取りながら、地域ごとの施策を組み合わせる。
//    検査が足りない地域の感染者数は推定値になる。
//  - 判断を迫るイベントが起き、ストーリーでは時代ごとの設定(cfg)と史実の分岐がかかる。
import { RG, LINKS } from '../data/world.js';
import { ORGS, FLAVOR, FLAVOR_RES } from '../data/organisms.js';
import { MUTATIONS, MUT_SLOTS, mutationById } from '../data/mutations.js';
import { RANDOM_EVENTS } from '../data/events.js';

export const rnd = Math.random;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pick = (a) => a[Math.floor(rnd() * a.length)];

export const TICK_MS = [0, 520, 260, 110];

/* ------------------------------------------------------------ 定数 */
export const GROUPS = ['inf', 'env', 'res', 'sym'];
export const GROUP_SLOTS = { inf: 4, env: 2, res: 3, sym: 4 };
// 「人類を滅ぼす」の達成基準:死者がこの割合に達すると文明が崩れる(人類側の敗北条件と同じ)
export const KILL_DEAD = 0.6;
export const SLOT_UP_MAX = 2;
export { MUT_SLOTS };

export const TRACKS = [
  { id: 'gen', n: '病原体の解析', d: '正体を突き止める。他の研究の足がかりになり、敵の情報も見えてくる。', cost: 3, base: 1.0 },
  { id: 'diag', n: '検査・診断', d: '感染者を見つけ出す。検査の精度と、封じ込めの強さに効く。', cost: 3, base: 0.9 },
  { id: 'treat', n: '治療法', d: '回復を早め、死亡を減らす。病院が整った地域ほどよく効く。', cost: 4, base: 0.55 },
  { id: 'vacc', n: 'ワクチン', d: '完成に近づくと、接種で免疫をつけられる。変異株で効きが落ちる。', cost: 5, base: 0.5 },
];

const LOCK_EFF = [0, 0.22, 0.4, 0.55];
const MASK_EFF = 0.1;
export const COSTS = { quar: 30, hosp: 35, border: 20, campaign: 25, stimulus: 40, update: 60, coop: 45, refine: 50 };

const BASE_CFG = {
  popFactor: 1,
  cap: { gen: 100, diag: 100, treat: 100, vacc: 100 }, // 時代ごとの研究の上限(その時代の技術)
  ban: [], // その時代にない施策: lock mask test vacc border quar hosp campaign
  funds: 120, trust: 70, econ: 100,
  seeds: 3, seedAmount: 0.002, seedRegions: null,
  season: true, aiPace: 0.6, resPace: 0.25, dnaRate: 1, startDate: null, maxDay: 720,
  evolveRate: 1.4, randomEvents: true, fixedLength: false, noSevDrift: false, // noSevDrift:史実の病原体は、変異で致死性が跳ね上がらない
};

// 世界を救う側:収束までの死者がこの割合以上なら、収束しても敗北
export const RES_LOSS_DEAD = 0.25;
// 評価ランク:敗北ライン(lossDead)に対して、被害をどれだけ抑えたか
export const rankOf = (rate, lossDead = RES_LOSS_DEAD) => { const x = rate / lossDead; return x < 0.1 ? 'S' : x < 0.3 ? 'A' : x < 0.55 ? 'B' : x < 0.8 ? 'C' : 'D'; };

const pctText = (rate) => (rate * 100).toFixed(rate < 0.01 ? 2 : 1) + '%';

export const alive = (r) => r.S + r.I + r.R + r.V;

export function totals(G) {
  let S = 0, I = 0, R = 0, V = 0, D = 0;
  for (const r of G.regs) { S += r.S; I += r.I; R += r.R; V += r.V; D += r.D; }
  return { S, I, R, V, D, alive: S + I + R + V };
}

export function fmt(m) {
  const n = m * 1e6;
  if (n >= 1e8) return (n / 1e8).toFixed(2) + '億';
  if (n >= 1e4) return Math.round(n / 1e4).toLocaleString() + '万';
  return Math.max(0, Math.round(n)).toLocaleString();
}

/** 日数 → 暦(時代設定があるとき) */
export function dateOf(G) {
  const s = G.cfg.startDate;
  if (!s) return null;
  const d = new Date(Date.UTC(s[0], s[1] - 1, s[2]));
  d.setUTCDate(d.getUTCDate() + G.day);
  return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
}

export const isBanned = (G, key) => G.cfg.ban.includes(key);

/* ------------------------------------------------------------ 能力値 */
/** 菌の基礎能力 + 取得済みの特性・特殊変異 + 一時効果から、現在の能力値を計算する */
export function calcStats(G) {
  const b = G.o;
  const s = { inf: b.inf, sev: b.sev, rec: b.rec, res: b.res0 || 0, route: b.route, sneak: b.sneak0 || 0, aware: b.aware, cb: { t: 0, c: 0, h: 0, w: 0 }, cl: b.cl };
  const add = (f) => {
    s.inf += f.inf || 0; s.sev += f.sev || 0; s.rec += f.rec || 0; s.res += f.res || 0;
    s.route += f.route || 0; s.sneak += f.sneak || 0; s.aware += f.aware || 0;
    s.cb.c += f.c || 0; s.cb.h += f.h || 0; s.cb.w += f.w || 0;
  };
  for (const t of b.traits) if (G.owned.has(t.id)) add(t.fx);
  for (const id of G.mutOwned) add(mutationById[id].fx);
  for (const m of G.mods) add(m.fx);
  s.rec = Math.max(0, s.rec); s.sev = Math.max(0, s.sev); s.aware = Math.max(0.02, s.aware); s.sneak = clamp(s.sneak, 0, 1);
  return s;
}

export function news(G, msg, kind) {
  G.news.unshift({ day: G.day, msg, kind: kind || '' });
  if (G.news.length > 80) G.news.pop();
}

/* ------------------------------------------------------------ 作成 */
/**
 * 新しいゲームを作る。
 * @param {{mode:'out'|'res', org:object, name?:string, story?:object|null}} cfg
 *   mode: out=菌を広める側 / res=世界を救う側。story.setup があれば時代設定として使う。
 */
export function createGame({ mode, org, name, story = null }) {
  // 目標ごとの難易度調整:壊滅(死者6割)は人類の治療完成と競うので、研究をやや遅く・DNAをやや多くする
  const goalTune = org.goal === 'kill' ? { aiPace: 0.55, dnaRate: 1.8 } : { aiPace: 0.6, dnaRate: 1.1 };
  const cfg = { ...BASE_CFG, ...goalTune, ...(story?.setup || {}), cap: { ...BASE_CFG.cap, ...(story?.setup?.cap || {}) } };
  const regs = RG.map((d) => ({
    d: { ...d, pop0: d.pop, pop: d.pop * cfg.popFactor },
    S: d.pop * cfg.popFactor, I: 0, R: 0, V: 0, D: 0,
    q: 0, hosp: 0, lock: 0, mask: false, test: 0, vlvl: 0, closed: false, seen: false, deadSeen: false,
  }));
  const G = {
    mode, o: org, name: name || org.n, day: 0, phase: 'pick', over: false, speed: 1, sel: null, cfg,
    regs, owned: new Set(), mutOwned: [], mods: [], paid: {}, slotUp: {}, cd: {}, draft: null,
    abilityUses: 0, dna: 12, funds: cfg.funds, trust: cfg.trust, econ: cfg.econ, ratio: 1, aware: 0, detected: false, cureDone: false,
    tr: { gen: 0, diag: 0, treat: 0, vacc: 0 }, alloc: { gen: 1, diag: 1, treat: 1, vacc: 1 },
    cap: { ...cfg.cap }, vaccEff: 1, treatEff: 1, drift: 0, boostUntil: 0, season: 1,
    peakI: 0, bubbles: [], news: [], pop0: regs.reduce((a, r) => a + r.d.pop, 0), mile: 0, econLow: 0, trustLow: 0, lastEvent: 0,
    responseDays: 0, hint: '', end: null, event: null, eventQueue: [], story, firedEvents: new Set(), usedEvents: {},
  };
  // 時代に存在しない研究は、最初から配分しない
  for (const t of TRACKS) if (G.cap[t.id] <= 0) G.alloc[t.id] = 0;
  G.st = calcStats(G);

  if (mode === 'out') {
    G.hint = '最初に増やす地域を地図から選んでください';
    news(G, '「' + G.name + '」の培養を開始する');
  } else {
    G.phase = 'run'; G.speed = 0;
    const ids = cfg.seedRegions || RG.map((_, i) => i).sort(() => rnd() - 0.5).slice(0, cfg.seeds);
    for (const i of ids) { const r = G.regs[i]; r.S -= cfg.seedAmount * cfg.popFactor; r.I = cfg.seedAmount * cfg.popFactor; r.seen = true; }
    G.hint = '「' + G.name + '」が複数の地域で発生。▶を押して対策を始めよう';
    news(G, story ? story.opening || '感染の拡大が確認された' : '正体不明の' + org.n + '「' + G.name + '」が' + ids.map((i) => RG[i].n).join('・') + 'で確認された', 'bad');
  }
  if (story) {
    news(G, story.briefing, 'good');
    G.hint = story.title + ':' + story.objective;
    // 開始と同時に起きる史実のイベント
    (story.timeline || []).forEach((e, i) => { if (e.day <= 0) { G.firedEvents.add(i); openEvent(G, { kind: 'warn', ...e.event }); } });
  }
  return G;
}

export function launch(G, i) {
  const r = G.regs[i], m = 0.0002 * G.cfg.popFactor;
  r.S -= m; r.I += m; r.seen = true;
  G.phase = 'run'; G.sel = i; G.hint = ''; G.speed = 1;
  news(G, r.d.n + 'に最初の感染者が現れた');
}

/* ------------------------------------------------------------ イベント */
const H = {
  rnd,
  news,
  pickRegion: (G, pred) => { const c = G.regs.filter(pred); return c.length ? pick(c) : null; },
  burst: (r, frac) => { const m = Math.min(r.S, r.S * frac); r.S -= m; r.I += m; },
  seed: (r, amt) => { const m = Math.min(r.S, amt); r.S -= m; r.I += m; r.seen = true; },
  addMod: (G, fx, days) => { G.mods.push({ fx, until: G.day + days }); G.st = calcStats(G); },
  makeDraft: (G) => makeDraft(G),
};

export function openEvent(G, ev) {
  if (G.event) { G.eventQueue.push(ev); return; }
  G.event = ev;
}

export function chooseEvent(G, i) {
  const ev = G.event;
  if (!ev) return;
  const ch = ev.choices[i];
  const result = ch ? ch.run(G, H) : '';
  G.trust = clamp(G.trust, 0, 100); G.econ = clamp(G.econ, 0, 100); G.funds = Math.max(0, G.funds);
  G.st = calcStats(G);
  news(G, ev.title + ' → ' + ch.label + (result ? '。' + result : ''), ev.kind || 'warn');
  G.event = G.eventQueue.shift() || null;
}

function maybeRandomEvent(G) {
  if (G.cfg.randomEvents === false || G.event || G.eventQueue.length || G.day < 8 || G.day - G.lastEvent < 24 || rnd() > 0.07) return;
  const side = G.mode;
  const pool = RANDOM_EVENTS.filter((e) => (e.side === side || e.side === 'both') && (!G.usedEvents[e.id] || G.day - G.usedEvents[e.id] > 90) && (!e.when || e.when(G)));
  if (!pool.length) return;
  const ev = pick(pool);
  G.usedEvents[ev.id] = G.day; G.lastEvent = G.day;
  openEvent(G, ev);
}

/* ------------------------------------------------------------ 菌側:特性・スロット・変異・能力 */
export const slotCap = (G, g) => (G.o.slots?.[g] ?? GROUP_SLOTS[g]) + (G.slotUp[g] || 0);
export const slotUsed = (G, g) => G.o.traits.filter((t) => t.g === g && G.owned.has(t.id)).length;
export const traitCost = (G, t) => Math.ceil(t.cost * (1 + 0.08 * G.owned.size));
export const slotUpCost = (G, g) => 25 + 15 * (G.slotUp[g] || 0);

/** 買えない理由。買えるなら null */
export function whyNotBuy(G, t) {
  if (G.owned.has(t.id)) return '取得済み';
  if (t.req && !G.owned.has(t.req)) return '前提の特性が必要';
  if (slotUsed(G, t.g) >= slotCap(G, t.g)) return 'スロットが埋まっている';
  if (G.dna < traitCost(G, t)) return 'DNAが足りない';
  return null;
}

export function buy(G, id) {
  const t = G.o.traits.find((x) => x.id === id);
  if (!t || whyNotBuy(G, t)) return;
  const c = traitCost(G, t);
  G.dna -= c; G.owned.add(id); G.paid[id] = c; G.st = calcStats(G);
  news(G, '進化: ' + t.n, 'good');
}

/** 特性を外す。支払ったDNAの半分が戻る(これに依存する特性があれば外せない) */
export function sell(G, id) {
  const t = G.o.traits.find((x) => x.id === id);
  if (!t || !G.owned.has(id)) return;
  if (G.o.traits.some((x) => x.req === id && G.owned.has(x.id))) return;
  const back = Math.floor((G.paid[id] || t.cost) / 2);
  G.dna += back; G.owned.delete(id); delete G.paid[id]; G.st = calcStats(G);
  news(G, '退化: ' + t.n + '(DNA +' + back + ')', 'warn');
}

export function buySlot(G, g) {
  if ((G.slotUp[g] || 0) >= SLOT_UP_MAX || G.dna < slotUpCost(G, g)) return;
  G.dna -= slotUpCost(G, g); G.slotUp[g] = (G.slotUp[g] || 0) + 1;
  news(G, 'ゲノムが拡張された', 'good');
}

function applySide(G, side) {
  if (!side) return;
  for (const [k, v] of Object.entries(side)) {
    if (k === 'vaccEff') G.vaccEff = Math.max(0.3, G.vaccEff + v);
    else if (k === 'treatEff') G.treatEff = Math.max(0.3, G.treatEff + v);
    else if (G.tr[k] != null) G.tr[k] = Math.max(0, G.tr[k] + v);
  }
}

function makeDraft(G) {
  const kill = G.o.goal === 'kill';
  const pool = MUTATIONS.filter((m) => !G.mutOwned.includes(m.id) && (kill || !m.tags?.includes('lethal')));
  const options = [...pool].sort(() => rnd() - 0.5).slice(0, 3).map((m) => m.id);
  if (!options.length) return;
  G.draft = { options, until: G.day + 12 };
  news(G, '突然変異が起きた。特殊変異を1つ選べる', 'good');
}

export function pickDraft(G, id) {
  if (!G.draft || !G.draft.options.includes(id) || G.mutOwned.length >= MUT_SLOTS) return;
  const m = mutationById[id];
  G.mutOwned.push(id); G.draft = null; applySide(G, m.side); G.st = calcStats(G);
  news(G, '特殊変異: ' + m.n, 'good');
}

export function skipDraft(G) {
  if (!G.draft) return;
  G.dna += 8; G.draft = null;
  news(G, '変異を見送った(DNA +8)');
}

export function dropMut(G, id) {
  G.mutOwned = G.mutOwned.filter((x) => x !== id); G.st = calcStats(G);
  news(G, '特殊変異を手放した: ' + mutationById[id].n, 'warn');
}

/** 菌が使える能力。人類の研究を妨げる・消えかけた感染を立て直す、など */
export const ABILITIES = [
  { id: 'drift', n: '抗原の変異', d: 'ワクチンの開発を後退させ、効きを落とす', cost: 22, cd: 18, need: (G) => G.tr.vacc > 0 ? null : 'ワクチン開発がまだ始まっていない',
    run: (G) => { G.tr.vacc = Math.max(0, G.tr.vacc - 18); G.vaccEff = Math.max(0.3, G.vaccEff - 0.12); return 'ワクチンの狙いが外れた'; } },
  { id: 'resist', n: '薬剤耐性の獲得', d: '治療法の開発を後退させ、効きを落とす', cost: 22, cd: 18, need: (G) => G.tr.treat > 0 ? null : '治療法の開発がまだ始まっていない',
    run: (G) => { G.tr.treat = Math.max(0, G.tr.treat - 15); G.treatEff = Math.max(0.3, G.treatEff - 0.1); return '薬の効きが落ちた'; } },
  { id: 'fake', n: '偽陰性化', d: '検査をすり抜け、しばらく気づかれにくくなる', cost: 14, cd: 12, need: (G) => G.tr.diag > 0 ? null : '検査・診断がまだ始まっていない',
    run: (G) => { G.tr.diag = Math.max(0, G.tr.diag - 12); G.aware = Math.max(0, G.aware - 0.12); return '検査の網をすり抜けた'; } },
  { id: 'spore', n: '休眠胞子の発芽', d: '消えかけた地域で、再び増え始める', cost: 10, cd: 10, need: (G) => G.regs.some((r) => r.I <= 1e-5 && r.seen && r.S > 0.01) ? null : '立て直す地域がない',
    run: (G) => { let n = 0; for (const r of G.regs) if (r.I <= 1e-5 && r.seen && r.S > 0.01) { H.seed(r, 2e-4 * G.cfg.popFactor); n++; } return n + '地域で再び増え始めた'; } },
  { id: 'zoo', n: '動物宿主から再侵入', d: '感染のない地域へ飛び火する。国境封鎖を無視する', cost: 28, cd: 25, need: (G) => G.regs.some((r) => r.I === 0 && r.S > 0.05) ? null : '飛び火先がない',
    run: (G) => { const r = H.pickRegion(G, (x) => x.I === 0 && x.S > 0.05); if (!r) return ''; H.seed(r, 3e-4 * G.cfg.popFactor); return r.d.n + 'に飛び火した'; } },
  { id: 'burst', n: '爆発的増殖', d: '選んだ地域で感染が急増する。目立つ', cost: 18, cd: 20, need: (G) => G.sel != null && G.regs[G.sel].I > 0 ? null : '感染している地域を地図で選ぶ',
    run: (G) => { const r = G.regs[G.sel]; H.burst(r, 0.05); G.aware = Math.min(1, G.aware + 0.05); return r.d.n + 'で感染が急増した'; } },
];

export function abilityState(G, a) {
  const wait = Math.max(0, (G.cd[a.id] || 0) - G.day);
  if (wait > 0) return { ok: false, why: 'あと' + wait + '日' };
  if (G.dna < a.cost) return { ok: false, why: 'DNAが足りない' };
  const why = a.need(G);
  return why ? { ok: false, why } : { ok: true };
}

export function useAbility(G, id) {
  const a = ABILITIES.find((x) => x.id === id);
  if (!a || G.over || !abilityState(G, a).ok) return;
  G.dna -= a.cost; G.cd[id] = G.day + a.cd; G.abilityUses += 1;
  news(G, a.n + ':' + a.run(G), 'good');
}

/** 泡(DNAポイント)をタップして回収する */
export function popBubble(G, n) {
  const b = G.bubbles[n];
  if (!b) return;
  G.dna += b.v; G.bubbles.splice(n, 1);
}

/* ------------------------------------------------------------ 人類側:研究と施策 */
export const upkeepOf = (G) => {
  let c = 0;
  for (const t of TRACKS) c += G.alloc[t.id] * t.cost;
  for (const r of G.regs) {
    const s = Math.sqrt(r.d.pop0);
    c += r.lock * (0.6 + s / 20) + (r.mask ? 0.4 + s / 60 : 0) + r.test * (0.4 + s / 45) + r.vlvl * (0.3 + s / 40) + (r.closed ? 1.2 : 0);
  }
  return c;
};
export const incomeOf = (G) => 11 + 0.19 * G.econ;
export const compliance = (G) => (G.mode === 'out' ? 1 : 0.4 + 0.6 * G.trust / 100);

export function setAlloc(G, id, lvl) { if (G.cap[id] > 0) G.alloc[id] = clamp(lvl, 0, 3); }
export function setLock(G, i, lvl) { if (!isBanned(G, 'lock')) G.regs[i].lock = clamp(lvl, 0, 3); }
export function toggleMask(G, i) { if (!isBanned(G, 'mask')) G.regs[i].mask = !G.regs[i].mask; }
export function setTest(G, i, lvl) { if (!isBanned(G, 'test')) G.regs[i].test = clamp(lvl, 0, 2); }
export function setVacc(G, i, lvl) { if (!isBanned(G, 'vacc')) G.regs[i].vlvl = clamp(lvl, 0, 3); }

export function quarantine(G, i) {
  const r = G.regs[i];
  if (isBanned(G, 'quar') || r.q >= 0.3 || G.funds < COSTS.quar) return;
  G.funds -= COSTS.quar; r.q = 0.3;
  news(G, r.d.n + ':検疫を強化', 'good');
}
export function buyHosp(G, i) {
  const r = G.regs[i];
  if (isBanned(G, 'hosp') || r.hosp >= 3 || G.funds < COSTS.hosp) return;
  G.funds -= COSTS.hosp; r.hosp++;
  news(G, r.d.n + ':医療体制を強化', 'good');
}
export function toggleBorder(G, i) {
  const r = G.regs[i];
  if (isBanned(G, 'border')) return;
  if (!r.closed) { if (G.funds < COSTS.border) return; G.funds -= COSTS.border; }
  r.closed = !r.closed;
  news(G, r.d.n + ':' + (r.closed ? '国境を封鎖' : '国境を再開'), 'good');
}
export function campaign(G) {
  if (isBanned(G, 'campaign') || G.funds < COSTS.campaign) return;
  G.funds -= COSTS.campaign; G.trust = Math.min(100, G.trust + 10);
  news(G, '広報キャンペーンを実施(信頼 +10)', 'good');
}
export function stimulus(G) {
  if (G.funds < COSTS.stimulus) return;
  G.funds -= COSTS.stimulus; G.econ = Math.min(100, G.econ + 9); G.trust = Math.min(100, G.trust + 2);
  news(G, '経済支援を実施(経済 +9)', 'good');
}
export function updateVaccine(G) {
  if (G.tr.vacc < 55 || G.vaccEff >= 1 || G.funds < COSTS.update) return;
  G.funds -= COSTS.update; G.vaccEff = Math.min(1, G.vaccEff + 0.18);
  news(G, 'ワクチンを変異株に対応させた(効き +18%)', 'good');
}
export function refineTreatment(G) {
  if (G.tr.treat < 30 || G.treatEff >= 1 || G.funds < COSTS.refine) return;
  G.funds -= COSTS.refine; G.treatEff = Math.min(1, G.treatEff + 0.18);
  news(G, '治療法を変異株に合わせて改良した(効き +18%)', 'good');
}
export function cooperate(G) {
  if (G.funds < COSTS.coop || G.boostUntil > G.day) return;
  G.funds -= COSTS.coop; G.boostUntil = G.day + 25;
  news(G, '国際共同研究を開始(25日間、研究が1.5倍)', 'good');
}

export const vaccAvail = (G) => clamp((G.tr.vacc - 55) / 45, 0, 1);
/** 検査が行き届いていない地域の感染者数は、実際より少なく見える */
export const reportAcc = (G, r) => (G.mode === 'out' ? 1 : clamp(0.3 + 0.2 * r.test + 0.45 * G.tr.diag / 100, 0.3, 1));
export const reportedI = (G, r) => r.I * reportAcc(G, r);

const treatMort = (G, r) => 0.65 * (G.tr.treat / 100) * G.treatEff * (0.5 + 0.17 * r.hosp);
const treatRec = (G, r) => 0.035 * (G.tr.treat / 100) * G.treatEff * (0.5 + 0.17 * r.hosp);

/* ------------------------------------------------------------ 進行 */
function trackRate(G, id, lvl, wf) {
  const t = TRACKS.find((x) => x.id === id), tr = G.tr, st = G.st;
  let dep = 1;
  if (id === 'treat') dep = 0.3 + 0.7 * Math.min(1, tr.gen / 30);
  if (id === 'vacc') dep = 0.25 + 0.75 * Math.min(1, tr.gen / 50);
  let r = t.base * lvl * dep * wf * (G.mode === 'out' ? G.cfg.aiPace : G.cfg.resPace);
  if (id !== 'gen') r *= 1 + 0.3 * tr.gen / 100;
  if (id === 'treat') r /= 1 + st.res * 0.8;
  if (id === 'vacc') r /= 1 + 0.12 * G.drift;
  if (G.boostUntil > G.day) r *= 1.5;
  return r;
}

function evolveAI(G) {
  // 人類を壊滅させる気のない菌は、変異しても致死性は上がらない
  const mild = G.o.goal !== 'kill';
  const c = G.o.traits.filter((x) => !G.owned.has(x.id) && (!x.req || G.owned.has(x.req)) && !(mild && (x.fx.sev || 0) > 0.007) && !(G.cfg.noSevDrift && (x.fx.sev || 0) > 0));
  if (!c.length) return;
  const x = pick(c);
  G.owned.add(x.id); G.st = calcStats(G); G.drift++;
  const strong = x.g === 'res';
  G.vaccEff = Math.max(0.35, G.vaccEff - (strong ? 0.08 : 0.04));
  G.treatEff = Math.max(0.35, G.treatEff - (strong ? 0.08 : 0.02));
  news(G, '変異株が現れた:' + x.n + '(ワクチンと薬の効きが落ちた)', 'bad');
}

function finish(G, win, title, body, storyEnd) {
  G.over = true;
  const t = totals(G);
  G.end = { win, title, body, day: G.day, alive: t.alive, dead: t.D, storyEnd: storyEnd || null };
  if (G.story && !storyEnd) {
    const rate = t.D / G.pop0;
    const text = G.story.endText ? G.story.endText(win, rate) : win ? '史実とは違う結末を、あなたは手に入れた。' : '歴史は、大きくは変わらなかった。';
    G.end.storyEnd = { label: G.story.label, title: G.story.title, text };
  }
}

function checkEnd(G, t) {
  const o = G.o, kill = o.goal === 'kill';
  if (G.story?.check) {
    const e = G.story.check(G, t);
    if (e) return finish(G, e.win, e.title, e.body, e.storyEnd);
  }
  if (G.mode === 'out') {
    if (kill && t.D / G.pop0 >= KILL_DEAD) return finish(G, true, '文明が崩壊した', '世界人口の' + Math.round(KILL_DEAD * 100) + '%が失われた。社会は立ち行かなくなり、' + G.name + 'だけが広がり続けた。');
    if (!kill && (t.I + t.R) / Math.max(t.alive, 1e-6) >= o.target) {
      return finish(G, true, o.n === '納豆菌' ? '世界は納豆の国になった' : '世界は' + o.n + 'に覆われた', '人類の' + Math.round(o.target * 100) + '%に' + G.name + 'が根づいた。世界は' + G.name + 'とともに続いていく。');
    }
    if (G.cureDone && t.I < 0.5) return finish(G, false, '人類の勝利', '治療法とワクチンが行き渡り、' + G.name + 'は姿を消した。');
    if (G.day > 8 && t.I < 1e-4 && t.S <= 0.01) return finish(G, false, '自然消滅', '感染者がいなくなり、' + G.name + 'は絶えてしまった。');
  } else {
    // ストーリーでは、史実の被害に並んでしまったら、その時点で歴史は繰り返される
    if (G.story && t.D / G.pop0 >= (G.cfg.lossDead ?? RES_LOSS_DEAD)) return finish(G, false, '歴史は繰り返された', '死者は世界人口の' + pctText(t.D / G.pop0) + 'に達した。今回の死亡率上限に達した。');
    if (t.D / G.pop0 >= 0.6) return finish(G, false, '人類は力尽きた', '犠牲者が世界人口の6割を超えた。' + G.name + 'を止められなかった。');
    if (G.econLow >= 15) return finish(G, false, '経済が崩壊した', '対策を続ける体力を、社会が失った。物資も人も回らなくなった。');
    if (G.trustLow >= 15) return finish(G, false, '人々の信頼を失った', '誰も指示に従わなくなった。対策は機能しなくなった。');
    // 一度は広がった感染がほぼ消えたら収束。被害が大きすぎれば、収束しても勝ちとは言えない
    // 長引いたまま期限(maxDay)を迎えたら、被害の大きさで判定する
    const lossDead = G.cfg.lossDead ?? RES_LOSS_DEAD;
    if (G.day >= G.cfg.maxDay) {
      const rate = t.D / G.pop0, tail = '死者は世界人口の' + pctText(rate) + '。評価 ' + rankOf(rate, lossDead) + '。';
      return rate < lossDead && (!G.story?.extraGoal || G.story.extraGoal(G,t))
        ? finish(G, true, '感染症と共存する世界になった', G.name + 'は消えなかったが、社会は被害を抑え込んで日常を取り戻した。' + tail)
        : finish(G, false, '目標未達成', '期限までにすべての目標を達成できなかった。' + tail);
    }
    // 史実の章は、期間の終わりまで成功判定を出さない(自然に燃え尽きただけで勝ちにしない)
    const early = !G.cfg.fixedLength;
    const settled = (G.day > 30 && G.peakI > 0.05 * G.cfg.popFactor && t.I < 0.02 * G.cfg.popFactor) || (G.cureDone && t.I < 0.3 * G.cfg.popFactor);
    const over = early && settled;
    if (over) {
      const rate = t.D / G.pop0, grade = rankOf(rate, lossDead);
      const tail = '死者は世界人口の' + pctText(rate) + '。評価 ' + grade + '。';
      if (rate >= lossDead) return finish(G, false, '収束したが、被害はあまりに大きかった', G.name + 'は収束した。しかし社会が負った傷は深い。' + tail);
      return finish(G, true, G.cureDone ? '世界は救われた' : '封じ込めに成功した', G.name + 'の感染は収束した。' + fmt(t.alive) + '人が生き残った。' + tail);
    }
  }
}

/** 1日ぶんシミュレーションを進める */
export function tick(G) {
  const R = G.regs, out = G.mode === 'out', cfg = G.cfg;
  G.day++;
  if (G.story && G.mode === "res" && G.regs.some(r => r.seen && (r.lock > 0 || r.hosp > 0 || r.q >= 0.3 || r.closed))) G.responseDays++;
  G.mods = G.mods.filter((m) => m.until > G.day);
  G.st = calcStats(G);
  const st = G.st;
  G.season = out || !cfg.season ? 1 : 1 + 0.16 * Math.sin(G.day / 45);
  const comp = compliance(G);

  // --- 人類側の予算(世界を救う側)
  if (!out) {
    const up = upkeepOf(G), pay = Math.min(G.funds, up);
    G.ratio = up > 0 ? pay / up : 1;
    G.funds = Math.min(600, G.funds - pay + incomeOf(G));
    if (G.ratio < 0.999) G.trust = Math.max(0, G.trust - 0.15 * (1 - G.ratio)); // 資金不足:足りない割合だけ信頼が下がる
  }

  // --- 地域ごとの感染
  let newInf = 0, newDead = 0;
  const avail = vaccAvail(G);
  for (const r of R) {
    const N = alive(r);
    if (r.I > 0 && N > 1e-6) {
      const cl = r.d.cl, cf = clamp(st.cl[cl] + st.cb[cl], 0.15, 1.7);
      const qEff = Math.min(0.6, r.q * (1 + G.tr.diag / 200)); // 検疫の効き(検査が進むほど強いが、上限がある)
      const contain = (1 - qEff) * (1 - LOCK_EFF[r.lock] * comp) * (1 - (r.mask ? MASK_EFF * comp : 0));
      const nI = Math.min(r.S, st.inf * (G.story?.id === "cholera" && G.waterSafe ? 0.45 : 1) * cf * clamp(contain, 0.02, 1) * G.season * r.I / N * r.S * (G.cureDone ? 0.25 : 1));
      const rv = r.I * Math.min(0.9, st.rec + treatRec(G, r) + (G.cureDone ? 0.2 : 0));
      const dt = Math.min(r.I - rv, r.I * st.sev * (1 - r.hosp * 0.2) * (1 - treatMort(G, r)));
      r.S -= nI; r.I += nI - rv - dt; r.R += rv; r.D += dt; newInf += nI; newDead += dt;
      if (out) {
        if (r.I < 2e-6) { if (r.S > 0.01 * cfg.popFactor && !G.cureDone) r.I = 2e-6; else { r.R += r.I; r.I = 0; } }
      } else if (r.I < 1e-6 * cfg.popFactor) { r.R += r.I; r.I = 0; }
      if (!r.deadSeen && r.D > 0.0001 * cfg.popFactor) { r.deadSeen = true; news(G, r.d.n + 'で最初の死者が出た', 'bad'); }
      if (alive(r) < 0.0005 * cfg.popFactor && r.D > 0 && !r.gone) { r.gone = true; news(G, r.d.n + 'は無人になった', 'bad'); }
    }
    // ワクチン接種
    if (avail > 0 && r.S > 1e-6) {
      const lvl = out ? Math.round(r.d.w * 3) : r.vlvl;
      if (lvl > 0) { const m = r.S * avail * G.vaccEff * 0.0035 * lvl; r.S -= m; r.V += m; }
    }
  }

  // --- 地域間の感染
  for (const [a, b, w] of LINKS) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const A = R[x], B = R[y];
      if (A.I <= 0 || B.I > 0) continue;
      const NA = alive(A), NB = alive(B);
      if (NA < 1e-4 * cfg.popFactor || NB < 1e-4 * cfg.popFactor) continue;
      let k = w * st.route;
      if (A.closed || B.closed) k *= st.sneak * 0.5;
      if (rnd() < Math.min(0.4, k * Math.min(1, A.I / NA * 30) * 0.1)) {
        const m = Math.min(B.S, 0.0001 * cfg.popFactor);
        B.S -= m; B.I += m; B.seen = true;
        news(G, B.d.n + 'に感染が到達した', 'warn');
      }
    }
  }

  const t = totals(G), infF = t.I / Math.max(t.alive, 1e-6), deadF = t.D / G.pop0;
  let wf = 0, w0 = 0;
  for (const r of R) { wf += r.d.w * alive(r); w0 += r.d.w * r.d.pop; }
  wf /= w0;

  if (out) {
    // --- 菌側:DNA・泡・人類の反応
    if (rnd() < 0.2) {
      const c = R.map((r, i) => [r, i]).filter(([r]) => r.I > 0);
      if (c.length && G.bubbles.length < 5) { const [, i] = pick(c); G.bubbles.push({ i, a: rnd() * 6.28, v: Math.max(1, Math.round((2 + Math.floor(rnd() * 3)) * cfg.dnaRate)), ttl: 12 }); }
    }
    G.bubbles.forEach((b) => b.ttl--);
    G.bubbles = G.bubbles.filter((b) => b.ttl > 0);
    G.dna += newInf / cfg.popFactor * 0.014 * cfg.dnaRate;
    G.aware += (clamp(st.aware * infF * 3 + deadF * 25, 0, 1) - G.aware) * 0.2;
    if (!G.detected && (G.aware > 0.04 || deadF > 0.00005)) {
      G.detected = true;
      news(G, '世界保健機関が未知の病原体を確認。' + G.o.cure + 'の研究が始まった', 'warn');
    }
    if (G.detected) {
      const lvl = clamp(G.aware * 3.5, 0, 3);
      for (const tk of TRACKS) {
        if (G.tr[tk.id] >= G.cap[tk.id]) continue;
        G.tr[tk.id] = Math.min(G.cap[tk.id], G.tr[tk.id] + trackRate(G, tk.id, lvl, wf));
      }
      for (const r of R) {
        r.q = Math.max(r.q, Math.min(0.5, G.aware * r.d.w * 0.6));
        if (!r.closed && r.I / Math.max(alive(r), 1e-6) > 0.02 && rnd() < 0.04 * G.aware * (0.4 + r.d.w)) {
          r.closed = true; news(G, r.d.n + 'が国境を封鎖した', 'warn');
        }
      }
    }
    if (G.draft && G.draft.until <= G.day) { G.draft = null; news(G, '変異の機会は過ぎ去った'); }
    if (G.day % 14 === 0 && !G.draft && G.mutOwned.length < MUT_SLOTS) makeDraft(G);
  } else {
    // --- 世界を救う側:研究・経済・信頼・変異株
    for (const tk of TRACKS) {
      const lvl = G.alloc[tk.id];
      if (!lvl || G.tr[tk.id] >= G.cap[tk.id]) continue;
      G.tr[tk.id] = Math.min(G.cap[tk.id], G.tr[tk.id] + trackRate(G, tk.id, lvl, 1) * G.ratio);
    }
    // 変異は、感染が広がっているほど起きやすい(封じ込めれば起きにくい)
    if (rnd() < clamp(0.004 + 0.5 * infF, 0, 0.06) * cfg.evolveRate) evolveAI(G);
    let pen = 0, ws = 0, lockPop = 0, popSum = 0;
    for (const r of R) {
      const w = r.d.pop0 * r.d.w; ws += w;
      pen += w * (r.lock * 11 + (r.closed ? 7 : 0) + r.test * 0.8 + 70 * (r.I / r.d.pop) + 90 * (r.D / r.d.pop));
      lockPop += r.d.pop * r.lock; popSum += r.d.pop;
    }
    G.econ = clamp(G.econ + (100 - pen / ws - G.econ) * 0.06, 0, 100);
    G.trust = clamp(G.trust + 0.08 - 0.07 * (lockPop / popSum) - newDead / G.pop0 * 150, 0, 100);
    G.econLow = G.econ < 12 ? G.econLow + 1 : 0;
    G.trustLow = G.trust < 5 ? G.trustLow + 1 : 0;
  }

  if (!G.cureDone && G.cap.treat >= 100 && G.cap.vacc >= 100 && G.tr.treat >= 100 && G.tr.vacc >= 100) {
    G.cureDone = true; news(G, '治療法とワクチンが完成。世界中で配布が始まった', 'good');
  }

  const pct = (t.I + t.R) / Math.max(t.alive, 1e-6);
  while (G.mile < 3 && [0.1, 0.5, 0.9][G.mile] <= pct) {
    news(G, '世界の' + [10, 50, 90][G.mile] + '%が感染した', 'bad');
    G.mile++;
  }
  if (rnd() < 0.07) news(G, pick(out ? (G.o.flavor || FLAVOR[G.o.id] || FLAVOR.bac) : FLAVOR_RES));

  // --- イベント(ストーリーの史実イベント + ランダム)
  if (G.story?.timeline) {
    G.story.timeline.forEach((e, i) => {
      if (G.day >= e.day && !G.firedEvents.has(i)) { G.firedEvents.add(i); openEvent(G, { kind: 'warn', ...e.event }); }
    });
  }
  maybeRandomEvent(G);

  G.peakI = Math.max(G.peakI, t.I);
  checkEnd(G, totals(G));
}

/* ------------------------------------------------------------ 表示用 */
/** HUD用の目標達成率(0〜1) */
export function goalProgress(G) {
  const t = totals(G), o = G.o;
  if (G.story?.progress) return clamp(G.story.progress(G, t), 0, 1);
  let g;
  if (G.mode === 'out') g = o.goal === 'kill' ? (t.D / G.pop0) / KILL_DEAD : ((t.I + t.R) / Math.max(t.alive, 1e-6)) / o.target;
  else g = t.alive / G.pop0;
  return clamp(g, 0, 1);
}

/** 人類側の研究の総合進み具合(0〜100) */
export const humanProgress = (G) => (G.tr.treat + G.tr.vacc) / 2;

/** ストーリーHUD用の進行度(0〜100) */
export function storyBalance(G) {
  if(G.end) return G.end.win ? 100 : -100;
  if(!G.day) return 0;
  const t=totals(G), limit=G.cfg.lossDead ?? RES_LOSS_DEAD;
  const time=clamp(G.day/G.cfg.maxDay,0,1);
  const death=clamp(t.D/G.pop0/limit,0,1);
  let score;
  if(G.mode==='out') score=100*(0.8*(t.I+t.R)/Math.max(t.alive,1e-6)/G.o.target-0.45*humanProgress(G)/100-0.5*death-0.35*time);
  else {
    const extra=G.story?.extraStatus?.(G,t) || [];
    const missing=extra.length ? 1-extra.reduce((a,x)=>a+clamp(x.value,0,1),0)/extra.length : 0;
    score=100*(time*(1-death)-death*.8-Math.min(.35,t.I/G.pop0*3)-.35*Math.max(G.econLow,G.trustLow)/15-.2*(1-Math.min(G.econ,G.trust)/100)-.4*time*missing);
  }
  return Math.round(clamp(score,-99,99));
}
export function storyProgress(G) {
  if (G.story?.progress) return clamp(G.story.progress(G, totals(G)) * 100, 0, 100);
  return goalProgress(G) * 100;
}

export const randomOrgIds = () => Object.keys(ORGS).filter((k) => k !== 'cus' && k !== 'rnd');
