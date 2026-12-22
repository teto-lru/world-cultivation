import { useState } from 'react';
import { useProfile } from '../game/useProfile.js';
import { CoachCard } from './Coach.jsx';
import { markTutorial, orgUnlocked, setTutorial, tutOf, unlockedOrgIds } from '../data/progress.js';
import { STORY_CHAPTERS } from '../data/story.js';

/* ---------------------------------------------------------------- カードのイラスト(絵文字は使わず、図形で描く) */
const Dish = ({ children }) => (
  <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className="mode-art" role="img" aria-hidden="true">
    <rect width="240" height="120" fill="#17140c" />
    <g fill="rgba(214,200,160,.25)">
      {Array.from({ length: 11 }, (_, r) => Array.from({ length: 24 }, (_, c) => (
        (r * 24 + c) % 3 !== 0 ? <circle key={r + '-' + c} cx={8 + c * 10} cy={8 + r * 10} r="1.4" /> : null
      )))}
    </g>
    {children}
  </svg>
);

/** 菌を広める側:点から広がる、コロニーと菌糸 */
const ArtOut = () => (
  <Dish>
    <g stroke="#9db04a" strokeWidth="1.4" fill="none" opacity=".75">
      <path d="M96 62 Q130 40 168 38" /><path d="M96 62 Q140 70 186 88" /><path d="M96 62 Q70 90 56 100" /><path d="M96 62 Q74 34 60 24" />
    </g>
    <path d="M62 62 C60 44 82 36 98 44 C116 50 122 68 110 82 C98 96 72 92 64 80 C60 74 62 68 62 62 Z" fill="#9db04a" />
    <path d="M78 62 C78 54 90 52 96 58 C102 64 98 74 88 76 C80 76 78 70 78 62 Z" fill="#5d6e22" />
    <circle cx="168" cy="38" r="11" fill="#9db04a" opacity=".85" /><circle cx="188" cy="88" r="8" fill="#9db04a" opacity=".8" />
    <circle cx="56" cy="100" r="6" fill="#9db04a" opacity=".7" /><circle cx="60" cy="24" r="5" fill="#9db04a" opacity=".7" />
    <g fill="#9db04a" opacity=".6"><circle cx="138" cy="52" r="2" /><circle cx="150" cy="74" r="2" /><circle cx="120" cy="34" r="1.6" /><circle cx="206" cy="60" r="1.8" /></g>
  </Dish>
);

/** 世界を救う側:感染をはばむ盾 */
const ArtRes = () => (
  <Dish>
    <path d="M30 90 C26 76 40 66 52 72 C64 76 66 92 54 98 C44 102 32 98 30 90 Z" fill="#c4533f" />
    <g stroke="#c4533f" strokeWidth="1.2" opacity=".7"><path d="M52 80 L84 70" /><path d="M54 94 L84 98" /></g>
    <path d="M120 22 L160 32 L160 62 C160 84 142 96 120 104 C98 96 80 84 80 62 L80 32 Z" fill="#1e3a4a" stroke="#7aa6bb" strokeWidth="3" />
    <rect x="114" y="42" width="12" height="38" fill="#7aa6bb" /><rect x="101" y="55" width="38" height="12" fill="#7aa6bb" />
    <g fill="#dcac45"><rect x="186" y="30" width="30" height="6" /><rect x="186" y="44" width="22" height="6" /><rect x="186" y="58" width="26" height="6" /></g>
    <g fill="#8fae55"><rect x="186" y="78" width="30" height="8" /><rect x="186" y="92" width="14" height="8" /></g>
  </Dish>
);

