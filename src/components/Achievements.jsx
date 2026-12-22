import { useState } from 'react';
import { ORGS } from '../data/organisms.js';
import { ACHIEVEMENTS, ORG_UNLOCK, TOTAL_ORGS, orgUnlocked, resetProfile, unlockText, unlockedOrgIds } from '../data/progress.js';
import { useProfile } from '../game/useProfile.js';

const dateOf = (ts) => { const d = new Date(ts); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(); };

/** 実績と、菌の解放状況 */
export default function Achievements({ onBack }) {
  const p = useProfile();
  const [confirm, setConfirm] = useState(false);
  const got = Object.keys(p.achievements).length;
  const ids = [...Object.keys(ORGS), 'cus'];

  return (
    <section id="title" className="select-screen">
      <header className="screen-head">
        <button type="button" className="back" onClick={onBack}>← スタート画面へ</button>
        <p className="eyebrow">RECORDS</p>
        <h2>実績・図鑑</h2>
        <p className="note num">実績 {got} / {ACHIEVEMENTS.length}　解放した菌 {unlockedOrgIds(p).length} / {TOTAL_ORGS}　プレイ {p.plays}回　勝利 {p.wins}回</p>
      </header>

      <h3 className="sec">実績</h3>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const at = p.achievements[a.id];
          return (
            <div key={a.id} className={'ach' + (at ? ' got' : '')}>
              <b>{at ? a.name : '？？？'}</b>
              <small>{a.desc}</small>
              <span className="num">{at ? dateOf(at) + ' 獲得' : '未獲得'}</span>
            </div>
          );
        })}
      </div>

      <h3 className="sec">菌の解放</h3>
      <div className="unlock-list">
        {ids.map((id) => {
          const open = orgUnlocked(p, id);
          const name = id === 'cus' ? 'オリジナル菌をつくる' : ORGS[id].n;
          return (
            <div key={id} className={'unlock-row' + (open ? ' open' : '')}>
              <b>{name}</b>
              <span>{open ? '解放済み' : unlockText(ORG_UNLOCK[id])}</span>
            </div>
          );
        })}
      </div>

      <div className="danger-zone">
        {confirm ? (
          <>
            <span>実績と解放の記録を、すべて消します。元には戻せません。</span>
            <button type="button" className="mini danger" onClick={() => { resetProfile(); setConfirm(false); }}>消す</button>
            <button type="button" className="mini" onClick={() => setConfirm(false)}>やめる</button>
          </>
        ) : <button type="button" className="mini" onClick={() => setConfirm(true)}>記録をリセット</button>}
      </div>
    </section>
  );
}
