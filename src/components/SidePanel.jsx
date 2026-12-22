import { useState } from 'react';
import {
  ABILITIES, COSTS, GROUPS, MUT_SLOTS, SLOT_UP_MAX, TRACKS,
  abilityState, alive, buy, buyHosp, buySlot, campaign, clamp, cooperate, dropMut, fmt, incomeOf, isBanned, pickDraft,
  quarantine, refineTreatment, reportAcc, reportedI, sell, setAlloc, setLock, setTest, setVacc, skipDraft, slotCap, slotUpCost,
  slotUsed, stimulus, toggleBorder, toggleMask, traitCost, updateVaccine, upkeepOf, useAbility, vaccAvail, whyNotBuy,
} from '../game/engine.js';
import { CLN } from '../data/world.js';
import { GRP } from '../data/organisms.js';
import { mutationById } from '../data/mutations.js';

const LVL = ['なし', '弱', '中', '強'];

/* ================================================================== ヘルプ機能 */

// ヘルプボタン
function HelpButton({ title, detail, onHelp }) {
  return (
    <button
      type="button"
      className="help-mini"
      aria-label={title + 'のヘルプ'}
      title={title + 'の説明'}
      onClick={() => onHelp(title, detail)}
    >
      ?
    </button>
  );
}

// ヘルプウィンドウ
function HelpModal({ help, onClose }) {
  if (!help) return null;

  return (
    <div
      className="help-overlay"
      onClick={onClose}
    >
      <div
        className="help-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="side-help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="help-header">
          <h2 id="side-help-title">{help.title}</h2>
          <button
            type="button"
            className="help-close"
            onClick={onClose}
            aria-label="閉じる"
          >
            ×
          </button>
        </div>

        <div className="help-content">
          <p>{help.detail}</p>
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


// 特殊変異の説明
function mutationHelp(m) {
  const effects = {
    inf: '感染力に影響する',
    sev: '致死性に影響する',
    rec: '回復率に影響する',
    res: '薬剤耐性に影響する',
    route: '地域間の感染拡大に影響する',
    sneak: '国境封鎖などへの対抗力に影響する',
    aware: '人類に発見されやすいかどうかに影響する',
    c: '寒冷地への適応力に影響する',
    h: '暑い地域への適応力に影響する',
    w: '環境への適応力に影響する',
  };

  const descriptions = Object.keys(m.fx || {})
    .map((key) => effects[key])
    .filter(Boolean);

  let text = m.d;

  if (descriptions.length > 0) {
    text += '\n\n主な影響：' + descriptions.join('、') + '。';
  }

  if (m.side) {
    text += '\n\n取得時に人類側の研究にも影響を与える特殊効果が発生する。';
  }

  if (m.tags?.includes('lethal')) {
    text += '\n\nこの変異は、人類を壊滅させる目標のときだけ候補に出現する。';
  }

  return text;
}

// 通常の特性の説明
function traitHelp(t, traits) {
  const effects = {
    inf: '感染力を高める',
    sev: '致死性を高める',
    rec: '感染者の回復率に影響する',
    res: '薬剤・駆除への耐性を高める',
    route: '地域間の感染拡大を促進する',
    sneak: '国境封鎖などを突破しやすくする',
    aware: '人類からの発見されやすさに影響する',
    c: '寒冷地への適応力を高める',
    h: '暑い地域への適応力を高める',
    w: '湿潤な環境への適応力を高める',
  };

  const descriptions = Object.keys(t.fx || {})
    .map((key) => effects[key])
    .filter(Boolean);

  let text = t.d;

  if (descriptions.length > 0) {
    text += '\n\n主な効果：' + descriptions.join('、') + '。';
  }

  text += '\n\n分類：' + (GRP[t.g] || t.g);
  text += '\n必要DNA：' + t.cost + ' pt';

  if (t.req) {
    const prerequisite = traits.find((x) => x.id === t.req);
    text += '\n前提条件：' + (prerequisite ? prerequisite.n : t.req);
  } else {
    text += '\n前提条件：なし';
  }

  return text;
}

// 能力の説明
function abilityHelp(a) {
  return (
    a.d +
    '\n\n使用コスト：' + a.cost + ' DNA' +
    '\n\n能力を使用すると、一定期間再使用できなくなります。' +
    '\n\n使用可能な状態や必要なDNAは、能力ボタンの表示で確認できます。'
  );
}

/** 0〜max の段階を選ぶボタン列 */
function Steps({ value, max = 3, labels = LVL, onPick, disabled }) {
  return (
    <span className="steps" role="group">
      {Array.from({ length: max + 1 }, (_, i) => (
        <button key={i} type="button" className={i === value ? 'on' : ''} disabled={disabled} aria-pressed={i === value} onClick={() => onPick(i)}>{labels[i]}</button>
      ))}
    </span>
  );
}

function Meter({ label, value, tone }) {
  return (
    <div className="meter">
      <div className="meter-head"><span>{label}</span><b className="num">{Math.round(value)}</b></div>
      <div className="meter-bar"><i className={tone} style={{ width: clamp(value, 0, 100) + '%' }} /></div>
    </div>
  );
}

const Row = ({ k, v }) => (<><dt>{k}</dt><dd>{v}</dd></>);

/* ================================================================== 菌を広める側 */
function EvoPane({ G, onChange, onHelp }) {
  const run = (fn, ...a) => () => { fn(G, ...a); onChange(); };
  return (
    <>
      <div className="pts">
        <span>使えるDNA</span>
        <span className="num">{Math.floor(G.dna)}</span>
      </div>

      <div className="help-section">
        <span>進化・DNAの仕組み</span>
        <HelpButton
          title="進化・DNAについて"
          detail={
            'DNAは特性の取得やスロットの拡張、特殊能力の使用に必要なポイントです。\n\n特性を取得すると、感染力・致死性・薬剤耐性などの能力が変化します。\n\n特性にはグループごとのスロット上限があり、上限を超えて取得することはできません。DNAを消費してスロットを拡張できます。\n\n取得済みの特性は外すことができますが、前提条件になっている特性は外せません。特性を外すと、使用したDNAの一部が戻ります。'
          }
          onHelp={onHelp}
        />
      </div>

      {G.draft && (
        <div className="draft">
          <div className="grp-head">
            <span className="grp">
              突然変異(あと{Math.max(0, G.draft.until - G.day)}日)
            </span>
            <HelpButton
              title="特殊変異について"
              detail={
                '特殊変異は、一定の日数ごとに提示される候補から1つを選んで獲得できる特別な変異です。\n\n特殊変異には感染力や薬剤耐性を高めるもの、発見されにくくするものなど、さまざまな種類があります。\n\nそれぞれにメリットとデメリットがあるため、現在の状況に合わせて選びましょう。\n\n特殊変異は最大3つまで保有できます。不要になったものは手放すこともできます。\n\n候補を見送るとDNAを8ポイント獲得できます。'
              }
              onHelp={onHelp}
            />
          </div>
          <p className="note">特殊変異を1つ選べる。空きスロット {MUT_SLOTS - G.mutOwned.length}/{MUT_SLOTS}</p>
          
          {G.draft.options.map((id) => {
            const m = mutationById[id];
            const full = G.mutOwned.length >= MUT_SLOTS;

          return (
          <div className="trait-help-row" key={id}>
            <button
              type="button"
              className="trait ok draft-opt"
              disabled={full}
              onClick={run(pickDraft, id)}
            >
            <span className="t">
              <span>{m.n}</span>
              <em>{full ? '枠が埋まっている' : '選ぶ'}</em>
            </span>
            <small>{m.d}</small>
            </button>

            <HelpButton
              title={m.n}
              detail={mutationHelp(m)}
              onHelp={onHelp}
            />
          </div>
        );
      })}

          <button type="button" className="act" onClick={run(skipDraft)}><span><b>見送る</b></span><small className="note">DNA +8</small></button>
        </div>
      )}

      {G.mutOwned.map((id) => {
        const m = mutationById[id];

        return (
          <div className="trait-help-row" key={id}>
            <button
              type="button"
              className="trait owned"
              onClick={run(dropMut, id)}
              title="押すと手放す"
            >
              <span className="t">
                <span>{m.n}</span>
                <em>手放す</em>
              </span>
              <small>{m.d}</small>
            </button>

            <HelpButton
              title={m.n}
              detail={mutationHelp(m)}
              onHelp={onHelp}
            />
          </div>
        );
      })}


      
      
      {GROUPS.map((g) => {
        const ts = G.o.traits.filter((t) => t.g === g);
        if (!ts.length) return null;
        const cap = slotCap(G, g), used = slotUsed(G, g), up = G.slotUp[g] || 0;

      return (
        <div key={g} className="group">
          <div className="grp-head">
            <span className="grp">{GRP[g]}</span>
            <span className="slots num" aria-label="スロット">
              {Array.from({ length: cap }, (_, i) => <i key={i} className={i < used ? 'full' : ''} />)}
            </span>
            {up < SLOT_UP_MAX && (
              <button type="button" className="mini" disabled={G.dna < slotUpCost(G, g)} onClick={run(buySlot, g)}>
                枠+1 ({slotUpCost(G, g)})
              </button>
            )}
          </div>

          {ts.map((t) => {
            const own = G.owned.has(t.id);
            const why = own ? null : whyNotBuy(G, t);
            const locked = G.o.traits.some(
              (x) => x.req === t.id && G.owned.has(x.id)
            );

            return (
              <div className="trait-help-row" key={t.id}>
                {own ? (
                  <button
                    type="button"
                    className="trait owned"
                    disabled={locked}
                    onClick={run(sell, t.id)}
                    title={
                      locked
                        ? '次の特性の前提になっている'
                        : '押すと外す(DNAが半分戻る)'
                    }
                  >
                    <span className="t">
                      <span>{t.n}</span>
                      <em>
                        {locked
                          ? '前提'
                          : '外す +' + Math.floor((G.paid[t.id] || t.cost) / 2)}
                      </em>
                    </span>
                    <small>{t.d}</small>
                  </button>
                ) : (
                  <button
                    type="button"
                    className={
                      'trait ' +
                      (why
                        ? why === 'DNAが足りない'
                          ? 'poor'
                          : 'locked'
                        : 'ok')
                    }
                    disabled={!!why}
                    onClick={run(buy, t.id)}
                  >
                    <span className="t">
                      <span>{t.n}</span>
                      <em>
                        {why && why !== 'DNAが足りない'
                          ? why
                          : traitCost(G, t) + ' pt'}
                      </em>
                    </span>
                    <small>{t.d}</small>
                  </button>
                )}

                <HelpButton
                  title={t.n}
                  detail={traitHelp(t, G.o.traits)}
                  onHelp={onHelp}
                />
              </div>
            );
          })}
        </div>
      );
    })}

    <div className="grp">能力</div>
    <p className="note">
      人類の研究を妨害したり、消えかけた感染を立て直したりできる。
      使うとしばらく使えない。
    </p>

    {ABILITIES.map((a) => {
      const s = abilityState(G, a);

      return (
        <div className="trait-help-row" key={a.id}>
          <button
            type="button"
            className="act"
            disabled={!s.ok}
            onClick={run(useAbility, a.id)}
          >
            <span
              className="t"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700,
              }}
            >
              <span>{a.n}</span>
              <em className="num acc">
                {s.ok ? a.cost + ' pt' : s.why}
              </em>
            </span>
            <small className="note">{a.d}</small>
          </button>

          <HelpButton
            title={a.n}
            detail={abilityHelp(a)}
            onHelp={onHelp}
          />
        </div>
      );
    })}
  </>
  );
}
/* ================================================================== 世界を救う側 */
function ResearchPane({ G, onChange, onHelp }) {
  const run = (fn) => () => { fn(G); onChange(); };
  const up = upkeepOf(G), inc = incomeOf(G), st = G.st, gen = G.tr.gen;
  const known = (need, text) => (gen >= need ? text : '?');
  return (
    <>
      <div className="pts"><span>資金</span><span className="num">{Math.floor(G.funds)}</span></div>
      <dl className="kv num">
        <Row k="収入(1日)" v={'+' + inc.toFixed(1)} />
        <Row k="支出(1日)" v={'-' + up.toFixed(1)} />
        <Row k="差し引き" v={(inc - up >= 0 ? '+' : '') + (inc - up).toFixed(1)} />
      </dl>
      {G.ratio < 0.999 && <p className="warn">資金が足りない。研究が{Math.round(G.ratio * 100)}%に鈍り、信頼も下がっている。</p>}

      <div className="help-section">
        <span>研究・施策の仕組み</span>
        <HelpButton
          title="研究・施策について"
          detail={
            '人類側は資金を使って研究や感染対策を進めます。\n\n研究には病原体の解析、検査・診断、治療法、ワクチンの4種類があります。\n\n研究配分を高くすると研究が速く進みますが、1日あたりの支出も増加します。\n\n社会の信頼が低いと対策への協力が得られにくくなり、経済が低下すると資金収入にも影響します。\n\n研究と地域対策のバランスを考えながら、感染拡大を防ぎましょう。'
          }
          onHelp={onHelp}
        />
      </div>

      <Meter label="社会の信頼" value={G.trust} tone="trust" />
      <Meter label="経済" value={G.econ} tone="econ" />

      <div className="grp">研究の配分</div>
      {TRACKS.map((t) => {
        const cap = G.cap[t.id], p = G.tr[t.id];
        return (
          <div key={t.id} className="track">
            <div className="track-head"><b>{t.n}</b><span className="num">{Math.floor(p)}%{cap < 100 ? ' / ' + cap : ''}</span></div>
            <div className="meter-bar"><i className={'tr-' + t.id} style={{ width: p + '%' }} /><u style={{ left: cap + '%' }} /></div>
            {cap <= 0
              ? <p className="note">この時代には、まだ手が届かない。</p>
              : <div className="track-ctl"><Steps value={G.alloc[t.id]} onPick={(v) => { setAlloc(G, t.id, v); onChange(); }} /><span className="note num">{G.alloc[t.id] * t.cost}/日</span></div>}
          </div>
        );
      })}

      <div className="grp">全体の施策</div>
      {[
        ['広報キャンペーン', '信頼 +10', COSTS.campaign, campaign, isBanned(G, 'campaign') ? 'この時代にはない' : G.funds < COSTS.campaign ? '資金不足' : null],
        ['経済支援', '経済 +9、信頼 +2', COSTS.stimulus, stimulus, G.funds < COSTS.stimulus ? '資金不足' : null],
        ['国際共同研究', '25日間、研究が1.5倍', COSTS.coop, cooperate, G.boostUntil > G.day ? '実施中' : G.funds < COSTS.coop ? '資金不足' : null],
        ['ワクチンの更新', '変異株への効きを +18%', COSTS.update, updateVaccine, G.tr.vacc < 55 ? 'ワクチン完成前' : G.vaccEff >= 1 ? '更新不要' : G.funds < COSTS.update ? '資金不足' : null],
        ['治療法の改良', '変異株への効きを +18%', COSTS.refine, refineTreatment, G.tr.treat < 30 ? '治療法の開発中' : G.treatEff >= 1 ? '改良不要' : G.funds < COSTS.refine ? '資金不足' : null],
      ].map(([n, d, c, fn, why]) => (
        <button key={n} type="button" className="act" disabled={!!why} onClick={run(fn)}>
          <span className="t" style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>{n}</span><em className="num acc">{why || c}</em></span>
          <small className="note">{d}</small>
        </button>
      ))}

      <div className="grp">敵の現状</div>
      <dl className="kv num">
        <Row k="感染力" v={known(15, st.inf.toFixed(2))} />
        <Row k="致死性(1日)" v={known(35, (st.sev * 100).toFixed(1) + '%')} />
        <Row k="薬剤耐性" v={known(55, st.res.toFixed(2))} />
        <Row k="回復率(1日)" v={known(75, (st.rec * 100).toFixed(1) + '%')} />
        <Row k="変異株の数" v={G.drift} />
        <Row k="ワクチンの効き" v={Math.round(G.vaccEff * 100) + '%'} />
        <Row k="治療法の効き" v={Math.round(G.treatEff * 100) + '%'} />
      </dl>
      <p className="note">解析が進むほど、敵の性質が見えてくる。</p>
    </>
  );
}

