// GENE LINK(細菌突然変異研究所)のロジック。画面に依存しない純粋な関数だけを置く。
// 親菌2つ + 接合部 + 遺伝子線 から、突然変異個体の能力値を計算する。
//
// 遺伝子線には3つの種類がある。どの線を、どうつなぐかで、能力が決まる。
//   A線(攻撃) → 脅威度   B線(防御) → 環境耐性   C線(変異) → 希少度
//  ・線そのもの:   1本ごとに、その線の能力 +2
//  ・つなぎ方:     同じ種類の線が1つの接合部に集まる(共鳴) / 2種類が集まる(混成) / 3種類が集まる(三位一体)
//  ・できた図形:   閉じた輪の大きさで、三角形=環境耐性、四角形=希少度、五角形以上=脅威度

export const MAX_JUNCTIONS = 5;
export const MAX_LINES = 12;
export const MAX_DEGREE = 4;

// 設計エリア(SVG の viewBox)
export const CANVAS_W = 800;
export const CANVAS_H = 590;

export const INITIAL_BACTERIA = [
  { id: 'b1', name: '紅熱菌', threat: 42, rarity: 25, resistance: 34, color: '#ff6677', generation: 0 },
  { id: 'b2', name: '蒼殻菌', threat: 24, rarity: 38, resistance: 62, color: '#5ecbff', generation: 0 },
  { id: 'b3', name: '緑晶菌', threat: 28, rarity: 51, resistance: 46, color: '#67ffaf', generation: 0 },
  { id: 'b4', name: '紫電菌', threat: 58, rarity: 44, resistance: 20, color: '#c985ff', generation: 0 },
  { id: 'b5', name: '黄砂菌', threat: 31, rarity: 22, resistance: 71, color: '#ffe469', generation: 0 },
];

/* 固有特性。fx はゲームに持ち込んだときの能力への補正 */
const QUIRKS = [
  { name: '発光体質', desc: '拡散しやすいが目立つ', fx: { route: 0.12, aware: 0.2 } },
  { name: '夜行性', desc: '見つかりにくい', fx: { aware: -0.25 } },
  { name: '氷結適応', desc: '寒い地域に強いが暑さに弱い', fx: { c: 0.5, h: -0.2 } },
  { name: '灼熱適応', desc: '暑い地域に強いが寒さに弱い', fx: { h: 0.5, c: -0.2 } },
  { name: '好湿性', desc: '多湿な地域で爆発的に増える', fx: { w: 0.5 } },
  { name: '渡り胞子', desc: '国境を越えるが増殖は遅い', fx: { sneak0: 0.4, route: 0.15, inf: -0.008 } },
  { name: '暴食', desc: '感染力が高いが気づかれやすい', fx: { inf: 0.018, aware: 0.25 } },
  { name: '虚弱体質', desc: '弱々しいので警戒されない', fx: { inf: -0.012, aware: -0.35 } },
];
const SHAPE_QUIRKS = {
  loop: { name: '環状ゲノム', desc: '感染者が回復しにくい', fx: { rec: -0.008 } },
  hub: { name: '中枢遺伝子', desc: '拡散ルートが増える', fx: { route: 0.15 } },
  skew: { name: '偏った進化', desc: '薬が効きにくい', fx: { res0: 0.25 } },
};
const TYPE_QUIRKS = {
  A: { name: '攻撃線の極み', desc: '攻撃線が重なって、感染力が強まった', fx: { inf: 0.012 } },
  B: { name: '防御線の極み', desc: '防御線が重なって、薬が効きにくい', fx: { res0: 0.2 } },
  C: { name: '変異線の極み', desc: '変異線が重なって、見つかりにくい', fx: { aware: -0.2 } },
};

const MUTANT_COLORS = ['#78ffbd', '#ffd65e', '#ff7da9', '#8ae2ff', '#d398ff'];

export const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));

/** 設計図の初期状態:左に親菌A・B、右に突然変異個体(どれも固定) */
export const initialNodes = () => [
  { id: 'parentA', type: 'bacteria', role: 'parentA', x: 95, y: 180, fixed: true },
  { id: 'parentB', type: 'bacteria', role: 'parentB', x: 95, y: 420, fixed: true },
  { id: 'output', type: 'bacteria', role: 'output', x: 705, y: 295, fixed: true },
];

