import { useState } from 'react';
import { ORGS, CATS } from '../data/organisms.js';
import { ORG_UNLOCK, TOTAL_ORGS, orgUnlocked, unlockText, unlockedOrgIds } from '../data/progress.js';
import { useProfile } from '../game/useProfile.js';
import { Tour } from './Coach.jsx';
import { UNLOCK_STEPS, selectSteps } from '../game/tutorial.js';
import { markTutorial, setTutorial, tutOf } from '../data/progress.js';

const MODE_LABEL = { out: '菌を広めて世界を変える', res: '世界を救う' };

function OrgCard({ id, o, mode, selected, locked, onPick }) {
  const tag = o.cat + ' / ' + (mode === 'out' ? (o.goal === 'kill' ? '人類壊滅' : '感染率' + Math.round(o.target * 100) + '%で制覇') : '脅威');
  if (locked) {
    return (
      <button type="button" className="card locked" style={{ '--cc': o.col }} aria-disabled="true" onClick={() => onPick(id, true)}>
        <b><i />{o.n}</b>
        <span className="tag">未解放</span>
        <small>解放条件:{unlockText(ORG_UNLOCK[id])}</small>
      </button>
    );
  }
  return (
    <button type="button" className="card" style={{ '--cc': o.col }} aria-pressed={selected} onClick={() => onPick(id, false)}>
      <b><i />{o.n}</b>
      <span className="tag">{tag}</span>
      <small>{mode === 'out' ? o.desc : o.desc.replace(/。.*$/, '。')}</small>
    </button>
  );
}

/** 菌の選択(モード選択のあと)。解放していない菌は、条件だけが見える */
export default function BacteriaSelect({ mode, onBack, onStart, onLab, practice = null, onPractice }) {
  const p = useProfile();
  const [filt, setFilt] = useState('すべて');
  const [org, setOrg] = useState('bac');
  const [name, setName] = useState(ORGS.bac.n);
  const [hint, setHint] = useState('');

  const pick = (id, locked) => {
    if (locked) { setHint('「' + ORGS[id].n + '」の解放条件:' + unlockText(ORG_UNLOCK[id])); return; }
    setHint(''); setOrg(id);
    if (id !== 'rnd') setName(ORGS[id].n);
  };

  const ids = Object.keys(ORGS).filter((k) => filt === 'すべて' || ORGS[k].cat === filt);
  const labOpen = orgUnlocked(p, 'cus');
  const tut = tutOf(p);

  return (
    <section id="title" className="select-screen">
      <header className="screen-head">
        <button type="button" className="back" onClick={onBack}>← 遊び方を選び直す</button>
        <p className="eyebrow">STEP 2 / 2　{MODE_LABEL[mode]}</p>
        <h2>{mode === 'out' ? '育てる菌を選ぶ' : '立ち向かう相手を選ぶ'}</h2>
        <p className="note num">解放した菌 {unlockedOrgIds(p).length} / {TOTAL_ORGS}　勝つほど、使える菌が増えていく</p>
      </header>

      <div className="chips">
        {CATS.map((c) => <button key={c} type="button" className="chip" aria-pressed={filt === c} onClick={() => setFilt(c)}>{c}</button>)}
      </div>

      <div className="row" id="orgs">
        {ids.map((k) => <OrgCard key={k} id={k} o={ORGS[k]} mode={mode} selected={org === k} locked={!orgUnlocked(p, k)} onPick={pick} />)}
        {(filt === 'すべて' || filt === '自作') && (
          labOpen ? (
            <button type="button" className="card lab-card" style={{ '--cc': '#66ffb2' }} onClick={onLab}>
              <b><i />オリジナル菌をつくる</b>
              <span className="tag">自作 / GENE LINK</span>
              <small>別ページの研究所で、A・B・Cの遺伝子線をつないで図形をつくり、突然変異個体をつくる。</small>
            </button>
          ) : (
            <button type="button" className="card locked lab-card" style={{ '--cc': '#66ffb2' }} aria-disabled="true" onClick={() => setHint('「オリジナル菌をつくる」の解放条件:' + unlockText(ORG_UNLOCK.cus))}>
              <b><i />オリジナル菌をつくる</b>
              <span className="tag">未解放</span>
              <small>解放条件:{unlockText(ORG_UNLOCK.cus)}</small>
            </button>
          )
        )}
        {mode === 'res' && filt === 'すべて' && (
          <button type="button" className="card" aria-pressed={org === 'rnd'} onClick={() => pick('rnd', false)}>
            <b><i />おまかせ</b>
            <span className="tag">どれが来るかわからない</span>
            <small>解放した菌の中から、ランダムな脅威が3つの地域から広がる。</small>
          </button>
        )}
      </div>

      {hint && <p className="hint-line" role="status">{hint}</p>}

      <div className="start">
        {mode === 'out' && (
          <div className="field">
            <label htmlFor="pname">名前</label>
            <input id="pname" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <button type="button" className="go" onClick={() => { if (practice) { markTutorial('unlock'); onPractice(practice); } else onStart({ mode, orgId: org, name: name.trim() }); }}>培養をはじめる</button>
      </div>
      {practice && (
        <Tour key={practice} steps={selectSteps(practice)} kind="select" onSkip={onBack} skipLabel="練習をやめる" />
      )}
      {!practice && tut.on && !tut.done.unlock && (
        <Tour steps={UNLOCK_STEPS} kind="unlock" onDone={() => markTutorial('unlock')} onSkip={() => markTutorial('unlock')} skipLabel="案内を閉じる" />
      )}
    </section>
  );
}
