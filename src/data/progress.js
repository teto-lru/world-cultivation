// 進行の記録:菌の解放・実績・戦績。ブラウザ(localStorage)に保存する。
// 解放や実績の判定は、記録(profile)だけから導く純粋な関数にして、画面に依存させない。
import { ORGS } from './organisms.js';

const KEY = 'worldCultivation.profile.v1';

/* ------------------------------------------------------------ 記録の形 */
export const emptyProfile = () => ({
  v: 1,
  plays: 0, wins: 0, winsOut: 0, winsRes: 0, winsDom: 0, winsKill: 0,
  byOrg: {}, // 菌ごとの勝利数(菌を広める側のみ)
  chapters: {}, // クリアしたストーリーの章
  fastestOutWin: null, // 菌を広める側で、最も早く勝った日数
  pacifistWin: false, resRankS: false, mutWin3: false,
  abilityUses: 0,
  labMade: 0, labBest: 0, figMaster: false,
  achievements: {}, // 実績の id → 取得した日時
  tut: { asked: false, on: false, done: {} }, // チュートリアル:聞いたか・自動で始めるか・終えたもの(out/res/lab/story)
});

/* ------------------------------------------------------------ 菌の解放条件 */
// type: starter=最初から / win=目標ごとの勝利数 / winMode=遊び方ごとの勝利数 / winWith=その菌で勝利 / story=章のクリア / wins=通算勝利 / ach=実績
export const ORG_UNLOCK = {
  bac: { type: 'starter' }, lac: { type: 'starter' }, mus: { type: 'starter' },
  nat: { type: 'winWith', org: 'lac' },
  yea: { type: 'win', goal: 'dom', n: 1 },
  ace: { type: 'winWith', org: 'yea' },
  koji: { type: 'winWith', org: 'nat' },
  pen: { type: 'win', goal: 'dom', n: 3 },
  shi: { type: 'winWith', org: 'mus' },
  mat: { type: 'winWith', org: 'shi' },
  slm: { type: 'ach', id: 'speed' },
  glow: { type: 'ach', id: 'pacifist' },
  vib: { type: 'win', goal: 'kill', n: 1 },
  ant: { type: 'winWith', org: 'vib' },
  psn: { type: 'win', goal: 'kill', n: 2 },
  bot: { type: 'winMode', mode: 'res', n: 1 },
  can: { type: 'story', id: 'chapter3' },
  cor: { type: 'win', goal: 'kill', n: 3 },
  cus: { type: 'wins', n: 1 }, // オリジナル菌
};

export const orgName = (id) => (id === 'cus' ? 'オリジナル菌' : ORGS[id]?.n || id);

/** 解放条件を、人が読める文にする */
export function unlockText(rule) {
  switch (rule.type) {
    case 'starter': return '最初から使える';
    case 'win': return (rule.goal === 'dom' ? '「世界を覆う」' : '「人類壊滅」') + 'を目標にして、菌を広める側で' + rule.n + '回勝つ';
    case 'winMode': return '世界を救う側で' + rule.n + '回勝つ';
    case 'winWith': return '「' + orgName(rule.org) + '」で、菌を広める側で勝つ';
    case 'story': return 'ストーリー「' + (rule.id === 'chapter3' ? '新型コロナウイルス' : rule.id) + '」をクリアする';
    case 'wins': return 'どこかで' + rule.n + '回勝つ';
    case 'ach': return '実績「' + (ACHIEVEMENTS.find((a) => a.id === rule.id)?.name || rule.id) + '」を取る';
    default: return '';
  }
}

function ruleMet(p, rule) {
  switch (rule.type) {
    case 'starter': return true;
    case 'win': return (rule.goal === 'dom' ? p.winsDom : p.winsKill) >= rule.n;
    case 'winMode': return (rule.mode === 'res' ? p.winsRes : p.winsOut) >= rule.n;
    case 'winWith': return (p.byOrg[rule.org] || 0) >= 1;
    case 'story': return !!p.chapters[rule.id];
    case 'wins': return p.wins >= rule.n;
    case 'ach': return !!p.achievements[rule.id];
    default: return false;
  }
}