export const degreeOf = (edges, nodeId) => edges.filter((e) => e.a === nodeId || e.b === nodeId).length;
export const junctionCount = (nodes) => nodes.filter((n) => n.type === 'junction').length;

/**
 * 2点をつなげるか調べる。つなげないときは理由の文字列、つなげるときは null を返す。
 */
export function connectError(nodes, edges, a, b) {
  if (edges.length >= MAX_LINES) return '使用できる遺伝子線が不足しています。';
  if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return 'その2点はすでに接続されています。';
  for (const id of [a, b]) {
    const node = nodes.find((n) => n.id === id);
    if (node?.type === 'junction' && degreeOf(edges, id) >= MAX_DEGREE) return 'この接合部には4本までしか接続できません。';
  }
  return null;
}

function adjacencyOf(nodes, edges) {
  const adjacency = new Map();
  nodes.forEach((n) => adjacency.set(n.id, []));
  edges.forEach((e) => {
    adjacency.get(e.a)?.push(e.b);
    adjacency.get(e.b)?.push(e.a);
  });
  return adjacency;
}

/** start から goal までの最短の線の本数。つながっていなければ -1 */
export function shortestPath(nodes, edges, start, goal) {
  const adjacency = adjacencyOf(nodes, edges);
  const visited = new Set([start]);
  const queue = [{ id: start, distance: 0 }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.id === goal) return cur.distance;
    for (const next of adjacency.get(cur.id) || []) {
      if (!visited.has(next)) { visited.add(next); queue.push({ id: next, distance: cur.distance + 1 }); }
    }
  }
  return -1;
}

/** 設計図のループ(閉じた輪)の数 = 線 - 点 + 連結成分 */
export function cycleCount(nodes, edges) {
  const connected = new Set();
  edges.forEach((e) => { connected.add(e.a); connected.add(e.b); });
  if (!connected.size) return 0;
  const adjacency = adjacencyOf(nodes, edges);
  const visited = new Set();
  let components = 0;
  for (const id of connected) {
    if (visited.has(id)) continue;
    components++;
    const stack = [id];
    visited.add(id);
    while (stack.length) {
      const cur = stack.pop();
      for (const next of adjacency.get(cur) || []) {
        if (connected.has(next) && !visited.has(next)) { visited.add(next); stack.push(next); }
      }
    }
  }
  return Math.max(0, edges.length - connected.size + components);
}

export function getRank(score) {
  if (score >= 105) return 'SS';
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  if (score >= 45) return 'C';
  if (score >= 30) return 'D';
  return 'F';
}

export const LINE_TYPES = {
  A: { id: 'A', name: '攻撃', stat: 'threat', label: '脅威度', color: '#ff6a5c' },
  B: { id: 'B', name: '防御', stat: 'resistance', label: '環境耐性', color: '#5ecbff' },
  C: { id: 'C', name: '変異', stat: 'rarity', label: '希少度', color: '#8be26a' },
};
export const LINE_ORDER = ['A', 'B', 'C'];
export const typeOf = (e) => (LINE_TYPES[e.t] ? e.t : 'A');
const LINE_BASE = 2;
const STAT_LABEL = { threat: '脅威度', rarity: '希少度', resistance: '環境耐性', complexity: '構造複雑度' };

/** 閉じた輪(単純な閉路)をすべて数える。各輪は、線の番号の配列 */
export function enumerateCycles(nodes, edges) {
  const adj = new Map();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e, i) => { adj.get(e.a)?.push({ to: e.b, i }); adj.get(e.b)?.push({ to: e.a, i }); });
  const order = new Map(nodes.map((n, k) => [n.id, k]));
  const found = new Map();
  const dfs = (start, cur, visited, path) => {
    for (const { to, i } of adj.get(cur) || []) {
      if (path.includes(i)) continue;
      if (to === start && path.length >= 2) {
        const key = [...path, i].sort((x, y) => x - y).join(',');
        if (!found.has(key)) found.set(key, [...path, i]);
        continue;
      }
      if (visited.has(to) || order.get(to) < order.get(start)) continue;
      visited.add(to); path.push(i);
      dfs(start, to, visited, path);
      path.pop(); visited.delete(to);
    }
  };
  for (const n of nodes) dfs(n.id, n.id, new Set([n.id]), []);
  return [...found.values()];
}

/**
 * 設計図(線の種類・つなぎ方・図形)を読み取る。
 * bonus は4つの能力への加算、effects は画面に出す説明の一覧、shapes は輪の数。
 */