function PolicyRow({ name, note, children }) {
  return (<div className="policy"><div className="policy-name"><b>{name}</b><span className="note">{note}</span></div><div className="policy-ctl">{children}</div></div>);
}

function RegionPane({ G, onChange, onHelp }) {
  if (G.sel == null) return <p className="note">地図の地域をタップすると、人口や感染の状況を確認できる。</p>;
  const i = G.sel, r = G.regs[i], d = r.d, pop = d.pop, p = (v) => (v / pop * 100).toFixed(2) + '%';
  const res = G.mode === 'res';
  const acc = reportAcc(G, r), shown = reportedI(G, r), estimated = res && acc < 0.95;
  const go = (fn, ...a) => () => { fn(G, ...a); onChange(); };
  const ban = (k) => isBanned(G, k);
  return (
    <>
      <h3>{d.n}</h3>
      <dl className="kv num">
        <Row k="人口" v={fmt(pop) + '人'} />
        <Row k="気候" v={CLN[d.cl]} />
        <Row k="豊かさ" v={Math.round(d.w * 100)} />
        <Row k="生存者" v={fmt(alive(r)) + '人'} />
        <Row k={estimated ? '感染者(推定)' : '感染者'} v={(estimated ? '約' : '') + fmt(shown) + '人'} />
        <Row k="死者" v={fmt(r.D) + '人'} />
      </dl>
      {estimated && <p className="note">検査が行き届いていない。実際の感染者は、この数字より多い可能性がある(把握率 {Math.round(acc * 100)}%)。</p>}
      <div className="seg" title="未感染・感染・回復・接種・死亡">
        <i style={{ width: p(r.S), background: 'var(--c-s)' }} />
        <i style={{ width: p(shown), background: 'var(--c-i)' }} />
        <i style={{ width: p(r.R), background: 'var(--c-r)' }} />
        <i style={{ width: p(r.V), background: 'var(--c-v)' }} />
        <i style={{ width: p(r.D), background: 'var(--c-d)' }} />
      </div>
      <div className="legend">
        <span style={{ '--c': 'var(--c-s)' }}>未感染</span><span style={{ '--c': 'var(--c-i)' }}>感染</span>
        <span style={{ '--c': 'var(--c-r)' }}>回復</span><span style={{ '--c': 'var(--c-v)' }}>接種</span><span style={{ '--c': 'var(--c-d)' }}>死亡</span>
      </div>
      <div className="help-section">
        <span>地域情報について</span>
        <HelpButton
          title="地域情報の見方"
          detail={
          '地域を選択すると、その地域の人口・気候・豊かさ・生存者・感染者・死者を確認できます。\n\n感染者数は現在感染している人の数です。世界を救う側では、検査・診断の進み具合によって表示される感染者数が実際より少なくなる場合があります。\n\n下の色付きのバーは、未感染・感染・回復・接種・死亡の人口割合を表しています。'
        }
        onHelp={onHelp}
      />
    </div>
      <dl className="kv num">
        <Row k="検疫" v={r.q ? Math.round(r.q * 100) + '%抑制' : 'なし'} />
        <Row k="国境" v={r.closed ? '封鎖中' : '開放'} />
        {res && <Row k="病院" v={r.hosp + ' / 3'} />}
      </dl>

      {res && (
        <>
          <div className="grp-head">
            <span className="grp">この地域の対策</span>
            <HelpButton
              title="地域の対策について"
              detail={
                '地域ごとに感染拡大を防ぐための対策を実施できます。\n\n外出制限：人の移動を抑えて感染を防ぎます。ただし経済や社会の信頼に悪影響があります。\n\n検査の拡大：感染者を発見しやすくなり、感染状況を正確に把握できます。\n\nマスク・衛生：感染を少し抑制します。\n\nワクチン接種：ワクチンが完成すると、未感染者に免疫を付与できます。\n\n検疫：地域に入る人や物を調べ、感染の流入を抑えます。\n\n医療体制：死亡率を下げ、治療法の効果を高めます。\n\n国境封鎖：地域間の往来を制限しますが、経済に悪影響があります。'
              }
              onHelp={onHelp}
            />
          </div>
          <PolicyRow name="外出制限" note={ban('lock') ? 'この時代にはない' : '感染を抑えるが、経済と信頼を削る'}>
            <Steps value={r.lock} disabled={ban('lock')} onPick={(v) => { setLock(G, i, v); onChange(); }} />
          </PolicyRow>
          <PolicyRow name="検査の拡大" note={ban('test') ? 'この時代にはない' : '感染者の把握率が上がる'}>
            <Steps value={r.test} max={2} labels={['なし', '拡大', '徹底']} disabled={ban('test')} onPick={(v) => { setTest(G, i, v); onChange(); }} />
          </PolicyRow>
          <PolicyRow name="マスク・衛生" note={ban('mask') ? 'この時代にはない' : '感染を少し抑える'}>
            <Steps value={r.mask ? 1 : 0} max={1} labels={['なし', '実施']} disabled={ban('mask')} onPick={() => { toggleMask(G, i); onChange(); }} />
          </PolicyRow>
          <PolicyRow name="ワクチン接種" note={ban('vacc') ? 'この時代にはない' : vaccAvail(G) > 0 ? '未感染者に免疫をつける' : 'ワクチンの完成を待つ'}>
            <Steps value={r.vlvl} disabled={ban('vacc') || vaccAvail(G) <= 0} onPick={(v) => { setVacc(G, i, v); onChange(); }} />
          </PolicyRow>
          <button type="button" className="act" disabled={ban('quar') || r.q >= 0.3 || G.funds < COSTS.quar} onClick={go(quarantine, i)}>
            <span className="t" style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>検疫を強化</span><em className="num acc">{ban('quar') ? 'この時代にはない' : r.q >= 0.3 ? '実施済み' : COSTS.quar}</em></span>
            <small className="note">入る人・物を調べる。検査が進むほど強い</small>
          </button>
          <button type="button" className="act" disabled={ban('hosp') || r.hosp >= 3 || G.funds < COSTS.hosp} onClick={go(buyHosp, i)}>
            <span className="t" style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>医療体制を強化</span><em className="num acc">{ban('hosp') ? 'この時代にはない' : r.hosp >= 3 ? '最大' : COSTS.hosp}</em></span>
            <small className="note">死亡率が下がり、治療法がよく効くようになる</small>
          </button>
          <button type="button" className="act" disabled={ban('border') || (!r.closed && G.funds < COSTS.border)} onClick={go(toggleBorder, i)}>
            <span className="t" style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>{r.closed ? '国境を再開' : '国境を封鎖'}</span><em className="num acc">{ban('border') ? 'この時代にはない' : r.closed ? '0' : COSTS.border}</em></span>
            <small className="note">往来を止める。経済を削る</small>
          </button>
        </>
      )}
    </>
  );
}

