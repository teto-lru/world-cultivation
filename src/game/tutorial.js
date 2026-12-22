// チュートリアル:説明を読むのではなく、短い練習を一度プレイする。
// 各ステップは「いまやること」と、それができたかの判定(done)を持つ。
// done は、ゲームの状態(G)や設計図などの ctx から、できたかどうかを調べる。
// start は、ステップが始まる時に呼ばれ、その時点の値(base)を返す。

import { totals } from './engine.js';

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

/** 菌を広める側の練習(短いデモ。最後まで遊ばなくていい) */
export const OUT_STEPS = [
  { id: 'pick', title: '感染を始める地域を選ぼう', text: '地図の好きな地域をクリックすると、そこから菌の培養が始まる。', target: '#map', done: ({ G }) => G.phase === 'run' },
  { id: 'trait1', title: '特性を取ろう', text: '右の「進化」から、光っている特性をひとつ押す。DNAポイントを使って、菌が強くなる。', target: '.trait.ok:not(.draft-opt)', start: ({ G }) => G.owned.size, done: ({ G }, b) => G.owned.size > b },
  { id: 'speed', title: '時間を進めよう', text: '「3×」を押すと、時間が速く進む。感染が世界に広がっていく。', target: '.ctl button:nth-child(4)', done: ({ G }) => G.speed >= 2 },
  { id: 'trait2', title: 'DNAは、もうひとつの特性に', text: 'DNAポイントは、時間とともに貯まる。別の特性を取って、感染力や致死性を伸ばそう。', target: '.trait.ok:not(.draft-opt)',
    start: ({ G, onChange }) => { G.dna += 25; onChange?.(); return G.owned.size; }, done: ({ G }, b) => G.owned.size > b },
  { id: 'goal', title: '勝つには', text: 'このバーが100%になれば勝ち。ただし、人類の「対抗研究」が完成すると負ける。あとは本編で。', target: '.hud', ack: 'わかった' },
];

/** 世界を救う側の練習(短いデモ) */
export const RES_STEPS = [
  { id: 'time', title: '時間を進めよう', text: '「1×」を押すと、日が進む。感染は、止めなければ広がっていく。', target: '.ctl button:nth-child(2)', done: ({ G }) => G.speed > 0 },
  { id: 'research', title: '研究に資金を回そう', text: '右の「研究の配分」で、どれかひとつを「強」にしてみよう。ワクチンや治療法ができれば、人類が勝てる。', target: '.track-ctl',
    start: ({ G }) => sum(G.alloc), done: ({ G }, b) => sum(G.alloc) > b },
  { id: 'region', title: '地域を調べよう', text: '地図で、感染が出ている地域をクリック。人口や感染の状況が、右に出る。', target: '#map', done: ({ G }) => G.sel != null },
  { id: 'policy', title: '地域に対策を打とう', text: '「外出制限」を「弱」にしてみよう。感染は減るが、経済と信頼が少し削られる。', target: '.policy', done: ({ G }) => G.regs.some((r) => r.lock > 0) },
  { id: 'goal', title: '勝つには', text: '感染を収束させ、人類の生存率を守れば勝ち。資金・信頼・経済のバランスが大切。あとは本編で。', target: '.hud', ack: 'わかった' },
];

/** GENE LINK(オリジナル菌づくり)の練習。生成するところまで */
export const LAB_STEPS = [
  { id: 'junction', title: '接合部を置こう', text: '「接合部を配置」を押してから、設計エリアの好きな場所をクリック。線をつなぐ中継点になる。', target: '.toolbar button:first-child', allow: ['#geneCanvas'],
    done: ({ nodes }) => nodes.some((n) => n.type === 'junction') },
  { id: 'lineA', title: 'A線で、親菌Aをつなごう', text: '「A線 攻撃」を選んで、親菌A(上の菌)→接合部の順にクリック。A線は脅威度を上げる。', target: '.line-btn.t-A', allow: ['#geneCanvas'],
    done: ({ edges }) => edges.some((e) => (e.a === 'parentA' || e.b === 'parentA')) },
  { id: 'lineB', title: 'B線で、親菌Bをつなごう', text: '「B線 防御」を選んで、親菌B(下の菌)→接合部の順にクリック。B線は環境耐性を上げる。', target: '.line-btn.t-B', allow: ['#geneCanvas'],
    done: ({ edges }) => edges.some((e) => (e.a === 'parentB' || e.b === 'parentB')) },
  { id: 'lineC', title: 'C線で、完成させよう', text: '「C線 変異」を選んで、接合部→右の突然変異個体をクリック。両方の親がつながれば、生成できる。', target: '.line-btn.t-C', allow: ['#geneCanvas'],
    done: ({ stats }) => stats.valid },
  { id: 'make', title: '突然変異個体を生成', text: '「突然変異個体を生成」を押そう。できた菌の能力は、線の種類・つなぎ方・図形で決まる。', target: '.synthesize', done: ({ pending }) => !!pending },
];