export const orgUnlocked = (p, id) => !ORG_UNLOCK[id] || ruleMet(p, ORG_UNLOCK[id]);
/** 図鑑にのっている菌のうち、解放済みの id(オリジナル菌は含まない) */
export const unlockedOrgIds = (p) => Object.keys(ORGS).filter((id) => orgUnlocked(p, id));
export const TOTAL_ORGS = Object.keys(ORGS).length;

/* ------------------------------------------------------------ 実績 */
export const ACHIEVEMENTS = [
  { id: 'first_play', name: 'はじめの一滴', desc: '初めてゲームを最後まで遊ぶ', test: (p) => p.plays >= 1 },
  { id: 'first_win', name: '培養成功', desc: '初めて勝つ', test: (p) => p.wins >= 1 },
  { id: 'dom_win', name: '共存の道', desc: '「世界を覆う」を目標にして勝つ', test: (p) => p.winsDom >= 1 },
  { id: 'kill_win', name: '文明崩壊', desc: '「人類壊滅」を目標にして勝つ', test: (p) => p.winsKill >= 1 },
  { id: 'res_win', name: '防疫の担い手', desc: '世界を救う側で勝つ', test: (p) => p.winsRes >= 1 },
  { id: 'speed', name: '電撃戦', desc: '菌を広める側で、230日以内に勝つ', test: (p) => p.fastestOutWin != null && p.fastestOutWin <= 230 },
  { id: 'pacifist', name: '無血の勝利', desc: '「世界を覆う」で、死者を人口の1%未満に抑えて勝つ', test: (p) => p.pacifistWin },
  { id: 'res_rank_s', name: '完璧な収束', desc: '世界を救う側で、評価Sで勝つ', test: (p) => p.resRankS },
  { id: 'mutant_trio', name: '変異の達人', desc: '特殊変異を3つ持ったまま勝つ', test: (p) => p.mutWin3 },
  { id: 'sabotage', name: '妨害工作', desc: '能力を、合計20回使う', test: (p) => p.abilityUses >= 20 },
  { id: 'story1', name: '港を閉ざした者', desc: 'ストーリー「黒死病」をクリアする', test: (p) => !!p.chapters.chapter1 },
  { id: 'story2', name: '集会を止めた者', desc: 'ストーリー「スペイン風邪」をクリアする', test: (p) => !!p.chapters.chapter2 },
  { id: 'story3', name: '変異株に備えた者', desc: 'ストーリー「新型コロナウイルス」をクリアする', test: (p) => !!p.chapters.chapter3 },
  { id: 'story_all', name: '歴史の書き換え', desc: '黒死病・スペイン風邪・新型コロナの3章をクリアする', test: (p) => !!(p.chapters.chapter1 && p.chapters.chapter2 && p.chapters.chapter3) },
  { id: 'finale', name: '培養皿の向こう側', desc: '終章をクリアする', test: (p) => !!p.chapters.chapter4 },
  { id: 'lab_first', name: '研究員', desc: 'GENE LINKで、突然変異個体を初めてつくる', test: (p) => p.labMade >= 1 },
  { id: 'lab_s', name: '設計の達人', desc: 'GENE LINKで、総合評価90以上(ランクS)の菌をつくる', test: (p) => p.labBest >= 90 },
  { id: 'fig_master', name: '図形の達人', desc: '三角形・四角形・五角形以上の輪を、1つの設計にすべて入れる', test: (p) => p.figMaster },
  { id: 'collector', name: 'コレクター', desc: '菌を10種類、解放する', test: (p) => unlockedOrgIds(p).length >= 10 },
  { id: 'complete', name: '図鑑コンプリート', desc: '図鑑のすべての菌を、解放する', test: (p) => unlockedOrgIds(p).length >= TOTAL_ORGS },
  { id: 'wins_10', name: '常勝', desc: '通算10回勝つ', test: (p) => p.wins >= 10 },
];

