// 開発者コマンド。開発サーバー(npm run dev)でだけ有効。ブラウザのコンソールで `dev.help()`
import { ACHIEVEMENTS, ORG_UNLOCK, emptyProfile, getProfile, resetProfile, setProfile } from './data/progress.js';
import { STORY_CHAPTERS } from './data/story.js';

export function installDev(getGame, refresh) {
  if (!import.meta.env.DEV) return;
  const edit = (fn) => { const p = structuredClone(getProfile()); fn(p); setProfile(p); return 'ok'; };
  const withGame = (fn) => { const G = getGame(); if (!G) return 'ゲーム中ではない'; fn(G); refresh(); return 'ok'; };
  window.dev = {
    help: () => console.table({
      'dev.unlockAll()': '全ての菌を解放し、全実績を獲得',
      'dev.unlock("id")': '菌をひとつ解放(例: "natto")。引数なしで菌のid一覧',
      'dev.achieve()': '全実績を獲得(菌の解放は条件どおり)',
      'dev.give({wins:5,...})': '記録の値を直接書き換える',
      'dev.reset()': '記録をすべて消して、最初の画面からやり直す(練習の質問も、また出る)',
      'dev.tutorial()': '練習の記録だけを消して、最初の画面からやり直す(解放・実績は、そのまま)',
      'dev.profile()': '現在の記録を表示',
      'dev.dna(n) / dev.funds(n)': 'ゲーム中のDNA・研究資金を足す',
      'dev.day(n)': 'ゲーム中の日数をn日進める',
    }),
    profile: () => getProfile(),
    reset: () => { resetProfile(); window.location.href = window.location.pathname; return 'reset'; },
    tutorial: () => { edit((p) => { p.tut = emptyProfile().tut; }); window.location.href = window.location.pathname; return 'tutorial reset'; },
    give: (patch) => edit((p) => Object.assign(p, patch)),
    achieve: () => edit((p) => { for (const a of ACHIEVEMENTS) p.achievements[a.id] ||= Date.now(); }),
    unlockAll: () => edit((p) => {
      for (const a of ACHIEVEMENTS) p.achievements[a.id] ||= Date.now();
      Object.assign(p, { plays: 99, wins: 99, winsOut: 50, winsRes: 49, winsDom: 20, winsKill: 20, labMade: 5, labBest: 100, figMaster: true });
      for (const c of STORY_CHAPTERS) p.chapters[c.id] = true;
      for (const id of Object.keys(ORG_UNLOCK)) p.byOrg[id] = Math.max(p.byOrg[id] || 0, 9);
    }),
    unlock: (id) => {
      if (!id) return Object.keys(ORG_UNLOCK);
      return edit((p) => { p.byOrg[id] = 9; p.wins = Math.max(p.wins, 3); });
    },
    dna: (n = 50) => withGame((G) => { G.dna += n; }),
    funds: (n = 50) => withGame((G) => { G.funds += n; }),
    day: (n = 10) => withGame((G) => { G.day += n; }),
    _empty: emptyProfile,
  };
}
