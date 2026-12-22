// 判断を迫られるイベント。ゲームは選択するまで止まる。
// run(G, H) は選んだ結果の一文を返す。H は engine が渡す道具(news・地域の選択など)。
// side: 'out'=菌を広める側 / 'res'=世界を救う側 / 'both'

export const RANDOM_EVENTS = [
  // ------------------------------------------------------------ 菌を広める側
  {
    id: 'festival', side: 'out', when: (G) => G.day > 15 && G.regs.some((r) => r.I > 0),
    title: '大規模な祭りが開かれる', text: '感染地域の近くで、数万人が集まる祭りが開かれる。',
    choices: [
      { label: '便乗して一気に広げる', note: '感染が大きく広がるが、目立つ', run: (G, H) => { const r = H.pickRegion(G, (x) => x.I > 0); if (r) H.burst(r, 0.06); G.aware = Math.min(1, G.aware + 0.08); return (r ? r.d.n : '各地') + 'で感染が急増した。'; } },
      { label: '目立たず潜む', note: 'DNA +10、しばらく感染力が少し上がる', run: (G, H) => { G.dna += 10; H.addMod(G, { inf: 0.02 }, 15); return '静かに様子をうかがい、力を蓄えた。'; } },
    ],
  },
  {
    id: 'leak', side: 'out', when: (G) => G.day > 20 && !G.draft && G.mutOwned.length < 3,
    title: '研究者が検体を持ち出した', text: '異変に気づいた研究者が、検体を研究室に持ち帰った。',
    choices: [
      { label: '変異を促す', note: '特殊変異の候補が今すぐ現れる。ただし発見されやすい', run: (G, H) => { H.makeDraft(G); G.aware = Math.min(1, G.aware + 0.05); return '研究室の中で、新しい変異が生まれた。'; } },
      { label: '何もしない', note: 'DNA +6', run: (G) => { G.dna += 6; return '検体は棚に仕舞い込まれた。'; } },
    ],
  },
  {
    id: 'media', side: 'out', when: (G) => G.detected,
    title: '報道が過熱している', text: 'テレビもSNSも、この感染症の話で持ちきりだ。',
    choices: [
      { label: '情報の波に紛れる', note: '発見の度合いが下がり、検査が少し後退する', run: (G) => { G.aware = Math.max(0, G.aware - 0.1); G.tr.diag = Math.max(0, G.tr.diag - 6); return '混乱した情報が、検査の邪魔をした。'; } },
      { label: '恐怖を利用する', note: 'DNA +8。だが人類の警戒が強まる', run: (G) => { G.dna += 8; G.aware = Math.min(1, G.aware + 0.07); return '人々の不安が、人の動きを変えた。'; } },
    ],
  },
  {
    id: 'birds', side: 'out', when: (G) => G.day > 25 && G.regs.some((r) => r.I === 0 && r.S > 0.05),
    title: '渡り鳥の群れが飛来', text: '動物の体内に、菌が入り込む機会が訪れた。',
    choices: [
      { label: '動物に宿る', note: '感染のない地域に菌が飛び火する', run: (G, H) => { const r = H.pickRegion(G, (x) => x.I === 0 && x.S > 0.05); if (r) { H.seed(r, 3e-4); return r.d.n + 'に、動物を介して感染が飛び火した。'; } return '飛び火先が見つからなかった。'; } },
      { label: '見送る', note: 'DNA +6', run: (G) => { G.dna += 6; return '鳥の群れは通り過ぎていった。'; } },
    ],
  },
  {
    id: 'disinfect', side: 'out', when: (G) => G.detected && G.tr.treat > 10,
    title: '病院で消毒が徹底された', text: '医療機関が、菌を狙った消毒と投薬を始めた。',
    choices: [
      { label: '耐性を高めて対抗する', note: 'しばらく耐性が上がる。DNAを6消費', run: (G, H) => { if (G.dna < 6) return '力が足りず、何もできなかった。'; G.dna -= 6; H.addMod(G, { res: 0.2 }, 25); return '消毒に耐える個体が増えた。'; } },
      { label: '潜んでやり過ごす', note: 'しばらく発見されにくい', run: (G, H) => { H.addMod(G, { aware: -0.15 }, 20); return '嵐が過ぎるのを待った。'; } },
    ],
  },
  // ------------------------------------------------------------ 世界を救う側
  {
    id: 'misinfo', side: 'res', when: (G) => G.day > 12,
    title: 'デマが拡散している', text: '「この病気は嘘だ」という投稿が拡散し、対策に従わない人が増えている。',
    choices: [
      { label: '広報で打ち消す', note: '資金 -25、信頼 +6', run: (G) => { G.funds = Math.max(0, G.funds - 25); G.trust = Math.min(100, G.trust + 6); return '丁寧な説明で、誤解が少し解けた。'; } },
      { label: '放置する', note: '信頼 -10', run: (G) => { G.trust = Math.max(0, G.trust - 10); return 'デマは広がり続けた。'; } },
    ],
  },
  {
    id: 'protest', side: 'res', when: (G) => G.regs.some((r) => r.lock > 0),
    title: '規制への抗議デモ', text: '外出制限に反対する人々が、街頭に集まった。',
    choices: [
      { label: '規制を1段階ゆるめる', note: '全地域のロックダウン -1。信頼 +8、経済 +4', run: (G) => { for (const r of G.regs) r.lock = Math.max(0, r.lock - 1); G.trust = Math.min(100, G.trust + 8); G.econ = Math.min(100, G.econ + 4); return '規制をゆるめ、人出が戻った。'; } },
      { label: '継続する', note: '信頼 -8', run: (G) => { G.trust = Math.max(0, G.trust - 8); return '対立が深まった。'; } },
    ],
  },
  {
    id: 'shortage', side: 'res', when: (G) => G.day > 15,
    title: '防護具の在庫が尽きかけている', text: 'マスクや手袋、検査キットが足りない。',
    choices: [
      { label: '緊急に海外から調達', note: '資金 -35。全地域に検査 +1(最大2)', run: (G, H) => { if (G.funds < 35) return '資金が足りず、調達できなかった。'; G.funds -= 35; for (const r of G.regs) r.test = Math.min(2, r.test + 1); return '緊急調達が間に合った。'; } },
      { label: '国内の生産を待つ', note: '資金 -12、経済 +3', run: (G) => { G.funds = Math.max(0, G.funds - 12); G.econ = Math.min(100, G.econ + 3); return '国内の工場が稼働を始めた。'; } },
    ],
  },
  {
    id: 'breakthrough', side: 'res', when: (G) => G.day > 20,
    title: '研究者が突破口を見つけた', text: '研究室から、思いがけない成果の報告が届いた。',
    choices: [
      { label: '治療法の開発に全力を注ぐ', note: '資金 -30、治療法 +8', run: (G) => { if (G.funds < 30) return '資金が足りず、成果を活かせなかった。'; G.funds -= 30; G.tr.treat = Math.min(G.cap.treat, G.tr.treat + 8); return '治療法の研究が大きく前進した。'; } },
      { label: '病原体の解析を深める', note: '解析 +10(他の研究を後押しする)', run: (G) => { G.tr.gen = Math.min(G.cap.gen, G.tr.gen + 10); return '病原体の正体が少し見えてきた。'; } },
    ],
  },
  {
    id: 'trial', side: 'res', when: (G) => G.tr.vacc >= 25 && G.tr.vacc < 60 && G.cap.vacc >= 60,
    title: 'ワクチン候補の臨床試験', text: '有望な候補ができた。試験の進め方を決めなくてはならない。',
    choices: [
      { label: '手順を前倒しする', note: 'ワクチン +10。ただし3割で不具合が出て信頼 -15、ワクチン -10', run: (G, H) => { if (H.rnd() < 0.3) { G.trust = Math.max(0, G.trust - 15); G.tr.vacc = Math.max(0, G.tr.vacc - 10); return '試験で不具合が見つかり、信頼を失った。'; } G.tr.vacc = Math.min(G.cap.vacc, G.tr.vacc + 10); return '前倒しは成功し、開発が加速した。'; } },
      { label: '通常の手順で進める', note: 'ワクチン +4', run: (G) => { G.tr.vacc = Math.min(G.cap.vacc, G.tr.vacc + 4); return '確実に、一歩ずつ進めた。'; } },
    ],
  },
  {
    id: 'donation', side: 'res', when: (G) => G.funds < 90,
    title: '国際支援の申し出', text: '海外の財団が、資金の提供を申し出ている。',
    choices: [
      { label: '受け取る', note: '資金 +60、信頼 -2', run: (G) => { G.funds += 60; G.trust = Math.max(0, G.trust - 2); return '支援金が研究費に回された。'; } },
      { label: '辞退する', note: '信頼 +4', run: (G) => { G.trust = Math.min(100, G.trust + 4); return '自力で進める姿勢が評価された。'; } },
    ],
  },
  {
    id: 'staff', side: 'res', when: (G) => G.regs.some((r) => r.I > 0.01),
    title: '医療従事者が疲れ果てている', text: '現場から、これ以上は持たないという声が上がっている。',
    choices: [
      { label: '手当を出して休ませる', note: '資金 -30。感染の多い地域の病院を1段階強化', run: (G, H) => { if (G.funds < 30) return '資金が足りなかった。'; G.funds -= 30; const r = H.pickRegion(G, (x) => x.hosp < 3 && x.I > 0.005); if (r) r.hosp++; return (r ? r.d.n + 'の' : '') + '医療体制が持ち直した。'; } },
      { label: '現場を動員して乗り切る', note: '信頼 -6', run: (G) => { G.trust = Math.max(0, G.trust - 6); return '現場の疲弊が深まった。'; } },
    ],
  },
  {
    id: 'cluster', side: 'res', when: (G) => G.day > 10 && G.regs.some((r) => r.I > 0.002 && r.test < 2),
    title: '検査の薄い地域でクラスターが見つかった', text: '把握していなかった感染の塊が、病院から報告された。',
    choices: [
      { label: '検査を拡大する', note: '資金 -20。その地域の検査 +1', run: (G, H) => { if (G.funds < 20) return '資金が足りなかった。'; const r = H.pickRegion(G, (x) => x.I > 0.002 && x.test < 2); if (r) { G.funds -= 20; r.test++; return r.d.n + 'で検査を広げた。'; } return ''; } },
      { label: '様子を見る', note: '資金は使わない', run: () => '状況を見守ることにした。' },
    ],
  },
];