/** ランダム:何が出るかわからない */
const ArtRand = () => (
  <Dish>
    <g strokeDasharray="4 4" stroke="#a69c86" strokeWidth="1.2" fill="none"><path d="M60 40 L120 66 L180 38" /><path d="M120 66 L120 100" /></g>
    <circle cx="60" cy="40" r="15" fill="#9db04a" /><circle cx="180" cy="38" r="12" fill="#c4533f" /><circle cx="120" cy="100" r="11" fill="#d4a23a" />
    <circle cx="120" cy="66" r="21" fill="#e9dfc6" />
    <text x="120" y="76" textAnchor="middle" fontSize="28" fontWeight="800" fill="#241e14" fontFamily="serif">?</text>
  </Dish>
);

/** ストーリー:史実の年表と、そこから分かれる別の道 */
const ArtStory = () => (
  <Dish>
    <path d="M16 66 L224 66" stroke="#a69c86" strokeWidth="2" />
    <g fill="#e9dfc6"><circle cx="42" cy="66" r="5" /><circle cx="116" cy="66" r="5" /><circle cx="196" cy="66" r="5" /></g>
    <g fill="#a69c86" fontSize="11" fontFamily="monospace" textAnchor="middle"><text x="42" y="86">1347</text><text x="116" y="86">1918</text><text x="196" y="86">2019</text></g>
    <path d="M116 66 C130 50 120 40 120 30" stroke="#dcac45" strokeWidth="2.4" strokeDasharray="5 4" fill="none" />
    <circle cx="120" cy="30" r="6" fill="#dcac45" />
    <path d="M42 66 C56 82 76 96 100 98" stroke="#dcac45" strokeWidth="2" strokeDasharray="5 4" fill="none" opacity=".7" />
    <text x="120" y="22" fontSize="11" fill="#dcac45" fontFamily="serif" textAnchor="middle">もうひとつの歴史</text>
  </Dish>
);