function NewsPane({ G, onHelp }) {
  return (
    <>
      <div className="help-section">
        <span>ニュースの見方</span>
        <HelpButton
          title="ニュースについて"
          detail={
            'ニュースには、ゲーム内で発生した出来事が日付順に表示されます。\n\n感染拡大や死者の増加、研究の進展、変異の発生、地域の封鎖など、ゲームの状況を把握するための情報が記録されます。\n\n重要な出来事を確認し、次の行動を考える参考にしましょう。'
          }
          onHelp={onHelp}
        />
      </div>

      {!G.news.length ? (
        <p className="note">まだ何も起きていない。</p>
      ) : (
        G.news.map((n, i) => (
          <div
            key={G.news.length - i}
            className={'news ' + n.kind}
          >
            <b>第{n.day}日</b>
            <span>{n.msg}</span>
          </div>
        ))
      )}
    </>
  );
}


export default function SidePanel({ G, tab, setTab, onChange }) {
  const out = G.mode === 'out';

  // ヘルプの表示状態
  const [help, setHelp] = useState(null);

  const openHelp = (title, detail) => {
    setHelp({ title, detail });
  };

  const closeHelp = () => {
    setHelp(null);
  };

  const tabs = [
    ['evo', out ? '進化' : '研究・施策'],
    ['reg', '地域'],
    ['news', 'ニュース']
  ];

  return (
    <aside className="side">
      <nav className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
          >
            {label}
            {k === 'evo' && out && G.draft ? ' ●' : ''}
          </button>
        ))}
      </nav>

      <div id="pane">
        {tab === 'evo' && (
          out
            ? <EvoPane G={G} onChange={onChange} onHelp={openHelp} />
            : <ResearchPane G={G} onChange={onChange} onHelp={openHelp} />
        )}

        {tab === 'reg' && (
          <RegionPane G={G} onChange={onChange} onHelp={openHelp} />
        )}

        {tab === 'news' && (
          <NewsPane G={G} onHelp={openHelp} />
        )}
      </div>

      <HelpModal help={help} onClose={closeHelp} />
    </aside>
  );
}