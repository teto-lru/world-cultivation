import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CANVAS_H, CANVAS_W, INITIAL_BACTERIA, LINE_ORDER, LINE_TYPES, MAX_DEGREE, MAX_JUNCTIONS, MAX_LINES,
  averageScore, calculateStats, connectError, degreeOf, getRank, initialNodes, junctionCount, makeMutant, typeOf,
} from './geneLink.js';
import DesignGuide from './DesignGuide.jsx';
import Coach, { useCoach } from '../components/Coach.jsx';
import { LAB_STEPS } from '../game/tutorial.js';
import { ACHIEVEMENTS, getProfile, orgName, recordLab, setProfile } from '../data/progress.js';
import './lab.css';

const STORAGE_MUTANTS = 'geneLinkMutants';
const STORAGE_BEST = 'geneLinkBest';

/* localStorage は使えない環境もあるので、必ず try/catch する */
const load = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 保存できなくても遊べる */ } };

const loadCollection = () => {
  const mutants = load(STORAGE_MUTANTS, []);
  return [...INITIAL_BACTERIA, ...(Array.isArray(mutants) ? mutants : [])];
};

function Preview({ germ }) {
  if (!germ) return null;
  return (
    <div className="bacteria-preview">
      <div><span className="germ-icon" style={{ color: germ.color }} /><strong>{germ.name}</strong></div>
      <div className="small-stats">
        <span>脅威 {germ.threat}</span><span>希少 {germ.rarity}</span>
        <span>耐性 {germ.resistance}</span><span>世代 {germ.generation}</span>
      </div>
      {germ.recipe && <code className="seq-mini">{germ.recipe}</code>}
    </div>
  );
}

function Quirks({ germ }) {
  if (!germ.quirks?.length) return null;
  return (
    <ul className="tip-list quirks">
      {germ.quirks.map((q, i) => <li key={i} tabIndex={0} data-tip={q.desc}>{q.name}</li>)}
    </ul>
  );
}

function StatRow({ label, value, cls }) {
  return (
    <div className="stat-row">
      <div className="stat-head"><span>{label}</span><b>{value}</b></div>
      <div className="stat-bar"><div className={'stat-fill ' + cls} style={{ width: value + '%' }} /></div>
    </div>
  );
}

/** 作った菌をゲームで使うための設定(名前・遊び方・目標) */
function StartDialog({ mutant, story, onCancel, onStart }) {
  const [name, setName] = useState(mutant.name);
  const [mode, setMode] = useState('out');
  const [goal, setGoal] = useState('kill');
  const fixed = !!story; // ストーリーは遊び方と目標が決まっている
  const m = fixed ? 'out' : mode, g = fixed ? 'dom' : goal;
  return (
    <div className="modal open" role="dialog" aria-modal="true" aria-labelledby="startTitle">
      <div className="modal-card start-card">
        <h2 id="startTitle">ゲームを始める</h2>
        <div className="mutant-visual" style={{ color: mutant.color }} />
        <label className="start-field">名前
          <input maxLength={12} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {fixed ? (
          <p className="help">{story.label}「{story.title}」: 菌を広めて、人類に大きな犠牲を出さず世界に定着させる。</p>
        ) : (
          <>
            <fieldset className="start-field">
              <legend>遊び方</legend>
              <label><input type="radio" name="mode" checked={mode === 'out'} onChange={() => setMode('out')} />菌を広めて世界を変える</label>
              <label><input type="radio" name="mode" checked={mode === 'res'} onChange={() => setMode('res')} />世界を救う(この菌を敵として迎え撃つ)</label>
            </fieldset>
            <fieldset className="start-field">
              <legend>目標</legend>
              <label><input type="radio" name="goal" checked={goal === 'kill'} onChange={() => setGoal('kill')} />人類を滅ぼす</label>
              <label><input type="radio" name="goal" checked={goal === 'dom'} onChange={() => setGoal('dom')} />死者を出さず世界を覆う</label>
            </fieldset>
          </>
        )}
        <div className="modal-actions">
          <button type="button" onClick={onCancel}>戻る</button>
          <button type="button" className="primary" onClick={() => onStart({ mutant, name: name.trim() || mutant.name, mode: m, goal: g })}>この菌でスタート</button>
        </div>
      </div>
    </div>
  );
}