const Pips = ({ n }) => (
  <span className="pips" aria-label={'難しさ ' + n + ' / 3'}>
    {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
  </span>
);

/** 遊び方を選ぶ(モード選択) */
export default function ModeSelect({ onPick, onBack, onPractice }) {
  const p = useProfile();
  const tut = tutOf(p);
  const [storyShow, setStoryShow] = useState(false); // 「ストーリー」の練習ボタンから来た
  // 案内する順番: 菌を広める側 → 世界を救う側 → ストーリー
  const guide = storyShow ? 'story' : tut.on && tut.asked ? ['out', 'res', 'story'].find((k) => !tut.done[k]) : null;
  const labOpen = orgUnlocked(p, 'cus');
  const practice = (k) => { if (k === 'story') setStoryShow(true); else onPractice(k); };
  const closeStory = () => { markTutorial('story'); setStoryShow(false); };
  const GUIDE = {
    out: ['菌を広める側を、体験しよう', '菌になって、世界に広がっていく側。光っているカードを押すと、短い練習が始まる(最後まで遊ばなくていい)。', '.mode-card.out'],
    res: ['次は、世界を救う側', '人類になって、広がる脅威を食い止める側。カードを押すと、短い練習が始まる。', '.mode-card.res'],
    story: ['ストーリーモード', 'こういう遊び方もある。黒死病・スペイン風邪・新型コロナなど、史実の分岐点で選択して、歴史を書き換える。このカードから選べる。', '.mode-card.story-card'],
  };
  const open = unlockedOrgIds(p).length;
  const cleared = STORY_CHAPTERS.filter((c) => p.chapters[c.id]).length;

  return (
    <section id="title" className="select-screen mode-screen">
      <header className="screen-head">
        <button type="button" className="back" onClick={onBack}>← スタート画面へ</button>
        <p className="eyebrow">STEP 1 / 2</p>
        <h2>遊び方を選ぶ</h2>
        <p className="lead-sm">同じ世界を、菌と人類の、どちらの立場からも遊べる。気分に合わせて選ぼう。</p>
      </header>

      <div className="practice-row">
        <span className="practice-label">練習(実際に遊んで覚える)</span>
        {[['out', '菌を広める側'], ['res', '世界を救う側'], ['story', 'ストーリー(紹介)'], ['lab', 'GENE LINK']].map(([k, n]) => {
          const locked = k === 'lab' && !labOpen;
          return (
            <button key={k} type="button" className="mini practice-btn" disabled={locked} title={locked ? 'オリジナル菌を解放すると、練習できる' : undefined} onClick={() => practice(k)}>
              {n}{locked ? '(解放後)' : tut.done[k] ? ' ✓' : ''}
            </button>
          );
        })}
        <label className="practice-auto"><input type="checkbox" checked={tut.on} onChange={(e) => setTutorial({ asked: true, on: e.target.checked })} />はじめてのモードで、自動で始める</label>
      </div>

      <div className="mode-grid">
      <div className="mode-main">
        <button type="button" className="mode-card big out" onClick={() => onPick('out')}>
          <ArtOut />
          <div className="mode-body">
            <span className="mode-kicker">攻める側</span>
            <b>菌を広めて世界を変える</b>
            <div className="mode-more">
              <p className="mode-tag">菌になって、人類の対抗と競う。</p>
              <ul>
                <li>特性スロットと突然変異で、菌を進化させる</li>
                <li>能力を使って、人類の研究を妨害する</li>
                <li>目標は「世界を覆う」か「人類壊滅(死者6割)」</li>
              </ul>
              <div className="mode-meta"><span>難しさ <Pips n={2} /></span><span className="num">これまでの勝利 {p.winsOut}回</span></div>
            </div>
          </div>
        </button>

        <button type="button" className="mode-card big res" onClick={() => onPick('res')}>
          <ArtRes />
          <div className="mode-body">
            <span className="mode-kicker">守る側</span>
            <b>世界を救う</b>
            <div className="mode-more">
              <p className="mode-tag">人類の側から、広がる脅威を食い止める。</p>
              <ul>
                <li>研究の4ラインへ、限られた資金を配分する</li>
                <li>地域ごとに、外出制限・検査・接種などを選ぶ</li>
                <li>強い規制は、経済と信頼を削る。バランスが勝負</li>
              </ul>
              <div className="mode-meta"><span>難しさ <Pips n={3} /></span><span className="num">これまでの勝利 {p.winsRes}回</span></div>
            </div>
          </div>
        </button>
      </div>

      <div className="mode-sub">
        <button type="button" className="mode-card small story-card" onClick={() => (guide === 'story' ? closeStory() : onPick('story'))}>
          <ArtStory />
          <div className="mode-body">
            <span className="mode-kicker">歴史を書き換える</span>
            <b>ストーリーモード</b>
            <div className="mode-more">
              <p className="mode-tag">黒死病・スペイン風邪・新型コロナ、そして終章。</p>
              <p className="mode-note">史実の分岐点で、別の決断を選ぶ。</p>
              <div className="mode-meta"><span>難しさ <Pips n={3} /></span><span className="num">クリア {cleared} / {STORY_CHAPTERS.length}</span></div>
            </div>
          </div>
        </button>

        <button type="button" className="mode-card small" onClick={() => onPick('rand')}>
          <ArtRand />
          <div className="mode-body">
            <span className="mode-kicker">ワンクリック</span>
            <b>ランダムモード</b>
            <div className="mode-more">
              <p className="mode-tag">モード・菌・開始地域を、自動で決めて始める。</p>
              <p className="mode-note">解放した菌 {open}種の中から選ばれる。</p>
              <div className="mode-meta"><span>難しさ <Pips n={2} /></span><span className="num">どれが出るかは運しだい</span></div>
            </div>
          </div>
        </button>
      </div>
      </div>

      {guide && (
        <CoachCard label="案内 / 遊び方" title={GUIDE[guide][0]} text={GUIDE[guide][1]} target={GUIDE[guide][2]}
          ack={guide === 'story' ? 'わかった' : undefined} onAck={closeStory}
          skipLabel="案内をやめる" onSkip={() => (storyShow ? setStoryShow(false) : setTutorial({ on: false }))} />
      )}
    </section>
  );
}
