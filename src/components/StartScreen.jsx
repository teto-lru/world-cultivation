import Colonies from './Colonies.jsx';
import { useProfile } from '../game/useProfile.js';
import { ACHIEVEMENTS, TOTAL_ORGS, markTutorial, setTutorial, tutOf, unlockedOrgIds } from '../data/progress.js';
import { Tour } from './Coach.jsx';
import { START_STEPS } from '../game/tutorial.js';

/** スタート画面 */
export default function StartScreen({ onStart, onAchievements }) {
  const p = useProfile();
  const got = Object.keys(p.achievements).length;
  const tut = tutOf(p);
  const tour = tut.asked && tut.on && !tut.done.start; // 「はじめて」と答えた人への案内
  return (
    <section id="title" className="start-screen">
      <Colonies />
      <div>
        <p className="eyebrow">B班 / ゲーム開発プロジェクト</p>
        <h1>世界培養計画</h1>
        <p className="lead">小さな一滴から、世界をひとつの培養皿に変える。菌を育てて人類に挑むか、広がる脅威を食い止めるか。</p>
      </div>
      <nav className="start-menu" aria-label="メニュー">
        <button type="button" className="go big" onClick={() => { if (tour) markTutorial('start'); onStart(); }}>スタート</button>
        <button type="button" className="menu-btn" onClick={onAchievements}>
          <b>実績・図鑑</b>
          <span className="num">実績 {got} / {ACHIEVEMENTS.length}　解放した菌 {unlockedOrgIds(p).length} / {TOTAL_ORGS}</span>
        </button>
      </nav>
      <p className="note">{p.plays ? `これまでに ${p.plays} 回遊んで、${p.wins} 回勝っている。` : '菌は、遊ぶほど少しずつ使えるようになる。まずは3種類の菌から。'}</p>
      {tour && <Tour steps={START_STEPS} kind="start" onDone={() => markTutorial('start')} onSkip={() => setTutorial({ on: false })} />}
    </section>
  );
}