export function analyzeDesign(nodes, edges) {
  const bonus = { threat: 0, rarity: 0, resistance: 0, complexity: 0 };
  const effects = [];
  const add = (stat, v) => { bonus[stat] += v; };
  const counts = { A: 0, B: 0, C: 0 };
  for (const e of edges) { counts[typeOf(e)]++; add(LINE_TYPES[typeOf(e)].stat, LINE_BASE); }

  // つなぎ方:接合部ごとに、集まった線の種類を見る
  let resonance = 0, hybrid = 0, trinity = 0;
  for (const n of nodes.filter((x) => x.type === 'junction')) {
    const at = edges.filter((e) => e.a === n.id || e.b === n.id).map(typeOf);
    if (at.length < 2) continue;
    const c = { A: 0, B: 0, C: 0 };
    at.forEach((t) => c[t]++);
    const kinds = LINE_ORDER.filter((t) => c[t] > 0).length;
    if (kinds === 3) { trinity++; LINE_ORDER.forEach((t) => add(LINE_TYPES[t].stat, 4)); add('complexity', 4); }
    else if (kinds === 2) { hybrid++; add('complexity', 2); }
    for (const t of LINE_ORDER) if (c[t] >= 2) { resonance++; add(LINE_TYPES[t].stat, 2 * (c[t] - 1)); }
  }
  if (resonance) effects.push({ id: 'resonance', name: '共鳴', n: resonance, text: '同じ種類の線が、1つの接合部に2本以上集まる。その能力 +2(2本目から1本ごと)' });
  if (hybrid) effects.push({ id: 'hybrid', name: '混成', n: hybrid, text: '2種類の線が、1つの接合部に集まる。構造複雑度 +2' });
  if (trinity) effects.push({ id: 'trinity', name: '三位一体', n: trinity, text: 'A・B・Cの線が、1つの接合部に集まる。脅威度・環境耐性・希少度 +4、構造複雑度 +4' });

  // できた図形:閉じた輪の大きさ(同じ大きさは、2つまで数える)
  const cycles = enumerateCycles(nodes, edges);
  const bySize = { tri: [], sq: [], pent: [] };
  for (const cyc of cycles) bySize[cyc.length === 3 ? 'tri' : cyc.length === 4 ? 'sq' : 'pent'].push(cyc);
  const SHAPE = { tri: ['三角形', 'resistance'], sq: ['四角形', 'rarity'], pent: ['五角形以上', 'threat'] };
  const shapes = { tri: 0, sq: 0, pent: 0 };
  let pure = 0, rainbow = 0;
  for (const key of Object.keys(bySize)) {
    for (const cyc of bySize[key].slice(0, 2)) {
      shapes[key]++;
      add(SHAPE[key][1], 6); add('complexity', 2 + cyc.length);
      const ts = new Set(cyc.map((i) => typeOf(edges[i])));
      if (ts.size === 1) { pure++; add(LINE_TYPES[[...ts][0]].stat, 4); }
      if (ts.size === 3) { rainbow++; LINE_ORDER.forEach((t) => add(LINE_TYPES[t].stat, 2)); }
    }
    if (shapes[key]) effects.push({ id: key, name: SHAPE[key][0], n: shapes[key], text: `閉じた輪。${STAT_LABEL[SHAPE[key][1]]} +6、構造複雑度 +${key === 'tri' ? 5 : key === 'sq' ? 6 : '7以上'}(同じ大きさは2つまで)` });
  }
  if (pure) effects.push({ id: 'pure', name: '単色の輪', n: pure, text: '1種類の線だけでできた輪。その能力 +4' });
  if (rainbow) effects.push({ id: 'rainbow', name: '三色の輪', n: rainbow, text: 'A・B・Cの線がすべて入った輪。3つの能力 +2' });

  const figMaster = shapes.tri > 0 && shapes.sq > 0 && shapes.pent > 0;
  const recipe = LINE_ORDER.filter((t) => counts[t]).map((t) => t + counts[t]).join(' ')
    + (shapes.tri || shapes.sq || shapes.pent ? ' / ' + [shapes.tri && '三角' + shapes.tri, shapes.sq && '四角' + shapes.sq, shapes.pent && '五角' + shapes.pent].filter(Boolean).join(' ') : '');
  return { counts, bonus, effects, shapes, figMaster, recipe };
}

