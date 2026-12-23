// ストーリーモード:実際に起きた出来事を、「もしあのとき別の決断をしていたら」で書き換える。
// 数値は史実の再現ではなくゲーム用の目安。史実の説明は、一般に知られている範囲の概略に留める。
//
//  setup    時代設定(人口の規模・研究の上限・使えない施策・暦など)。engine の BASE_CFG を上書きする
//  timeline 日数に応じて起きる判断イベント。choices のうち historic:true が「史実の選択」
//  organism その章の病原体を新しく作る関数(イベントで書き換えるため毎回作る)
//  lab:true の章は、オリジナル菌をつくってから始める
import { gen } from './organisms.js';

/** 史実の病原体を、ゲームの菌として組み立てる */
function pathogen(spec) {
  const o = {
    id: spec.id, n: spec.n, cat: '史実', col: spec.col, kind: spec.kind, goal: 'kill', target: 0.95,
    inf: spec.inf, sev: spec.sev, rec: spec.rec, route: spec.route, aware: spec.aware ?? 0.8, res0: spec.res0 || 0, sneak0: 0,
    cl: spec.cl, cure: spec.cure || '治療法', desc: spec.desc || '',
  };
  o.traits = gen(o);
  return o;
}

const pct = (rate) => (rate * 100).toFixed(rate < 0.01 ? 2 : 1) + '%';
/** 変異株などで菌の性質を変える。mul は掛け算、add は足し算 */
const alter = (G, { mul = {}, add = {} }) => { for (const [k, v] of Object.entries(mul)) G.o[k] *= v; for (const [k, v] of Object.entries(add)) G.o[k] += v; };

/* 致死性(1日あたり)。史実の死者の規模に合わせて調整した値 */
const SEV = { plague: 0.0105, flu: 0.0009, covid: 0.00009 };

/* 地域の番号(world.js の RG の並び) */
const R = { NA: 0, LA: 1, EU: 2, RU: 3, ME: 4, NAF: 5, SSA: 6, IN: 7, CN: 8, JK: 9, SEA: 10, OC: 11 };

/** 判断イベントの共通の書き方 */
const ev = (title, text, choices, history) => ({ title, text, history, choices });

