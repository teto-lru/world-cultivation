import { STORY_CHAPTERS, chapterUnlocked } from '../data/story.js';
import { useProfile } from '../game/useProfile.js';
import StoryArt from './StoryArt.jsx';
export function StorySelect({ onPick, onClose }) {
  const {chapters}=useProfile();
  return <div id="storySelect" role="dialog" aria-modal="true" aria-labelledby="storySelectTitle" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="story-shell">
      <header><p className="tag">STORY ARCHIVE</p><h2 id="storySelectTitle">世界培養計画 — 全7章</h2><p className="story-intro">クリア {STORY_CHAPTERS.filter(c=>chapters[c.id]).length} / 7</p></header>
      <div className="story-list">{STORY_CHAPTERS.map((ch,i)=>{const unlocked=chapterUnlocked(chapters,ch.id);return <button key={ch.id} type="button" className="story-card" disabled={!unlocked} onClick={()=>onPick(ch)}>
        <StoryArt chapter={ch}/><span className="chapter">{ch.label} / {ch.era}</span><b>{ch.title}</b><span>{ch.subtitle}</span><small>難易度 {'★'.repeat(ch.difficulty)}{'☆'.repeat(7-ch.difficulty)}</small><small>{chapters[ch.id]?'✓ クリア済み・再挑戦':unlocked?'▶ 挑戦する':`🔒 第${i}章クリアで解放`}</small><small>{ch.objective}</small>
      </button>;})}</div><button type="button" className="story-close" onClick={onClose}>戻る</button>
    </div></div>;
}
