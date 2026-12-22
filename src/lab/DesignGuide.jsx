import { LINE_ORDER, LINE_TYPES } from './geneLink.js';

/** 線の種類と、つなぎ方・図形のルール。いまの設計に効いているものが点く */
export default function DesignGuide({ design }) {
  const { counts, effects } = design;
  const live = new Set(effects.map((e) => e.id));
  const RULES = [
    ['resonance', '共鳴', '同じ種類の線を、1つの接合部に集める。その能力が上がる'],
    ['hybrid', '混成', '2種類の線を、1つの接合部に集める。構造複雑度が上がる'],
    ['trinity', '三位一体', 'A・B・C を1つの接合部に集める。3つの能力と構造複雑度が上がる'],
    ['tri', '三角形', '3本の線で輪をつくる。環境耐性 +6'],
    ['sq', '四角形', '4本の線で輪をつくる。希少度 +6'],
    ['pent', '五角形以上', '5本以上の線で輪をつくる。脅威度 +6'],
    ['pure', '単色の輪', '1種類の線だけで輪をつくる。その能力 +4'],
    ['rainbow', '三色の輪', 'A・B・C をすべて入れて輪をつくる。3つの能力 +2'],
  ];
  return (
    <section className="panel seq-panel design-guide" id="designGuide">
      <h2>設計のしくみ <small>カーソルを合わせると詳しく見られる。点いているものが、いま効いている</small></h2>
      <ul className="tip-list design-rules">
        {LINE_ORDER.map((t) => (
          <li key={t} tabIndex={0} className="on line" style={{ '--c': LINE_TYPES[t].color }}
            data-tip={`${LINE_TYPES[t].label} が上がる(1本ごとに +2)。いま ${counts[t]}本`}>
            {t}線 {LINE_TYPES[t].name} {counts[t]}
          </li>
        ))}
        {RULES.map(([id, name, text]) => {
          const e = effects.find((x) => x.id === id);
          return (
            <li key={id} tabIndex={0} className={live.has(id) ? 'on' : ''} data-tip={text + (live.has(id) ? '(成立中)' : '')}>
              {name}{e && e.n > 1 ? ` ×${e.n}` : ''}
            </li>
          );
        })}
        <li tabIndex={0} data-tip="三角形・四角形・五角形以上の輪をすべて入れると、「図形の達人」になる。同じ大きさの輪は、2つまで数える。">図形の達人</li>
      </ul>
    </section>
  );
}
