/** 最初に一度だけ出る。「はじめて」なら、各モードの初回に練習が始まる */
export default function TutorialAsk({ onAnswer }) {
  return (
    <div className="ask-overlay" role="dialog" aria-modal="true" aria-labelledby="askTitle">
      <div className="ask-box">
        <p className="eyebrow">WELCOME</p>
        <h2 id="askTitle">はじめてのプレイですか?</h2>
        <p>「はい」を選ぶと、はじめて遊ぶモードで、短い練習が始まる。説明を読むのではなく、実際に操作して覚える。いつでもやめられる。</p>
        <div className="ask-actions">
          <button type="button" className="go" onClick={() => onAnswer(true)}>はじめて(練習しながら覚える)</button>
          <button type="button" className="menu-btn" onClick={() => onAnswer(false)}><b>遊んだことがある</b><span>練習なしですぐ始める</span></button>
        </div>
        <p className="note">練習は、あとから「遊び方を選ぶ」画面で、いつでもやり直せる。</p>
      </div>
    </div>
  );
}