/** 設計図から、脅威度・希少度・環境耐性・構造複雑度・総合評価を計算する */
export function calculateStats(parentA, parentB, nodes, edges) {
  const design = analyzeDesign(nodes, edges);
  const bonus = Object.fromEntries(Object.entries(design.bonus).map(([k, v]) => [k, v * 0.65])); // 設計の効果は、少し控えめに効かせる
  const junctions = junctionCount(nodes);
  const lineCount = edges.length;
  const cycles = cycleCount(nodes, edges);
  const branchCount = nodes.filter((n) => n.type === 'junction')
    .reduce((total, n) => total + Math.max(0, degreeOf(edges, n.id) - 2), 0);

  const lenA = shortestPath(nodes, edges, 'parentA', 'output');
  const lenB = shortestPath(nodes, edges, 'parentB', 'output');
  const connectedA = lenA >= 0, connectedB = lenB >= 0;
  const pathA = connectedA ? lenA : 0, pathB = connectedB ? lenB : 0;
  const valid = connectedA && connectedB;

  const structureBonus = (lineCount * 2.3 + junctions * 3.5 + branchCount * 5 + cycles * 10 + (valid ? 8 : 0)) * 0.2;
  const complexity = clamp(lineCount * 2 + junctions * 4 + branchCount * 3 + Math.max(0, pathA + pathB - 4) * 3 + bonus.complexity);
  const threat = clamp((parentA.threat + parentB.threat) / 2 + structureBonus * 0.56 + bonus.threat);
  const rarity = clamp((parentA.rarity + parentB.rarity) / 2 + structureBonus * 0.65 + Math.abs(pathA - pathB) + bonus.rarity);
  const resistance = clamp((parentA.resistance + parentB.resistance) / 2 + structureBonus * 0.48 + Math.min(pathA, pathB) + bonus.resistance);
  const total = valid
    ? Math.round(threat * 0.34 + rarity * 0.31 + resistance * 0.35 + complexity * 0.25)
    : Math.round((threat + rarity + resistance) / 6);

  const spread = Math.round(4 + complexity * 0.2); // 生成時に各能力がぶれる幅
  return { threat, rarity, resistance, complexity, spread, total, valid, connectedA, connectedB, junctionCount: junctions, lineCount, cycleCount: cycles, branchCount, pathA, pathB, design };
}

/** 突然変異個体をつくる(名前は両親の頭文字と末尾から) */
export function makeMutant(parentA, parentB, stats, serial) {
  const a = parentA.name.replace('菌', ''), b = parentB.name.replace('菌', '');
  const roll = () => Math.round((Math.random() * 2 - 1) * stats.spread);
  const threat = clamp(stats.threat + roll()), rarity = clamp(stats.rarity + roll()), resistance = clamp(stats.resistance + roll());
  const drift = (threat - stats.threat) * 0.34 + (rarity - stats.rarity) * 0.31 + (resistance - stats.resistance) * 0.35;

  // 固有特性: くじ引きで1つ + 設計図の形から1つ + 同じ種類の線が4本以上あれば1つ
  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
  const quirks = [pickOne(QUIRKS)];
  const shapes = [
    stats.cycleCount > 0 && SHAPE_QUIRKS.loop,
    stats.branchCount >= 2 && SHAPE_QUIRKS.hub,
    Math.abs(stats.pathA - stats.pathB) >= 2 && SHAPE_QUIRKS.skew,
  ].filter(Boolean);
  if (shapes.length) quirks.push(pickOne(shapes));
  const { counts } = stats.design;
  const top = LINE_ORDER.reduce((a, t) => (counts[t] > counts[a] ? t : a), 'A');
  if (counts[top] >= 4) quirks.push(TYPE_QUIRKS[top]);

  return {
    id: 'mutant_' + Date.now() + '_' + serial,
    name: a.charAt(0) + b.charAt(b.length - 1) + '変異菌-' + String(serial).padStart(2, '0'),
    threat, rarity, resistance, complexity: stats.complexity, quirks,
    color: MUTANT_COLORS[serial % MUTANT_COLORS.length],
    generation: Math.max(parentA.generation, parentB.generation) + 1,
    score: Math.round(stats.total + drift), recipe: stats.design.recipe,
  };
}

/** コレクションの一覧に出す、3能力の平均点 */
export const averageScore = (g) => Math.round((g.threat + g.rarity + g.resistance) / 3);