/* ================================================================== 第1章 黒死病 */
const blackDeath = {
  id: 'chapter1', label: 'CHAPTER 01', title: '黒死病', subtitle: '1347年、検疫という発想がなかった世界',
  era: '1347年', mode: 'res',
  description: '1347年、黒海の港町から、船がシチリアへ向かう。治療法も、病原体の知識もない。人々にできるのは、人の動きを止めることだけだった。',
  briefing: 'あなたは、地中海沿岸の都市国家の評議員。病の正体はわからない。船と人の動きを止められるのか、人々の不安をどう鎮めるのかが、被害を分ける。',
  objective: '480日間、死亡率15%未満を維持。',
  opening: '黒海の港から来た船団が、シチリアの港に入ろうとしている。船員の多くが、すでに病に倒れていた。',
  setup: {
    popFactor: 0.058, startDate: [1347, 10, 1], funds: 150, trust: 80, econ: 100, seeds: 0, seedRegions: [R.EU], seedAmount: 0.0006,
    cap: { gen: 0, diag: 0, treat: 0, vacc: 0 }, ban: ['mask', 'test', 'vacc', 'quar', 'campaign'], resPace: 0, lossDead: 0.15, maxDay: 480, evolveRate: 0.2, season: false, noSevDrift: true, fixedLength: true, randomEvents: false,
  },
  organism: () => pathogen({ id: 'plague', n: 'ペスト菌', col: '#7a5a3a', kind: 'bact', inf: 0.115, sev: SEV.plague, rec: 0.02, route: 0.32, aware: 0.9, cl: { t: 1, c: 0.7, h: 0.8, w: 1 }, cure: '(当時は治療法なし)' }),
  progress: (G, t) => 1 - (t.D / G.pop0) / 0.15,
  endText: (win, rate) => win
    ? '史実では、人口の2〜4割が失われたとされる。この世界では、それが' + pct(rate) + 'にとどまった。人々は、検疫という考え方を30年早く手に入れた。'
    : '被害は' + pct(rate) + 'に達した。史実と同じく、この病は大陸を呑み込んだ。',
  timeline: [
    { day: 0, event: ev('メッシーナの港', '病に倒れた船員を乗せた船が、港に入ろうとしている。', [
      { label: '入港を拒み、船を沖に留める', note: '初期の感染が半分に。信頼 -4、経済 -3', run: (G) => { const r = G.regs[R.EU]; const m = r.I * 0.5; r.I -= m; r.S += m; G.trust -= 4; G.econ -= 3; return '船は沖で足止めされた。'; } },
      { label: '入港を許す', historic: true, note: '史実の選択。船員の看病に人が集まる', run: (G) => { G.regs[R.EU].seen = true; return '船は港に入り、街に病が広がり始めた。'; } },
    ], '1347年10月、シチリア島のメッシーナに黒海方面から来た船団が着き、ペストが持ち込まれたとされる。') },
    { day: 15, event: ev('「検疫」という考え方', '船と人を一定の期間、離して見張れば、病は広がりにくいのではないか。誰かがそう言い出した。', [
      { label: '港で、船と旅人を40日間待たせる', note: '検疫の施策が使えるようになる。経済 -3、信頼 -2', run: (G) => { G.cfg.ban = G.cfg.ban.filter((b) => b !== 'quar'); for (const r of G.regs) r.q = Math.max(r.q, 0.15); G.econ -= 3; G.trust -= 2; return '港で船が待たされるようになった。'; } },
      { label: '神の罰と考え、祈りを捧げる', historic: true, note: '史実の選択。信頼 +5', run: (G) => { G.trust += 5; return '人々は教会に集まり、祈った。'; } },
    ], '港で一定期間船を待たせる制度は、1377年のラグーザ(現ドゥブロヴニク)で整えられたとされる。流行から約30年後のことだ。') },
    { day: 110, event: ev('逃げ出す人々', '裕福な人々が、病を逃れて都市を離れ始めた。', [
      { label: '都市から出るのを禁じる', note: 'ヨーロッパの外出制限が強まる。信頼 -5', run: (G) => { G.regs[R.EU].lock = Math.max(G.regs[R.EU].lock, 2); G.trust -= 5; return '城門が閉ざされた。'; } },
      { label: '止めない', historic: true, note: '史実の選択。逃げた先に病が運ばれる', run: (G, H) => { for (const i of [R.RU, R.NAF, R.ME]) H.burst(G.regs[i], 0.01); return '逃げた人々とともに、病が周辺へ広がった。'; } },
    ], '多くの人が都市を離れて田舎へ逃れたことが、各地への拡大を早めたといわれる。') },
    { day: 200, event: ev('祈りの行列', '人々が救いを求め、大きな行列を計画している。', [
      { label: '行列を禁じる', note: '感染の拡大を抑えるが、信頼 -7', run: (G) => { G.trust -= 7; return '行列は取りやめになった。'; } },
      { label: '許す', historic: true, note: '史実の選択。信頼 +8、ただし人が密集する', run: (G, H) => { G.trust += 8; H.burst(G.regs[R.EU], 0.03); return '行列に多くの人が集まった。'; } },
    ], '当時、救いを求める大きな宗教行事が各地で行われた。人の密集が病を広げたとも考えられる。') },
    { day: 330, event: ev('働き手が足りない', '多くの人が亡くなり、畑も工房も人手が足りない。', [
      { label: '公庫を開いて、働き手を支える', note: '資金 -40、経済 +8', run: (G) => { G.funds = Math.max(0, G.funds - 40); G.econ += 8; return '賃金が支払われ、仕事が回り始めた。'; } },
      { label: '何もしない', historic: true, note: '史実の選択', run: () => '多くの畑が放置された。' },
    ], '人口の急減で労働力が不足し、のちに賃金や身分の仕組みが変わっていったとされる。') },
  ],
};