/**
 * GENE LINK(細菌突然変異研究所)。オリジナル菌をつくる専用ページ。
 * 親菌を2つ選び、接合部を置いて遺伝子線でつなぎ、突然変異個体を生成する。
 * つくった菌は「この菌でスタート」でゲームに持ち込む。
 */
export default function GeneLab({ story = null, onBack, onStart, coach: coachProp = false, onCoachDone }) {
  const [collection, setCollection] = useState(loadCollection);
  const [selA, setSelA] = useState('b1');
  const [selB, setSelB] = useState('b2');
  const [parents, setParents] = useState({ a: 'b1', b: 'b2' });
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState([]);
  const [history, setHistory] = useState([]);
  const [mode, setMode] = useState('none'); // none | place | connect
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, setPending] = useState(null);
  const [startFor, setStartFor] = useState(null);
  const [best, setBest] = useState(() => Number(load(STORAGE_BEST, 0)) || 0);
  const [lineType, setLineType] = useState('A'); // いま引く線の種類
  const [toasts, setToasts] = useState([]);

  const svgRef = useRef(null);
  const drag = useRef(null);
  const counters = useRef({ node: 0, mutant: load(STORAGE_MUTANTS, []).length + 1 });

  const find = (id) => collection.find((b) => b.id === id);
  const parentA = find(parents.a), parentB = find(parents.b);
  const stats = useMemo(() => calculateStats(parentA, parentB, nodes, edges), [parentA, parentB, nodes, edges]);
  const junctions = junctionCount(nodes);

  // 練習(チュートリアル)
  const [coachOn, setCoachOn] = useState(coachProp);
  const coach = useCoach(LAB_STEPS, { nodes, edges, stats, pending, collection }, coachOn);
  const closeCoach = () => { setCoachOn(false); onCoachDone?.(); };
  // 練習は、生成できたところで終わり(コレクションには追加しない)
  useEffect(() => { if (coachOn && coach.finished && pending) setPending(null); });


  // ページ専用の背景(ゲーム本体の背景と切り替える)
  useEffect(() => {
    document.body.classList.add('on-lab');
    return () => document.body.classList.remove('on-lab');
  }, []);

  const pushHistory = (n = nodes, e = edges) => setHistory((h) => [...h.slice(-29), { nodes: n, edges: e }]);
  const say = (msg) => { setNotice(msg); setConfirmReset(false); };

  const resetGraph = () => {
    setNodes(initialNodes()); setEdges([]); setHistory([]); setMode('none'); setSelected(null); setNotice(''); setConfirmReset(false);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setNodes(prev.nodes); setEdges(prev.edges); setSelected(null);
  };

  // Esc: モード解除 / Ctrl+Z: 1つ戻す
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setMode('none'); setSelected(null); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest?.('input, select, textarea, .modal')) { e.preventDefault(); undo(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const toSvg = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) * CANVAS_W / r.width, (e.clientY - r.top) * CANVAS_H / r.height];
  };
  const clampTo = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const addJunction = (x, y) => {
    if (junctions >= MAX_JUNCTIONS) { say('使用できる接合部が不足しています。'); return; }
    pushHistory();
    counters.current.node += 1;
    setNodes((ns) => [...ns, { id: 'junction_' + counters.current.node, type: 'junction', x: clampTo(Math.round(x), 35, 765), y: clampTo(Math.round(y), 55, 555), fixed: false }]);
    setMode('none'); setNotice('');
  };

  const clickNode = (nodeId) => {
    if (mode !== 'connect') return;
    if (!selected) { setSelected(nodeId); return; }
    if (selected === nodeId) { setSelected(null); return; }
    const err = connectError(nodes, edges, selected, nodeId);
    if (err) say(err);
    else {
      pushHistory();
      setEdges((es) => [...es, { id: 'edge_' + Date.now() + '_' + Math.random(), a: selected, b: nodeId, t: lineType }]);
      setNotice('');
    }
    setSelected(null);
  };

  // 接合部のドラッグ移動
  const nodeDown = (e, node) => {
    if (node.fixed || mode !== 'none') return;
    e.preventDefault();
    const [x, y] = toSvg(e);
    drag.current = { id: node.id, sx: x, sy: y, ox: node.x, oy: node.y, moved: false, saved: false, snap: { nodes, edges } };
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const svgMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = toSvg(e), dx = x - d.sx, dy = y - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (!d.moved) return;
    if (!d.saved) { pushHistory(d.snap.nodes, d.snap.edges); d.saved = true; }
    setNodes((ns) => ns.map((n) => (n.id === d.id ? { ...n, x: clampTo(Math.round(d.ox + dx), 35, 765), y: clampTo(Math.round(d.oy + dy), 55, 555) } : n)));
  };
  const svgUp = () => { drag.current = null; };
  // 線をクリックすると、A → B → C の順に種類が変わる
  const cycleLine = (id) => {
    if (mode !== 'none') return;
    pushHistory();
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, t: LINE_ORDER[(LINE_ORDER.indexOf(typeOf(e)) + 1) % LINE_ORDER.length] } : e)));
  };
  const svgClick = (e) => {
    if (mode !== 'place') return;
    const [x, y] = toSvg(e);
    addJunction(x, y);
  };

  const applyParents = () => {
    if (selA === selB) { say('異なる2種類の菌を選択してください。'); return; }
    setParents({ a: selA, b: selB });
    resetGraph();
  };

  const synthesize = () => {
    if (!stats.valid) return;
    const mutant = { ...makeMutant(parentA, parentB, stats, counters.current.mutant), figMaster: stats.design.figMaster };
    setPending(mutant);
  };

  const register = (thenStart) => {
    if (!pending) return;
    const { figMaster, ...mutant } = pending;
    counters.current.mutant += 1;
    const next = [...collection, mutant];
    setCollection(next);
    save(STORAGE_MUTANTS, next.filter((b) => b.generation > 0));
    if (mutant.score > best) { setBest(mutant.score); save(STORAGE_BEST, mutant.score); }
    // 実績・解放の記録
    const r = recordLab(getProfile(), { score: mutant.score, figMaster: !!figMaster });
    setProfile(r.profile);
    const msgs = [...r.newAchievements.map((id) => '実績「' + ACHIEVEMENTS.find((a) => a.id === id).name + '」を獲得'), ...r.newOrgs.map((id) => '「' + orgName(id) + '」が解放された')];
    if (msgs.length) { setToasts(msgs); setTimeout(() => setToasts([]), 7000); }
    setSelA(mutant.id); setSelB(parents.a);
    setPending(null);
    if (thenStart) setStartFor(mutant);
  };

  const missing = [!stats.connectedA && '親菌A', !stats.connectedB && '親菌B'].filter(Boolean);
  const nodeLabel = (n) => (n.role === 'output' ? '突然変異個体' : n.role === 'parentA' ? parentA.name : parentB.name);

  return (
    <div className="gene-lab">
      <div className="app">
        <header>
          <div className="title">
            <button type="button" className="back-btn" onClick={onBack}>← 戻る</button>
            <h1>GENE LINK</h1>
            <p>細菌突然変異研究所 — オリジナル菌をつくる</p>
          </div>
          <div className="best-score">最高評価<strong>{best}</strong></div>
        </header>

        {story && (
          <div className="lab-story">
            <b>{story.label} — {story.title}</b>
            <span>{story.briefing}</span>
            <span>まず自分の菌をつくろう。完成したら、コレクションの「この菌でスタート」から始められる。</span>
          </div>
        )}

        <main className="layout">
          <section className="panel">
            <h2>親菌の選択</h2>
            {[['A', selA, setSelA], ['B', selB, setSelB]].map(([label, value, set]) => (
              <div className="parent-box" key={label}>
                <label htmlFor={'parent' + label}>親菌 {label}</label>
                <select id={'parent' + label} value={value} onChange={(e) => set(e.target.value)}>
                  {collection.map((b) => <option key={b.id} value={b.id}>{b.name}({b.generation ? ' 第' + b.generation + '世代' : ' 初期菌'})</option>)}
                </select>
                <Preview germ={find(value)} />
              </div>
            ))}
            <button type="button" className="primary" style={{ width: '100%' }} onClick={applyParents}>選択した親菌を設計に反映</button>
            <p className="help">作成済みの突然変異個体も、次の親菌として使用できます。親菌を変更すると設計図はリセットされます。</p>
          </section>

          <section className="panel editor-panel">
            <div className="toolbar">
              <button type="button" className={mode === 'place' ? 'active' : ''} onClick={() => { setMode(mode === 'place' ? 'none' : 'place'); setSelected(null); }}>接合部を配置</button>
              {LINE_ORDER.map((t) => (
                <button key={t} type="button" className={'line-btn t-' + t + (mode === 'connect' && lineType === t ? ' active' : '')}
                  onClick={() => { if (mode === 'connect' && lineType === t) setMode('none'); else { setLineType(t); setMode('connect'); } setSelected(null); }}>
                  {t}線 {LINE_TYPES[t].name}<small>{LINE_TYPES[t].label}</small>
                </button>
              ))}
              <button type="button" onClick={undo} disabled={!history.length}>1つ戻す</button>
              <button type="button" className="danger" onClick={() => { if (edges.length || junctions) setConfirmReset(true); else resetGraph(); }}>設計リセット</button>
              <div className="resource">接合部 {junctions}/{MAX_JUNCTIONS} ／ 遺伝子線 {edges.length}/{MAX_LINES}</div>
            </div>

            <div className="editor-wrap">
              <div className="editor-label">黄色枠内がプレイヤーの設計エリアです</div>
              <svg id="geneCanvas" ref={svgRef} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} role="img" aria-label="遺伝子の設計図"
                onPointerMove={svgMove} onPointerUp={svgUp} onPointerCancel={svgUp} onClick={svgClick}>
                <defs>
                  <radialGradient id="junctionGradient"><stop offset="0%" stopColor="#f5ffff" /><stop offset="40%" stopColor="#65dfff" /><stop offset="100%" stopColor="#174e62" /></radialGradient>
                  <radialGradient id="outputGradient"><stop offset="0%" stopColor="#e6fff3" /><stop offset="45%" stopColor="#65ffb0" /><stop offset="100%" stopColor="#12633e" /></radialGradient>
                </defs>
                {edges.map((e) => {
                  const a = nodes.find((n) => n.id === e.a), b = nodes.find((n) => n.id === e.b);
                  if (!a || !b) return null;
                  const t = typeOf(e), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
                  return (
                    <g key={e.id} className={'edge t-' + t} onClick={(ev) => { ev.stopPropagation(); cycleLine(e.id); }}>
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="gene-line-bg" />
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="gene-line" style={{ stroke: LINE_TYPES[t].color }} />
                      <circle cx={mx} cy={my} r="11" className="edge-tag" style={{ stroke: LINE_TYPES[t].color }} />
                      <text x={mx} y={my + 4} className="edge-letter" style={{ fill: LINE_TYPES[t].color }}>{t}</text>
                    </g>
                  );
                })}
                {nodes.map((n) => {
                  const sel = selected === n.id;
                  const common = {
                    className: 'node' + (sel ? ' selected' : ''), 'data-id': n.id,
                    onPointerDown: (e) => nodeDown(e, n),
                    onClick: (e) => { e.stopPropagation(); if (!drag.current?.moved) clickNode(n.id); },
                  };
                  if (n.type === 'junction') {
                    return (
                      <g key={n.id} {...common}>
                        <circle cx={n.x} cy={n.y} r="22" fill="url(#junctionGradient)" stroke="#a8f1ff" strokeWidth="3" />
                        <text x={n.x} y={n.y + 4} className="node-label">{degreeOf(edges, n.id)}/{MAX_DEGREE}</text>
                      </g>
                    );
                  }
                  const germ = n.role === 'parentA' ? parentA : n.role === 'parentB' ? parentB : null;
                  const color = germ ? germ.color : '#66ffb2';
                  return (
                    <g key={n.id} {...common} style={{ color }}>
                      <ellipse cx={n.x} cy={n.y} rx="61" ry="45" fill={n.role === 'output' ? 'url(#outputGradient)' : '#0e2730'} stroke={color} strokeWidth="4" />
                      <circle cx={n.x} cy={n.y - 8} r="13" fill="none" stroke={color} strokeWidth="2.5" opacity=".9" /><circle cx={n.x - 3} cy={n.y - 10} r="4.5" fill={color} opacity=".85" />
                      <text x={n.x} y={n.y + 22} className="node-sub">{nodeLabel(n)}</text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="notice" role="status" aria-live="polite">
              {confirmReset ? (
                <>現在の設計をすべてリセットしますか？
                  <button type="button" className="danger" onClick={resetGraph}>リセットする</button>
                  <button type="button" onClick={() => setConfirmReset(false)}>やめる</button></>
              ) : notice}
            </div>
            <p className="help">
              ① 接合部を配置　② A・B・C線のどれかを選ぶ　③ つなぎたい2つのノードを順番にクリック。<br />
              線をクリックすると種類が変わる。接合部はドラッグで移動できる。各接合部に接続できる線は最大4本。
            </p>
          </section>

          <aside className="panel">
            <h2>予測ステータス</h2>
            <StatRow label="脅威度" value={stats.threat} cls="threat" />
            <StatRow label="希少度" value={stats.rarity} cls="rarity" />
            <StatRow label="環境耐性" value={stats.resistance} cls="resistance" />
            <StatRow label="構造複雑度" value={stats.complexity} cls="complexity" />
            <p className="help">生成すると各能力は予測から ±{stats.spread} ぶれ、固有特性が付きます。</p>
            <div className="score-box">総合評価<strong>{stats.total}</strong><span>RANK {getRank(stats.total)}</span></div>
            <div id="validation" className={stats.valid ? 'ok' : 'error'}>
              {stats.valid ? (
                <>遺伝子経路が成立しています。<br />分岐 {stats.branchCount} ／ ループ {stats.cycleCount} ／ 経路長 {stats.pathA + stats.pathB}</>
              ) : (missing.length === 2 ? '両方の親菌を突然変異個体へ接続してください。' : <>{missing.join('と')}を突然変異個体へ接続してください。</>)}
            </div>
            <button type="button" className="primary synthesize" disabled={!stats.valid} onClick={synthesize}>突然変異個体を生成</button>
          </aside>

          <DesignGuide design={stats.design} />

          <section className="panel collection">
            <h2>菌コレクション</h2>
            <div className="collection-list">
              {collection.map((g) => (
                <div key={g.id} className={'collection-card' + (g.generation ? ' mutant' : '')}>
                  <span className="card-score">{averageScore(g)}</span>
                  <div className="germ-icon big" style={{ color: g.color }} />
                  <strong>{g.name}</strong>
                  <div className="small-stats">
                    <span>脅威 {g.threat}</span><span>希少 {g.rarity}</span>
                    <span>耐性 {g.resistance}</span><span>第{g.generation}世代</span>
                  </div>
                  {g.recipe && <code className="seq-mini">{g.recipe}</code>}
                  <Quirks germ={g} />
                  {g.generation > 0 && (
                    <button type="button" className="primary card-start" onClick={() => setStartFor(g)}>この菌でスタート</button>
                  )}
                </div>
              ))}
            </div>
            {collection.every((g) => !g.generation) && (
              <p className="help">まだ突然変異個体がありません。設計を完成させて「突然変異個体を生成」しよう。</p>
            )}
          </section>
        </main>
      </div>

      {pending && (
        <div className="modal open" role="dialog" aria-modal="true" aria-labelledby="mutantName">
          <div className="modal-card">
            <h2>突然変異成功</h2>
            <div className="mutant-visual" style={{ color: pending.color }} />
            <h3 id="mutantName">{pending.name}</h3>
            {pending.recipe && <code className="seq-mini">{pending.recipe}</code>}
            {pending.figMaster && <p className="seq-master">図形の達人:三角形・四角形・五角形以上の輪をすべて入れた設計</p>}
            <div className="modal-stats">
              <div>脅威度<br /><b>{pending.threat}</b></div>
              <div>希少度<br /><b>{pending.rarity}</b></div>
              <div>環境耐性<br /><b>{pending.resistance}</b></div>
              <div>総合評価<br /><b>{pending.score} / {getRank(pending.score)}</b></div>
            </div>
            <Quirks germ={pending} />
            <div className="modal-actions">
              <button type="button" onClick={() => setPending(null)}>設計に戻る</button>
              <button type="button" onClick={() => register(false)}>コレクションに追加して続ける</button>
              <button type="button" className="primary" onClick={() => register(true)}>追加してスタート</button>
            </div>
          </div>
        </div>
      )}

      {toasts.length > 0 && (
        <div className="lab-toasts" role="status" aria-live="polite">
          {toasts.map((t) => <div key={t} className="toast">{t}</div>)}
        </div>
      )}

      {coachOn && <Coach coach={coach} kind="lab" onFinish={closeCoach} onSkip={closeCoach} />}

      {startFor && <StartDialog mutant={startFor} story={story} onCancel={() => setStartFor(null)} onStart={onStart} />}
    </div>
  );
}
