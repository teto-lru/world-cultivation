import { fmt } from '../game/engine.js';
import { ACHIEVEMENTS, orgName } from '../data/progress.js';

export default function EndModal({ end, result, onAgain, onRetry, onNext }) {
  const gained = result && (result.newOrgs.length || result.newAchievements.length);
  return (
    <div id="end" className={end.win ? 'win' : 'lose'}>
      <div className="box">
        <h2>{end.title}</h2>
        <div>
          <p>{end.body}</p>
          <dl className="kv num">
            <dt>経過日数</dt><dd>{end.day}日</dd>
            <dt>生存者</dt><dd>{fmt(end.alive)}人</dd>
            <dt>死者</dt><dd>{fmt(end.dead)}人</dd>
          </dl>
          {end.storyEnd && (
            <p><strong>{end.storyEnd.label}「{end.storyEnd.title}」の結末:</strong>{end.storyEnd.text}</p>
          )}
        </div>

        {gained ? (
          <div className="gained">
            {result.newAchievements.length > 0 && (
              <div>
                <h3>実績を獲得</h3>
                <ul>{result.newAchievements.map((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return <li key={id}><b>{a.name}</b><span>{a.desc}</span></li>; })}</ul>
              </div>
            )}
            {result.newOrgs.length > 0 && (
              <div>
                <h3>新しく解放</h3>
                <ul>{result.newOrgs.map((id) => <li key={id}><b>{orgName(id)}</b></li>)}</ul>
              </div>
            )}
          </div>
        ) : null}

        {onNext && <button type="button" className="go" onClick={onNext}>次の章へ</button>}
        {onRetry && <button type="button" className="go" onClick={onRetry}>再挑戦</button>}
        <button type="button" className="go" onClick={onAgain}>{onRetry ? "ストーリー選択へ" : "もう一度あそぶ"}</button>
      </div>
    </div>
  );
}