/* ================================================================== 第2章 スペイン風邪 */
const spanishFlu = {
  id: 'chapter2', label: 'CHAPTER 02', title: 'スペイン風邪', subtitle: '1918年、戦争のさなかの流行',
  era: '1918年', mode: 'res',
  description: '1918年。世界は戦争の最中だった。兵士は船と汽車で動き、検閲が報道を縛る。ウイルスという言葉も、まだ誰も知らない。',
  briefing: 'あなたは、連合国の保健行政の責任者。検査も、ワクチンも、特効薬もない。集会を止められるのか、戦争を優先するのかが、問われる。',
  objective: '460日間、死亡率1.2%未満を維持。',
  opening: '米国の陸軍基地で、多くの兵士が高熱で倒れた。兵士たちは、まもなく欧州へ向かう予定だ。',
  setup: {
    popFactor: 0.234, startDate: [1918, 3, 4], funds: 110, trust: 70, econ: 100, seeds: 0, seedRegions: [R.NA], seedAmount: 0.0012,
    cap: { gen: 25, diag: 10, treat: 20, vacc: 0 }, ban: ['test', 'vacc'], resPace: 0.22, lossDead: 0.012, maxDay: 460, evolveRate: 0.5, season: false, noSevDrift: true, fixedLength: true, randomEvents: false,
  },
  organism: () => pathogen({ id: 'flu1918', n: '1918年のインフルエンザ', col: '#8a9a5b', kind: 'virus', inf: 0.17, sev: SEV.flu, rec: 0.05, route: 0.5, aware: 0.7, cl: { t: 1, c: 0.9, h: 0.5, w: 0.7 }, cure: '(当時は特効薬なし)' }),
  progress: (G, t) => 1 - (t.D / G.pop0) / 0.012,
  endText: (win, rate) => win
    ? '史実では、人口の2〜3%が亡くなったと推定される。この世界では' + pct(rate) + 'に収まった。集会を止める決断が、多くの命を救った。'
    : '被害は' + pct(rate) + 'に達した。歴史は、おおよそ史実の道をたどった。',
  timeline: [
    { day: 0, event: ev('基地から欧州へ', '流行の起きた基地の兵士たちが、戦地へ送られようとしている。', [
      { label: '移動を止め、兵を隔離する', note: '北米の感染が半分に。資金 -15、信頼 -3', run: (G) => { const r = G.regs[R.NA]; const m = r.I * 0.5; r.I -= m; r.S += m; G.funds = Math.max(0, G.funds - 15); G.trust -= 3; return '兵の移動は延期された。'; } },
      { label: '予定どおり送り出す', historic: true, note: '史実の選択。戦時の事情を優先', run: (G, H) => { H.seed(G.regs[R.EU], 0.0008 * G.cfg.popFactor * 10); return '兵士とともに、病が欧州へ渡った。'; } },
    ], '1918年春、米国の陸軍基地で流行が見つかり、兵士の移動とともに広がったと考えられている。') },
    { day: 50, event: ev('報道の検閲', '戦時下の検閲で、多くの国が流行の報道を控えている。', [
      { label: '被害を公表し、注意を呼びかける', note: '信頼 +6、資金 -10', run: (G) => { G.trust += 6; G.funds = Math.max(0, G.funds - 10); return '人々は、何が起きているかを知った。'; } },
      { label: '検閲を続ける', historic: true, note: '史実の選択。信頼 -8、経済 +3', run: (G) => { G.trust -= 8; G.econ += 3; return '情報が伏せられ、不安だけが広がった。'; } },
    ], '参戦国は戦意への影響を恐れて報道を抑え、中立国スペインが大きく報じたため「スペイン風邪」と呼ばれたとされる。') },
    { day: 160, event: ev('第二波', '秋が近づき、ウイルスが姿を変えた。若い人にも、重い症状が出始めている。', [
      { label: '受け止めて備える', note: '資金 +30(備蓄を前倒しで確保)', run: (G) => { alter(G, { mul: { sev: 1.8 }, add: { inf: 0.03 } }); G.funds += 30; return '病が重くなった。備蓄が進められた。'; } },
    ], '1918年の秋に起きた第二波は、春の流行より重症化しやすかったとされる。') },
    { day: 208, event: ev('戦時公債のパレード', '都市で、戦費を集めるための大きなパレードが計画されている。数十万人が集まる見込みだ。', [
      { label: '中止する', note: '北米の外出制限が強まる。信頼 -4', run: (G) => { G.regs[R.NA].lock = Math.max(G.regs[R.NA].lock, 2); G.trust -= 4; return 'パレードは中止された。'; } },
      { label: '開催する', historic: true, note: '史実の選択。経済 +2、信頼 +3。ただし密集する', run: (G, H) => { G.econ += 2; G.trust += 3; H.burst(G.regs[R.NA], 0.05); return '多くの人が通りに集まった。直後に、感染が急増した。'; } },
    ], '1918年9月、フィラデルフィアで戦時公債のパレードが開かれ、のちに感染が急増したとされる。集会を早く禁じた都市は、死亡率が低かったとの研究がある。') },
    { day: 225, event: ev('マスクの義務化', 'ある都市が、外出時のマスク着用を条例にしようとしている。', [
      { label: '広い地域で義務化する', note: '北米・欧州でマスクを実施。資金 -15、信頼 -3', run: (G) => { for (const i of [R.NA, R.EU]) G.regs[i].mask = true; G.funds = Math.max(0, G.funds - 15); G.trust -= 3; return 'ガーゼのマスクが街にあふれた。'; } },
      { label: '勧告にとどめる', historic: true, note: '史実の選択', run: () => '着けない人が多く、効果は限られた。' },
    ], '1918年秋、サンフランシスコなどでマスクの着用が条例化された。のちには反対運動も起きたとされる。') },
    { day: 252, event: ev('休戦の祝賀', '戦争が終わった。人々が、街で祝おうとしている。', [
      { label: '祝賀の自粛を呼びかける', note: '欧州の外出制限が強まる。信頼 -5', run: (G) => { G.regs[R.EU].lock = Math.max(G.regs[R.EU].lock, 2); G.trust -= 5; return '祝賀は控えめに行われた。'; } },
      { label: '祝う', historic: true, note: '史実の選択。信頼 +6、ただし人が集まる', run: (G, H) => { G.trust += 6; H.burst(G.regs[R.EU], 0.03); return '街は祝賀の人であふれた。'; } },
    ], '1918年11月の休戦を祝う大群衆が、各地で感染拡大の一因になったとも言われる。') },
  ],
};