/** 取っていない実績のうち、条件を満たしたものを p に記録して返す */
function award(p) {
  const got = [];
  // 実績で解放される菌(連鎖)が、さらに実績を満たすことがあるので、増えなくなるまで繰り返す
  let again = true;
  while (again) {
    again = false;
    for (const a of ACHIEVEMENTS) {
      if (!p.achievements[a.id] && a.test(p)) { p.achievements[a.id] = Date.now(); got.push(a.id); again = true; }
    }
  }
  return got;
}

/* ------------------------------------------------------------ 記録の更新(純粋) */
const clone = (p) => JSON.parse(JSON.stringify(p));

/**
 * 1回のゲームの結果を記録する。
 * info: { mode, orgId, goal, win, day, deadRate, rank, storyId, abilityUses, mutCount }
 * 戻り値: { profile, newOrgs, newAchievements }
 */
export function recordGame(prev, info) {
  const p = clone(prev);
  const beforeOrgs = new Set(Object.keys(ORG_UNLOCK).filter((id) => orgUnlocked(prev, id)));
  p.plays += 1;
  p.abilityUses += info.abilityUses || 0;
  if (info.win) {
    p.wins += 1;
    if (info.mode === 'res') {
      p.winsRes += 1;
      if (info.rank === 'S') p.resRankS = true;
    } else {
      p.winsOut += 1;
      if (info.goal === 'dom') p.winsDom += 1; else p.winsKill += 1;
      p.byOrg[info.orgId] = (p.byOrg[info.orgId] || 0) + 1;
      if (p.fastestOutWin == null || info.day < p.fastestOutWin) p.fastestOutWin = info.day;
      if (info.goal === 'dom' && info.deadRate < 0.01) p.pacifistWin = true;
      if ((info.mutCount || 0) >= 3) p.mutWin3 = true;
    }
    if (info.storyId) p.chapters[info.storyId] = true;
  }
  const newAchievements = award(p);
  const newOrgs = Object.keys(ORG_UNLOCK).filter((id) => orgUnlocked(p, id) && !beforeOrgs.has(id));
  return { profile: p, newOrgs, newAchievements };
}

/** GENE LINK で菌をつくったときの記録 */
export function recordLab(prev, { score, figMaster }) {
  const p = clone(prev);
  const beforeOrgs = new Set(Object.keys(ORG_UNLOCK).filter((id) => orgUnlocked(prev, id)));
  p.labMade += 1;
  p.labBest = Math.max(p.labBest, score || 0);
  if (figMaster) p.figMaster = true;
  const newAchievements = award(p);
  const newOrgs = Object.keys(ORG_UNLOCK).filter((id) => orgUnlocked(p, id) && !beforeOrgs.has(id));
  return { profile: p, newOrgs, newAchievements };
}

/* ------------------------------------------------------------ 保存と購読 */
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProfile();
    return { ...emptyProfile(), ...JSON.parse(raw) };
  } catch { return emptyProfile(); }
}
let current = load();
const listeners = new Set();

export const getProfile = () => current;
export function setProfile(p) {
  current = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 保存できなくても遊べる */ }
  listeners.forEach((f) => f());
}
export function resetProfile() { setProfile(emptyProfile()); }
export function subscribe(f) { listeners.add(f); return () => listeners.delete(f); }

/* ------------------------------------------------------------ チュートリアル */
export const tutOf = (p) => ({ asked: false, on: false, done: {}, ...(p.tut || {}) });
export function setTutorial(patch) {
  const p = getProfile(), t = tutOf(p);
  setProfile({ ...p, tut: { ...t, ...patch, done: { ...t.done, ...(patch.done || {}) } } });
}
export const markTutorial = (kind) => setTutorial({ done: { [kind]: true } });
/** そのモードで、練習を自動で始めるか(最初に「はじめて」と答え、まだ終えていない時) */
export const needsTutorial = (p, kind) => { const t = tutOf(p); return t.on && !t.done[kind]; };