export const STEPS = { out: OUT_STEPS, res: RES_STEPS, lab: LAB_STEPS };

/** スタート画面の案内(操作のいらない紹介) */
export const START_STEPS = [
  { id: 'what', title: '世界培養計画へようこそ', text: '菌を育てて人類に挑む側と、広がる脅威を食い止める側を、どちらも遊べるゲーム。', target: '.start-screen h1', ack: '次へ' },
  { id: 'records', title: '実績と図鑑', text: '遊ぶほど実績がたまり、使える菌が増えていく。いまの進み具合は、ここで見られる。', target: '.menu-btn', ack: '次へ' },
  { id: 'start', title: 'まず、スタート', text: '「スタート」を押して、遊び方を選ぼう。最初に、短い練習ができる。', target: '.go.big' },
];

/** 菌の選択画面の案内 */
export const UNLOCK_STEPS = [
  { id: 'locked', title: '灰色の菌は、まだ使えない', text: '遊んで勝つと、条件を満たした菌が解放される。押すと、解放条件が見える。', target: '#orgs .card.locked', ack: '次へ' },
  { id: 'count', title: '解放した数', text: '解放した菌の数は、ここで分かる。勝つほど、使える菌が増えていく。', target: '.screen-head .note', ack: '次へ' },
  { id: 'lab', title: 'オリジナル菌も解放できる', text: '「オリジナル菌をつくる」(GENE LINK)も、条件を満たすと遊べる。解放したら、「遊び方を選ぶ」画面から練習もできる。', target: '#orgs .card.lab-card', ack: 'わかった' },
];

/** 菌の選択画面の練習(菌を広める側・世界を救う側) */
export const selectSteps = (mode) => [
  { id: 'chips', title: '種類で絞り込もう', text: '細菌・ウイルスなど、種類のボタンで菌を絞り込める。', target: '.chips', ack: '次へ' },
  mode === 'out'
    ? { id: 'pick', title: '育てる菌を選ぼう', text: '菌ごとに、得意なことと勝ち方(感染率で制覇か、人類壊滅か)が違う。押して選ぶ。練習は、最初の「細菌」のままでいい。', target: '#orgs .card:not(.locked):not(.lab-card)', ack: '次へ' }
    : { id: 'pick', title: '立ち向かう相手を選ぼう', text: '人類の側では、どの脅威と戦うかを選ぶ。菌ごとに、広がり方が違う。練習は、最初の「細菌」のままでいい。', target: '#orgs .card:not(.locked):not(.lab-card)', ack: '次へ' },
  ...UNLOCK_STEPS,
  mode === 'out'
    ? { id: 'name', title: '菌に名前をつけよう', text: '自分の菌の名前を決められる。そのままでもいい。', target: '.start .field', ack: '次へ' }
    : { id: 'rnd', title: '「おまかせ」もある', text: 'どの脅威が来るか分からない、ランダムな戦い。慣れたら、挑戦してみよう。', target: '#orgs .card:last-child', ack: '次へ' },
  { id: 'go', title: '「培養をはじめる」を押そう', text: '押すと、短い練習のゲームが始まる。', target: '.start .go' },
];

export const FINISH_TEXT = {
  out: '練習はここまで。最後まで遊ばなくていい。好きな菌と地域を選んで、本編を始めよう。',
  res: '練習はここまで。最後まで遊ばなくていい。本編では、感染力の強い敵が相手になる。',
  lab: 'これでオリジナル菌の作り方は分かった。つくった菌は、ゲームに連れていける。',
};
export const KIND_NAME = { out: '菌を広める側', res: '世界を救う側', lab: 'GENE LINK', start: 'スタート', unlock: '菌の解放', select: '菌の選択', story: 'ストーリー' };