/* ================================================================== 第3章 新型コロナ */
const covid = {
  id: 'chapter3', label: 'CHAPTER 03', title: '新型コロナウイルス', subtitle: '2019年、原因不明の肺炎から',
  era: '2019年', mode: 'res',
  description: '2019年12月。原因不明の肺炎が報告された。人は空を飛び、情報は一瞬で世界に広がる。だが、ワクチンはまだない。',
  briefing: 'あなたは、各国の対策を調整する立場にいる。研究は進むが、完成までには時間がかかる。規制と経済、そして人々の信頼を、どう両立させるのか。',
  objective: '世界の死者を人口の0.0015%未満に抑える。史実では、公式の集計で約0.09%、超過死亡を含む推計ではその数倍とされる。',
  opening: '中国の都市で、原因不明の肺炎の患者が見つかった。市場との関連が疑われている。',
  setup: {
    popFactor: 1, startDate: [2019, 12, 1], funds: 130, trust: 70, econ: 100, seeds: 0, seedRegions: [R.CN], seedAmount: 0.0005,
    cap: { gen: 100, diag: 100, treat: 35, vacc: 40 }, ban: [], resPace: 0.3, lossDead: 0.000015, maxDay: 800, evolveRate: 0.5, season: true, noSevDrift: true, fixedLength: true,
  },
  organism: () => pathogen({ id: 'covid', n: '新型コロナウイルス', col: '#c0563f', kind: 'virus', inf: 0.2, sev: SEV.covid, rec: 0.06, route: 0.7, aware: 0.3, cl: { t: 1, c: 0.95, h: 0.8, w: 0.9 }, cure: 'ワクチンと治療薬' }),
  progress: (G, t) => 1 - (t.D / G.pop0) / 0.000015,
  endText: (win, rate) => win
    ? '史実では、公式の集計だけでも約700万人が亡くなったとされる。この世界の死者は、人口の' + pct(rate) + 'にとどまった。'
    : '死者は人口の' + pct(rate) + 'に達した。社会は大きな傷を負い、歴史はおおよそ史実の道をたどった。',
  timeline: [
    { day: 0, event: ev('原因不明の肺炎', '患者が増えているが、原因がわからない。情報をどう扱うか。', [
      { label: '直ちに共有し、検査体制を整える', note: '検査 +10、信頼 +2、資金 -15', run: (G) => { G.tr.diag = Math.min(G.cap.diag, G.tr.diag + 10); G.trust += 2; G.funds = Math.max(0, G.funds - 15); return '早い段階で、情報と検査の準備が進んだ。'; } },
      { label: '状況を見極める', historic: true, note: '史実の選択', run: (G, H) => { H.burst(G.regs[R.CN], 0.0001); return '確認に時間がかかり、その間に感染が広がった。'; } },
    ], '2019年末、中国の武漢で原因不明の肺炎が報告された。2020年1月には、ウイルスの遺伝情報が公開された。') },
    { day: 53, event: ev('都市の封鎖', '感染が急増している都市がある。人の往来を止めるべきか。', [
      { label: '都市と周辺の往来を止める', note: '中国の外出制限と国境封鎖。経済 -4、信頼 -3', run: (G) => { const r = G.regs[R.CN]; r.lock = 3; r.closed = true; G.econ -= 4; G.trust -= 3; return '都市が封鎖された。'; } },
      { label: '封鎖しない', note: '往来が続く。経済は保たれる', run: (G, H) => { for (const i of [R.JK, R.SEA, R.EU]) H.burst(G.regs[i], 0.0003); return '人の往来が続き、国外にも感染が広がった。'; } },
    ], '2020年1月23日、武漢で都市の封鎖が始まったとされる。') },
    { day: 65, event: ev('港に停泊した大型客船', '乗客が多数感染した大型客船が、港に停泊している。', [
      { label: '速やかに下船させ、分散して隔離する', note: '日本・韓国の感染を抑える。信頼 -2', run: (G) => { G.trust -= 2; return '乗客は分散して隔離された。'; } },
      { label: '船内で隔離を続ける', historic: true, note: '史実の選択', run: (G, H) => { H.burst(G.regs[R.JK], 0.0005); return '船内で感染が広がった。'; } },
    ], '2020年2月、横浜港に停泊した大型客船で乗客・乗員の感染が広がった。') },
    { day: 101, event: ev('パンデミックの宣言', '世界中で感染が確認された。各国が、足並みをそろえるべきか迫られている。', [
      { label: '各国が一斉に行動制限をかける', note: '全地域の外出制限 +1。経済 -5、信頼 -3', run: (G) => { for (const r of G.regs) r.lock = Math.min(3, r.lock + 1); G.econ -= 5; G.trust -= 3; return '世界中で、街から人が消えた。'; } },
      { label: '各国の判断に任せる', historic: true, note: '史実の選択', run: () => '対策は国ごとにばらばらだった。' },
    ], '2020年3月11日、WHOは新型コロナの流行をパンデミックと表明した。') },
    { day: 195, event: ev('治療に使える薬が見つかった', '重症者の死亡を減らす薬の効果が報告された。', [
      { label: '直ちに採用し、治療研究を加速する', note: '治療法の上限が開く。資金 -30', run: (G) => { G.cap.treat = 100; G.funds = Math.max(0, G.funds - 30); G.tr.treat = Math.min(100, G.tr.treat + 8); return '治療法が大きく前進した。'; } },
      { label: '慎重に検証を続ける', historic: true, note: '史実の選択。治療法の上限が少し開く', run: (G) => { G.cap.treat = 70; return '検証を重ねたうえで、広く使われ始めた。'; } },
    ], '2020年6月、重症患者の死亡を減らす薬の効果が報告された。') },
    { day: 215, event: ev('夏の緩和', '感染が落ち着いた。経済を再開するか、規制を続けるか。', [
      { label: '規制を維持する', note: '経済 -3', run: (G) => { G.econ -= 3; return '規制が続けられた。'; } },
      { label: '規制をゆるめる', historic: true, note: '史実の選択。経済 +6、信頼 +3。ただし再拡大しやすい', run: (G, H) => { for (const r of G.regs) { r.lock = Math.max(0, r.lock - 1); H.burst(r, 0.0006); } G.econ += 6; G.trust += 3; return '街に人が戻り、しばらくして感染が増え始めた。'; } },
    ], '2020年夏、多くの地域で規制が緩和され、秋以降に再拡大した。') },
    { day: 335, event: ev('ワクチンの中間報告', '高い有効性を示すワクチンが現れた。限られた量を、どう配るか。', [
      { label: '世界で公平に配分する', note: '全地域に接種が行き渡りやすい。資金 -40', run: (G) => { G.cap.vacc = 100; G.funds = Math.max(0, G.funds - 40); for (const r of G.regs) r.vlvl = Math.max(r.vlvl, 1); G.tr.vacc = Math.min(100, G.tr.vacc + 10); return 'ワクチンの開発と配分が、世界規模で進んだ。'; } },
      { label: '豊かな国から先に配る', historic: true, note: '史実の選択。ワクチンの上限が開く', run: (G) => { G.cap.vacc = 100; for (const r of G.regs) if (r.d.w >= 0.6) r.vlvl = Math.max(r.vlvl, 2); return '豊かな国から接種が進んだ。'; } },
    ], '2020年末から、ワクチンの接種が始まった。国による接種の進み具合には、大きな差が出た。') },
    { day: 385, event: ev('変異株の出現(アルファ)', '感染力の強い変異株が見つかった。', [
      { label: '受け止めて備える', note: 'ワクチンの効きが少し落ちる', run: (G) => { alter(G, { add: { inf: 0.03 } }); G.vaccEff = Math.max(0.35, G.vaccEff - 0.06); return '感染力が上がった。'; } },
    ], '2020年末、英国で感染力の強い変異株が確認された。') },
    { day: 520, event: ev('変異株の出現(デルタ)', 'さらに感染力と重症化率が高い変異株が広がっている。', [
      { label: '受け止めて備える', note: 'ワクチンの効きがさらに落ちる', run: (G) => { alter(G, { mul: { sev: 1.4 }, add: { inf: 0.04 } }); G.vaccEff = Math.max(0.3, G.vaccEff - 0.1); return 'より手強い変異株が広がった。'; } },
    ], '2021年、インドなどで確認された変異株が世界に広がった。') },
    { day: 700, event: ev('変異株の出現(オミクロン)', '極めて感染しやすいが、重症化はしにくい変異株が現れた。', [
      { label: '受け止めて備える', note: '感染力は大きく上がるが、致死性は下がる', run: (G) => { alter(G, { mul: { sev: 0.5 }, add: { inf: 0.09 } }); G.vaccEff = Math.max(0.3, G.vaccEff - 0.12); return '感染は急拡大したが、重症化は減った。'; } },
    ], '2021年11月、南アフリカなどで報告された変異株が、短期間に世界中へ広がった。') },
  ],
};

