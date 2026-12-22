import { useEffect, useRef, useState } from 'react';
import { FINISH_TEXT, KIND_NAME } from '../game/tutorial.js';

/**
 * 練習の進み具合を管理する。steps の各 done(ctx, base) が真になると、次のステップへ進む。
 * ctx は描画のたびに最新のものを渡す(ゲームの状態や設計図)。done のないステップは、「次へ」で進む。
 */
export function useCoach(steps, ctx, enabled) {
  const [idx, setIdx] = useState(0);
  const base = useRef(undefined);
  const started = useRef(-1);
  const step = idx < steps.length ? steps[idx] : null;

  useEffect(() => {
    if (!enabled || !step || started.current === idx) return;
    started.current = idx;
    base.current = step.start ? step.start(ctx) : undefined;
  });
  useEffect(() => {
    if (!enabled || !step || started.current !== idx || !step.done) return;
    if (step.done(ctx, base.current)) setIdx((i) => i + 1);
  });

  return { idx, step, total: steps.length, finished: idx >= steps.length, next: () => setIdx((i) => i + 1) };
}

/** 対象の場所を指す矢印。対象が画面の外なら、そこまでスクロールする */
function Arrow({ target, onSide }) {
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!target) { setPos(null); return undefined; }
    let scrolled = false, last = '';
    const hide = () => { if (last) { last = ''; setPos(null); } };
    const calc = () => {
      const el = document.querySelector(target);
      if (!el) { hide(); return; }
      let r = el.getBoundingClientRect();
      if (!scrolled) {
        scrolled = true;
        if (r.top < 70 || r.bottom > window.innerHeight - 90) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); r = el.getBoundingClientRect(); }
      }
      const vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) { hide(); return; }
      let y, dir;
      if (r.height > 220) { y = Math.max(r.top, 0) + 16; dir = 'down'; } // 大きな対象は、中に置く
      else if (r.bottom + 56 < vh) { y = r.bottom + 4; dir = 'up'; } // 下から指す
      else { y = r.top - 52; dir = 'down'; } // 上から指す
      const x = Math.max(22, Math.min(window.innerWidth - 22, r.left + r.width / 2));
      const key = Math.round(x) + ',' + Math.round(y) + dir;
      if (key !== last) { last = key; setPos({ x, y, dir }); onSide?.(r.top + r.height / 2 < vh / 2 ? 'bottom' : 'top'); } // カードは、対象と反対の(上下の)側に出す
    };
    calc();
    const id = setInterval(calc, 140);
    return () => clearInterval(id);
  }, [target, onSide]);
  if (!pos) return null;
  return <div className={'coach-arrow ' + pos.dir} style={{ left: pos.x, top: pos.y }} aria-hidden="true">{pos.dir === 'up' ? '↑' : '↓'}</div>;
}

/** 画面の隅に出る、いまやることのカード。対象の場所は光って、矢印が指す */
export function CoachCard({ label, idx = 0, total = 0, title, text, target, allow = [], ack, onAck, onSkip, skipLabel = '練習をやめる', finished, finishText, onFinish, finishLabel = '閉じる' }) {
  const [min, setMin] = useState(false);
  const [side, setSide] = useState('bottom');
  const cardRef = useRef(null);

  // 練習中は、光っている場所とこのカード以外を、押せなくする(押そうとしたら、カードが揺れる)
  useEffect(() => {
    if (finished) return undefined;
    const guard = (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      const t = e.target;
      if (!(t instanceof Element) || t.closest('.coach')) return;
      if (target && t.closest(target)) return;
      if (allow.some((s) => t.closest(s))) return;
      e.preventDefault(); e.stopPropagation();
      const c = cardRef.current;
      if (c) { c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }
    };
    const types = ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'keydown'];
    types.forEach((ty) => document.addEventListener(ty, guard, true));
    return () => types.forEach((ty) => document.removeEventListener(ty, guard, true));
  }, [finished, target, allow.join('|')]);

  useEffect(() => {
    if (finished || !target) return undefined;
    const els = [...document.querySelectorAll(target)].slice(0, 4); // 光るのは、最初の4つまで
    els.forEach((e) => e.classList.add('coach-target'));
    return () => els.forEach((e) => e.classList.remove('coach-target'));
  });

  return (
    <>
      {!finished && <Arrow target={target} onSide={setSide} />}
      <aside ref={cardRef} className={'coach ' + side + (min ? ' min' : '')} role="status" aria-live="polite">
        <div className="coach-head">
          <span className="coach-kind">{label}</span>
          {total > 1 && (
            <span className="coach-dots" aria-label={`${Math.min(idx + 1, total)} / ${total}`}>
              {Array.from({ length: total }, (_, i) => <i key={i} className={i < idx ? 'done' : i === idx ? 'now' : ''} />)}
            </span>
          )}
          <button type="button" className="coach-min" onClick={() => setMin(!min)} aria-label={min ? '広げる' : '小さくする'}>{min ? '＋' : '－'}</button>
        </div>
        {!min && (finished ? (
          <>
            <b className="coach-title">練習おわり</b>
            <p>{finishText}</p>
            <button type="button" className="go" onClick={onFinish}>{finishLabel}</button>
          </>
        ) : (
          <>
            <b className="coach-title">{title}</b>
            <p>{text}</p>
            <div className="coach-act">
              {ack && <button type="button" className="go" onClick={onAck}>{ack}</button>}
              <button type="button" className="coach-skip" onClick={onSkip}>{skipLabel}</button>
            </div>
          </>
        ))}
      </aside>
    </>
  );
}

/** ゲーム・設計図の練習(useCoach の結果を表示する) */
export default function Coach({ coach, kind, onFinish, onSkip, finishLabel }) {
  const { step, idx, total, finished, next } = coach;
  return (
    <CoachCard label={'練習 / ' + KIND_NAME[kind]} idx={idx} total={total} finished={finished} finishText={FINISH_TEXT[kind]} finishLabel={finishLabel}
      title={step?.title} text={step?.text} target={step?.target} allow={step?.allow} ack={step?.ack} onAck={next} onSkip={onSkip} onFinish={onFinish} />
  );
}

/** 操作のいらない案内(画面の紹介)。「次へ」で進み、最後まで進むと onDone */
export function Tour({ steps, kind, onDone, onSkip, skipLabel }) {
  const coach = useCoach(steps, {}, true);
  const done = useRef(false);
  useEffect(() => { if (coach.finished && !done.current) { done.current = true; onDone?.(); } });
  if (coach.finished) return null;
  const { step, idx, total, next } = coach;
  return (
    <CoachCard label={'案内 / ' + KIND_NAME[kind]} idx={idx} total={total} title={step.title} text={step.text} target={step.target} allow={step.allow}
      ack={step.ack} onAck={next} onSkip={onSkip} skipLabel={skipLabel} />
  );
}
