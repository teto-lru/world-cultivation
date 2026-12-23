import { chapterUnlocked, STORY_CHAPTERS } from './data/story.js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ORGS, buildFromMutant } from './data/organisms.js';
import { RES_LOSS_DEAD, createGame, launch, pick, randomOrgIds, rankOf, rnd } from './game/engine.js';
import { RG } from './data/world.js';
import { getProfile, markTutorial, needsTutorial, orgUnlocked, recordGame, setProfile, setTutorial } from './data/progress.js';
import { useProfile } from './game/useProfile.js';
import StartScreen from './components/StartScreen.jsx';
import ModeSelect from './components/ModeSelect.jsx';
import BacteriaSelect from './components/BacteriaSelect.jsx';
import Achievements from './components/Achievements.jsx';
import Game from './components/Game.jsx';
import EndModal from './components/EndModal.jsx';
import { StorySelect } from './components/StoryModals.jsx';
import TutorialAsk from './components/TutorialAsk.jsx';
import GeneLab from './lab/GeneLab.jsx';
import { installDev } from './dev.js';

// 終章の舞台(中国)から始める
const FINALE_REGION = 8;

// オリジナル菌の作成は別ページ(#/lab)。URL で行き来できる
const LAB_HASH = '#/lab';
const routeOf = () => (window.location.hash === LAB_HASH ? 'lab' : 'title');

