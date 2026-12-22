import { STORY_CHAPTERS } from '../data/story.js';

/** ストーリーの章を選ぶ */
export function StorySelect({ onPick, onClose }) {
  return (
    <div id="storySelect" role="dialog" aria-modal="true" aria-labelledby="storySelectTitle" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="story-shell">
        <div>
          <p className="tag">WORLD CULTURE PROJECT / STORY ARCHIVE</p>
          <h2 id="storySelectTitle">世界培養計画:記録された3つの物語</h2>
          <p className="story-intro">世界の危機に立ち向かう人類、そして人類の知らないところで広がる微生物。それぞれの視点から描かれる全3章の物語です。章を選ぶと、専用の導入とイベントが始まります。</p>
        </div>
        <div className="story-list">
          {STORY_CHAPTERS.map((ch) => (
            <button key={ch.id} type="button" className="story-card" onClick={() => onPick(ch)}>
              <span className="chapter">{ch.label}<span className="era"> / {ch.era}</span></span>
              <b>{ch.title}</b>
              <span>{ch.subtitle}</span>
              <small>{ch.description}</small>
              <small><strong>目標:</strong>{ch.objective}</small>
            </button>
          ))}
        </div>
        <button type="button" className="story-close" onClick={onClose}>タイトルへ戻る</button>
      </div>
    </div>
  );
}