/* ================================================================== 終章 */
const finale = {
  id: 'chapter4', label: 'FINAL CHAPTER', title: '培養皿の向こう側', subtitle: '書き換えられた世界で',
  era: '現代', mode: 'out', lab: true,
  description: '史実を書き換えた世界。人類は感染症を乗り越えた。その片隅で、研究所の培養皿の中に、新しい菌が静かに生まれた。',
  briefing: 'あなたは、研究所で生まれた新種の菌。人類と争うのではなく、暮らしに溶け込みながら、世界に居場所を築こう。',
  objective: '人類に大きな犠牲を出さず、菌を世界に定着させる。',
  opening: '',
  setup: {},
  organism: null,
  timeline: [
    { day: 1, event: ev('培養皿の片隅で', '小さな菌が目を覚ました。最初の一歩を踏み出す地域は、もう選んである。', [
      { label: '歩き出す', note: '菌を世界に広げていく', run: () => '世界との関わりが、静かに始まった。' },
    ]) },
  ],
};

// 新章: 史実を題材とした簡略化されたゲーム内シナリオ。
const justinian = {
  ...blackDeath, id: 'justinian', title: 'ユスティニアヌスのペスト', era: '541年', subtitle: '帝国を襲う疫病',
  description: '交易都市を守る入門編。', briefing: '資金と信頼を守りながら対策を学ぼう。', opening: '東地中海で疫病が広がった。',
  objective: '180日間、死亡率0.008%未満を維持し、感染確認地域で対策を累計30日実施。',
  setup: {...blackDeath.setup, startDate:[541,7,1], funds:200, trust:90, maxDay:180, lossDead:.00008, seedAmount:0.0003, ban:['mask','test','vacc','campaign']},
  organism: () => {const o=blackDeath.organism(); o.inf*=0.65; o.sev*=0.55; return o;},
  extraGoal:G=>G.responseDays>=30,
  extraStatus:G=>[{label:"対策実施",value:G.responseDays/30}],
  progress:(G,t)=>1-t.D/G.pop0/.00008,
  endText: (win,rate) => `帝国の記録：死亡率${pct(rate)}。`,
  timeline: [
    {day:0,event:ev('交易の港','港の混雑にどう対応する？',[{label:'混雑を避ける',note:'信頼 +3',run:G=>{G.trust+=3;return '港の混雑を減らした。';}},{label:'現状を維持',run:()=> '交易を続けた。'}],'541年に始まったペストの流行は東ローマ帝国にも及んだ。')},
    {day:40,event:ev('市民の生活','生活支援を行う？',[{label:'支援する',note:'資金 -20、信頼 +8',run:G=>{G.funds=Math.max(0,G.funds-20);G.trust+=8;return '生活を支援した。';}},{label:'見送る',run:()=> '支援を見送った。'}])},
    {day:100,event:ev('帝国の財政','財政を立て直そう。',[{label:'公共事業を支援',note:'経済 +8',run:G=>{G.econ+=8;return '経済を支えた。';}}])},
  ],
};
const smallpox = {
  id:'smallpox', title:'天然痘', era:'1796年', subtitle:'ワクチンの誕生', mode:'res', description:'種痘を普及させる。', briefing:'研究と接種を進めよう。', opening:'天然痘が流行している。',
  objective:'360日以内に種痘を確立し、免疫獲得率80%以上、死亡率5%未満。',
  setup:{...spanishFlu.setup,startDate:[1796,5,14],funds:160,trust:80,maxDay:360,lossDead:.05,cap:{gen:100,diag:0,treat:0,vacc:100},ban:['test','mask'],resPace:0.8},
  organism:()=>pathogen({id:'smallpox',n:'天然痘ウイルス',col:'#a88b62',kind:'virus',inf:.09,sev:.001,rec:.04,route:.25,cl:{t:1,c:.8,h:.8,w:.8}}),
  timeline:[{day:0,event:ev('種痘の研究','予防技術の研究を支援する？',[{label:'研究を支援',note:'資金 -20、研究 +70',run:G=>{G.funds-=20;G.tr.gen=70;G.tr.vacc=70;return '種痘の研究が進んだ。';}},{label:'慎重に進める',note:'研究 +55',run:G=>{G.tr.gen=55;G.tr.vacc=55;return '研究を開始した。';}}],'1796年、ジェンナーは種痘の実験を行った。')},{day:60,event:ev('接種の普及','住民に予防の意義を説明する。',[{label:'説明会を開く',note:'信頼 +8',run:G=>{G.trust+=8;return '理解が広がった。';}},{label:'見送る',run:()=> '普及を待つ。'}])}],
  extraGoal:(G,t)=>G.tr.vacc>=100 && t.V/G.pop0>=.80,
  extraStatus:(G,t)=>[{label:'種痘研究',value:G.tr.vacc/100},{label:'免疫獲得',value:t.V/G.pop0/.80}],
};
const cholera = {
  id:'cholera',title:'コレラ',era:'1854年',subtitle:'汚染された水源',mode:'res',description:'感染源を調査し、水源を守る。',briefing:'調査イベントで水源を特定しよう。',opening:'ロンドンでコレラが流行した。',objective:'240日間、死亡率0.3%未満を維持し、水源の特定と衛生対策を完了し、感染確認地域で対策を累計30日実施。',
  setup:{...spanishFlu.setup,startDate:[1854,8,31],seedRegions:[R.EU],funds:140,trust:75,maxDay:240,lossDead:.003,cap:{gen:0,diag:0,treat:0,vacc:0},ban:['mask','test','vacc'],resPace:0},
  organism:()=>pathogen({id:'cholera',n:'コレラ菌',col:'#508d91',kind:'bact',inf:.12,sev:.002,rec:.06,route:.18,cl:{t:1,c:.8,h:.9,w:1}}),
  timeline:[{day:10,event:ev('感染者の分布','患者の分布を調べる？',[{label:'地図で調査',note:'感染源を特定',run:G=>{G.waterFound=true;return '共通の水源が見つかった。';}},{label:'調査を延期',run:()=> '調査を延期した。'}],'1854年、ジョン・スノウは患者の分布と井戸の関係を調べた。')},{day:35,event:ev('水源の対策','安全な水を確保する？',[{label:'水源を調査し代替水を確保',note:'資金 -30、衛生対策完了',run:G=>{if(G.funds<30)return '資金不足。後日の再調査を待とう。';G.funds-=30;G.waterFound=true;G.waterSafe=true;return '安全な水を確保した。';}},{label:'見送る',run:()=> '対策を延期した。'}])},{day:100,event:ev('再調査','衛生対策を確認する。',[{label:'対策を完了する',note:'資金 -30（未完了の場合）',run:G=>{if(!G.waterSafe&&G.funds>=30){G.funds-=30;G.waterFound=true;G.waterSafe=true;}return G.waterSafe?'対策完了。':'資金不足。';}},{label:'現状維持',run:()=> '現状を維持した。'}])}],
  extraGoal:G=>!!(G.waterFound&&G.waterSafe&&G.responseDays>=30),extraStatus:G=>[{label:'感染源の特定',value:Number(!!G.waterFound)},{label:'水源の衛生対策',value:Number(!!G.waterSafe)},{label:'対策実施',value:G.responseDays/30}],
};
// 既存IDはセーブ・実績との互換性のため維持。
finale.setup={...finale.setup,maxDay:1200,lossDead:.01};
finale.objective='1200日以内に定着率95%以上、死亡率1%未満。';
finale.check=(G,t)=> t.D/G.pop0>=.01 || (G.day>=1200 && (t.I+t.R)/Math.max(t.alive,1e-6)<G.o.target) ? {win:false,title:'共存の目標を達成できなかった',body:'死亡率または期限の条件を満たせなかった。'} : null;
export const STORY_CHAPTERS = [justinian, blackDeath, smallpox, cholera, spanishFlu, covid, finale].map((ch,i)=>({...ch,label:`CHAPTER 0${i+1}`,difficulty:i+1}));
export function chapterUnlocked(chapters,id){const i=STORY_CHAPTERS.findIndex(c=>c.id===id);return i>=0 && (i===0 || !!chapters?.[id] || STORY_CHAPTERS.slice(0,i).every(c=>chapters?.[c.id]));}