export default function App() {
  const [G, setG] = useState(null);
  const [version, bump] = useReducer((v) => v + 1, 0);
  const [screen, setScreen] = useState('start'); // start → mode → select。実績は別画面
  const [mode, setMode] = useState('out');
  const [storyOpen, setStoryOpen] = useState(false);
  const [route, setRoute] = useState(routeOf);
  const [labStory, setLabStory] = useState(null); // 作成ページを開いた理由がストーリー章なら、その章
  const [result, setResult] = useState(null); // 直前のゲームで解放されたもの・取った実績
  const [gid, setGid] = useState(0); // ゲームごとに増やす(画面の状態を作り直すため)
  const [selPractice, setSelPractice] = useState(null); // 菌の選択の練習(out / res)
  const [labPractice, setLabPractice] = useState(false); // 「遊び方を選ぶ」からの練習か
  const [labCoach, setLabCoach] = useState(false); // 作成ページで、練習を出すか
  const profile = useProfile();

  const onChange = useCallback(() => bump(), []);

  const gRef = useRef(null);
  gRef.current = G;
  useEffect(() => { installDev(() => gRef.current, () => bump()); }, []);

  useEffect(() => {
    const on = () => setRoute(routeOf());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // ゲームが終わったら、1度だけ結果を記録し、解放と実績を判定する
  useEffect(() => {
    if (!G || !G.end || G.recorded) return;
    G.recorded = true;
    if (G.tutorial) return; // 練習は、戦績に数えない
    const deadRate = G.end.dead / G.pop0;
    const r = recordGame(getProfile(), {
      mode: G.mode, orgId: G.o.id, goal: G.o.goal, win: G.end.win, day: G.end.day, deadRate,
      rank: G.mode === 'res' ? rankOf(deadRate, G.cfg.lossDead ?? RES_LOSS_DEAD) : null,
      storyId: G.story?.id, abilityUses: G.abilityUses, mutCount: G.mutOwned.length,
    });
    setProfile(r.profile);
    setResult({ newOrgs: r.newOrgs, newAchievements: r.newAchievements });
  }, [G, version]);

  const openLab = (chapter = null, force = false) => {
    setLabStory(chapter);
    setLabPractice(force);
    setLabCoach(force || (!chapter && needsTutorial(profile, 'lab')));
    setStoryOpen(false);
    window.location.hash = LAB_HASH;
  };
  // 履歴を増やさずに戻る
  const closeLab = () => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setRoute('title');
  };

  const begin = (game) => { closeLab(); setStoryOpen(false); setResult(null); setGid((n) => n + 1); setG(game); bump(); };

  const unlockedIds = () => randomOrgIds().filter((id) => orgUnlocked(profile, id));

  // 菌を選んでスタート
  const start = ({ mode: m, orgId, name }) => {
    const org = orgId === 'rnd' ? ORGS[pick(unlockedIds())] : ORGS[orgId];
    begin(createGame({ mode: m, org, name: orgId === 'rnd' ? '' : name }));
  };

  // ランダムモード:モード・菌・名前・開始地域を自動で決めてすぐ始める(解放した菌から)
  const startRandom = () => {
    const m = rnd() < 0.5 ? 'out' : 'res';
    const org = ORGS[pick(unlockedIds())];
    const game = createGame({ mode: m, org, name: org.n + (rnd() < 0.5 ? '・改' : 'X') });
    if (m === 'out') launch(game, Math.floor(rnd() * RG.length));
    else game.speed = 1;
    begin(game);
  };

  // ストーリーモード:章ごとに決まった菌と導入で始める(終章は作成ページでつくった菌)
  const startChapter = (chapter, org = null, name = null) => {
    const o = org || chapter.organism();
    const game = createGame({ mode: chapter.mode, org: o, name: name || o.n, story: chapter });
    if (chapter.mode === 'out') launch(game, FINALE_REGION);
    else game.speed = 1;
    begin(game);
  };

  const pickChapter = (chapter) => {
    if (!chapterUnlocked(getProfile().chapters, chapter.id)) return;
    if (chapter.lab) {setG(null);openLab(chapter);} // 先に自分の菌をつくる
    else startChapter(chapter);
  };

  // 作成ページで「この菌でスタート」
  const startFromLab = ({ mutant, name, mode: m, goal }) => {
    const org = buildFromMutant(mutant, { goal });
    if (labStory) startChapter(labStory, org, name);
    else begin(createGame({ mode: m, org, name }));
  };

  // 練習:やさしい設定で、短く一度遊ぶ(戦績には数えない)
  const startTutorial = (kind) => {
    if (kind === 'lab') { if (orgUnlocked(profile, 'cus')) openLab(null, true); return; }
    if (kind === 'out' || kind === 'res') { setMode(kind); setSelPractice(kind); setScreen('select'); return; } // まず、菌の選択から練習する
    startPracticeGame(kind);
  };
  const startPracticeGame = (kind) => {
    setSelPractice(null);
    const game = createGame({ mode: kind, org: ORGS.bac, name: '練習' });
    game.tutorial = true; game.coach = kind;
    game.cfg.randomEvents = false; game.cfg.aiPace = 0.12; game.cfg.resPace = 0.12;
    game.dna = 40;
    begin(game);
  };
  const coachDone = (g) => { markTutorial(g.coach); if (g.tutorial) quit(); };

  const pickMode = (id) => {
    if (id === 'rand') startRandom();
    else if (id === 'story') setStoryOpen(true);
    else if (needsTutorial(profile, id)) startTutorial(id);
    else { setMode(id); setScreen('select'); }
  };

  const quit = () => { setSelPractice(null); setG(null); setStoryOpen(false); setResult(null); setScreen('mode'); };

  if (!G && route === 'lab') {
    return <GeneLab story={labStory} onBack={closeLab} onStart={startFromLab} coach={labCoach} onCoachDone={() => { markTutorial('lab'); setLabCoach(false); if (labPractice) { setLabPractice(false); closeLab(); setScreen('mode'); } }} />;
  }

  return (
    <div className="wrap">
      {!G && screen === 'start' && <StartScreen onStart={() => setScreen('mode')} onAchievements={() => setScreen('achievements')} />}
      {!G && screen === 'mode' && <ModeSelect onPick={pickMode} onBack={() => setScreen('start')} onPractice={startTutorial} />}
      {!G && screen === 'select' && <BacteriaSelect mode={mode} practice={selPractice} onPractice={startPracticeGame} onBack={() => { setSelPractice(null); setScreen('mode'); }} onStart={start} onLab={() => openLab()} />}
      {!G && screen === 'achievements' && <Achievements onBack={() => setScreen('start')} />}
      {!G && screen === 'start' && !profile.tut?.asked && <TutorialAsk onAnswer={(isNew) => setTutorial({ asked: true, on: isNew })} />}
      {G && <Game key={gid} G={G} version={version} onChange={onChange} onQuit={quit} onCoachDone={coachDone} />}
      {G && G.end && <EndModal end={G.end} result={result} onAgain={G.story ? () => {quit();setStoryOpen(true);} : quit} onRetry={G.story ? () => pickChapter(G.story) : null} onNext={G.story && G.end.win && result && STORY_CHAPTERS[STORY_CHAPTERS.findIndex(c=>c.id===G.story.id)+1] ? () => {const next=STORY_CHAPTERS[STORY_CHAPTERS.findIndex(c=>c.id===G.story.id)+1];setG(null);pickChapter(next);} : null} />}
      {!G && storyOpen && <StorySelect onPick={pickChapter} onClose={() => setStoryOpen(false)} />}
    </div>
  );
}
