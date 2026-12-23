import { useEffect, useState } from 'react';
import {
  TICK_MS, chooseEvent, dateOf, fmt, goalProgress, humanProgress, incomeOf, reportedI, storyBalance, tick, totals, upkeepOf,
} from '../game/engine.js';
import MapCanvas from './MapCanvas.jsx';
import SidePanel from './SidePanel.jsx';
import Coach, { useCoach } from './Coach.jsx';
import { STEPS } from '../game/tutorial.js';

function HelpModal({ G, onClose }) {
  const out = G.mode === 'out';

  return (
    <div
      className="help-overlay"
      onClick={onClose}
    >
      <div
        className="help-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="helpTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="help-header">
          <h2 id="helpTitle">？ ゲームヘルプ</h2>
          <button
            type="button"
            className="help-close"
            onClick={onClose}
            aria-label="ヘルプを閉じる"
          >
            ×
          </button>
        </div>

        <div className="help-content">
          <section>
            <h3>■ ゲームの目的</h3>
            {out ? (
              <p>
                菌を進化させながら世界中に感染を広げ、
                設定された目標の達成を目指しましょう。
              </p>
            ) : (
              <p>
                各地域の感染状況を確認しながら対策を進め、
                人類を感染症から救うことを目指しましょう。
              </p>
            )}
          </section>

          <section>
            <h3>■ 画面上部の情報</h3>
            <ul>
              <li>日付・日数：ゲーム内の経過時間</li>
              <li>生存者：現在生存している人数</li>
              <li>感染者：感染している人数</li>
              <li>死者：感染症による死者数</li>
              {out ? (
                <>
                  <li>DNAポイント：菌の進化に使用するポイント</li>
                  <li>人類の対抗研究：人類側の研究進行度</li>
                </>
              ) : (
                <>
                  <li>資金：対策などに使用する資金</li>
                  <li>信頼：人々からの信頼度</li>
                  <li>経済：世界の経済状況</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h3>■ マップの操作</h3>
            <p>
              マップ上の地域を選択すると、
              その地域の情報を確認できます。
            </p>
          </section>

          <section>
            <h3>■ ゲームの進行</h3>
            <ul>
              <li>停止：時間の進行を止める</li>
              <li>1×：通常速度で進行する</li>
              <li>2×：2倍速で進行する</li>
              <li>3×：3倍速で進行する</li>
              <li>やめる：ゲームを終了する</li>
            </ul>
            <p>キーボードのスペースキーでも停止・再開できます。</p>
          </section>

          <section>
            <h3>■ イベント</h3>
            <p>
              ゲーム中にはイベントが発生することがあります。
              選択肢を選ぶことで、その後のゲーム展開に影響します。
            </p>
          </section>
        </div>

        <div className="help-footer">
          <button type="button" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}

function StoryHud({ G }) {
  const s = G.story;
  if (!s) return null;
  const score=storyBalance(G), date=dateOf(G), t=totals(G);
  return <section id="storyHud" className="active">
    <strong>{s.label} — {s.title} {date || ''}</strong>
    <div className="story-metrics"><span>目標：{s.objective}</span><span>残り {Math.max(0,G.cfg.maxDay-G.day)}日</span><span>死亡率 {(t.D/G.pop0*100).toFixed(3)}%</span></div>
    <div className="balance-head"><span>戦況</span><b className={score<0?'negative':'positive'}>{score>0?'+':''}{score}%</b></div>
    <div className="balance-track" role="meter" aria-label="戦況" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={score}><i style={{left:`${50+Math.min(0,score)/2}%`,width:`${Math.abs(score)/2}%`,background:score<0?'#d66d62':'#80bf91'}}/><em style={{left:`${50+score/2}%`}}/></div>
    <div className="balance-labels"><span>敗北 −100%</span><span>0%</span><span>クリア 100%</span></div>
    {s.extraStatus?.(G,t).map(x=><small key={x.label}>{x.label}：{Math.min(100,Math.floor(x.value*100))}%</small>)}
    <details><summary>ストーリー・ヒント</summary><p>{s.briefing}</p></details>
  </section>;
}

function Stat({ label, children, bar, tone }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b className="num">{children}</b>
      {bar != null && <div className={'bar ' + (tone || '')}><i style={{ width: Math.max(0, Math.min(100, bar)) + '%' }} /></div>}
    </div>
  );
}

function Hud({ G }) {
  const t = totals(G), out = G.mode === 'out', o = G.o, g = goalProgress(G);
  const date = dateOf(G);
  // 世界を救う側の感染者数は、検査が足りないと推定値になる
  const shownI = out ? t.I : G.regs.reduce((a, r) => a + reportedI(G, r), 0);
  const estimated = !out && shownI < t.I * 0.97;
  const net = incomeOf(G) - upkeepOf(G);
  return (
    <div className="hud">
      <Stat label={date ? '日付' : '日数'}>{date ? date.replace(/^\d+年/, '') : G.day}</Stat>
      <Stat label="生存者">{fmt(t.alive)}</Stat>
      <Stat label={estimated ? '感染者(推定)' : '感染者'}>{estimated ? '約' : ''}{fmt(shownI)}</Stat>
      <Stat label="死者">{fmt(t.D)}</Stat>
      {out ? (
        <>
          <Stat label="DNAポイント">{Math.floor(G.dna)}</Stat>
          <Stat label="人類の対抗研究" bar={humanProgress(G)} tone="cure">{G.detected ? Math.floor(humanProgress(G)) + '%' : '未発見'}</Stat>
        </>
      ) : (
        <>
          <Stat label={'資金(' + (net >= 0 ? '+' : '') + net.toFixed(0) + '/日)'}>{Math.floor(G.funds)}</Stat>
          <Stat label="信頼" bar={G.trust} tone="trust">{Math.round(G.trust)}</Stat>
          <Stat label="経済" bar={G.econ} tone="econ">{Math.round(G.econ)}</Stat>
        </>
      )}
      <Stat label={out ? (o.goal === 'kill' ? '人類壊滅(死者6割)' : '世界制覇') : '人類の生存率'} bar={g * 100} tone={out ? 'goal' : 'good'}>{Math.floor(g * 100)}%</Stat>
    </div>
  );
}

/** 判断を迫るイベント。選ぶまでゲームは止まる */
function EventModal({ G, onChange }) {
  const ev = G.event;
  if (!ev) return null;
  return (
    <div id="eventModal" role="dialog" aria-modal="true" aria-labelledby="eventTitle">
      <div className="box">
        <p className="tag">{G.story ? G.story.label : G.mode === 'out' ? '出来事' : '判断'}{dateOf(G) ? ' / ' + dateOf(G) : ' / ' + G.day + '日目'}</p>
        <h2 id="eventTitle">{ev.title}</h2>
        <p className="event-text">{ev.text}</p>
        {ev.history && <p className="event-history"><b>史実</b>{ev.history}</p>}
        <div className="event-choices">
          {ev.choices.map((c, i) => (
            <button key={i} type="button" className="event-choice" onClick={() => { chooseEvent(G, i); onChange(); }}>
              <span className="label">{c.label}{c.historic ? <i className="hist-tag">史実</i> : null}</span>
              {c.note && <small>{c.note}</small>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * ゲーム画面。時間は speed に応じて tick を進める。イベントが開いている間は止まる。
 * G は engine が直接書き換えるので、変化のたびに onChange(version を進める)で再描画する。
 */
export default function Game({ G, version, onChange, onQuit, onCoachDone }) {
  const [tab, setTab] = useState('evo');
  // 練習(チュートリアル)。G.coach に種類(out/res/story)が入っている時だけ働く
  const [coachOn, setCoachOn] = useState(!!G.coach);
  const coach = useCoach(STEPS[G.coach] || [], { G, onChange }, coachOn && !!G.coach);
  const closeCoach = () => { setCoachOn(false); onCoachDone?.(G); };
  const [showHelp, setShowHelp] = useState(false);

  // 菌の色をアクセントカラーにする
  useEffect(() => {
    document.documentElement.style.setProperty('--acc', G.o.col);
    return () => document.documentElement.style.setProperty('--acc', '#9db04a');
  }, [G]);

  // 時間を進めるループ(状態が変わるたびに次の1日を予約する)
  useEffect(() => {
    if (G.over || G.event || G.phase !== 'run' || !G.speed) return undefined;
    const id = setTimeout(() => { tick(G); onChange(); }, TICK_MS[G.speed]);
    return () => clearTimeout(id);
  }, [G, version, onChange]);

  // スペースキーで停止/再開
  useEffect(() => {
    const onKey = (e) => {
      if (G.over || G.event || e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
      if (e.code === 'Space') { e.preventDefault(); G.speed = G.speed ? 0 : 1; onChange(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [G, onChange]);

  const setSpeed = (s) => { G.speed = s; onChange(); };
  const latest = G.news[0];

  return (
    <section id="game" style={{ position: 'relative' }}>
    <button
      type="button"
      className="help-toggle"
      onClick={() => setShowHelp(true)}
      aria-label="ゲームヘルプを開く"
    >
      ?
    </button>
      <StoryHud G={G} />
      <Hud G={G} />
      <div className="main">
        <div className="mapwrap">
          <MapCanvas G={G} onChange={onChange} onSelect={() => { setTab('reg'); onChange(); }} />
          <div id="hint">{G.hint}</div>
          <div id="ticker">{latest ? '第' + latest.day + '日  ' + latest.msg : ''}</div>
          <div className="ctl">
            {[['停止', 0], ['1×', 1], ['2×', 2], ['3×', 3]].map(([label, s]) => (
              <button key={s} type="button" aria-pressed={G.speed === s} onClick={() => setSpeed(s)}>{label}</button>
            ))}
            <span className="gap" />
            <button type="button" className="quit" onClick={onQuit}>やめる</button>
          </div>
        </div>
        <SidePanel G={G} tab={tab} setTab={setTab} onChange={onChange} />
      </div>
      {showHelp && (
        <HelpModal
          G={G}
          onClose={() => setShowHelp(false)}
        />
      )}
      <EventModal G={G} onChange={onChange} />
      {coachOn && G.coach && !G.end && (
        <Coach coach={coach} kind={G.coach} onFinish={closeCoach} onSkip={closeCoach} finishLabel={G.tutorial ? '遊び方の選択へ' : '閉じる'} />
      )}
    </section>
  );
}
