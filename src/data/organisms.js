// 菌のデータ(特性ツリー・図鑑)。元の world-cultivation.html から移植。
const T=(id,n,d,cost,g,fx,req)=>({id,n,d,cost,g,fx,req});
const ENV=[T('cold','耐寒性','寒い地域でも増える',8,'env',{c:.4}),T('heat','耐熱性','暑い地域でも増える',8,'env',{h:.4}),T('wet','湿気を好む','多湿な地域で爆発的に増える',8,'env',{w:.4})];
const TRAVEL=[T('cargo','貨物に便乗','コンテナに紛れて海を渡る',10,'inf',{route:.3}),T('plane','旅客機に便乗','空路で大陸を飛び越える',16,'inf',{route:.4}),T('sneak','密航','封鎖された国境も抜けられる',18,'inf',{sneak:.5})];
export const ORGS={
 bac:{n:'細菌',col:'#46d3c0',goal:'kill',desc:'万能タイプ。毒素を重ねて人類を滅ぼす。回復する人を残さないのがコツ。',
  inf:.10,sev:.002,rec:.012,route:.5,aware:1,cl:{t:1,c:.6,h:.8,w:1},cure:'抗生物質',
  traits:[
   T('air','空気感染','くしゃみや咳で広がる',12,'inf',{inf:.04}),
   T('water','水系感染','汚染された水から広がる',10,'inf',{inf:.03,w:.15}),
   T('food','食品汚染','食べ物を介して広がる',9,'inf',{inf:.03}),
   T('animal','動物媒介','ネズミや鳥が運ぶ',14,'inf',{inf:.02,route:.15}),
   ...TRAVEL,...ENV,
   T('biofilm','バイオフィルム','膜をつくり薬を弾く',14,'res',{inf:.02,res:.15}),
   T('res1','薬剤耐性 Ⅰ','抗生物質が効きにくくなる',20,'res',{res:.35}),
   T('res2','薬剤耐性 Ⅱ','多剤耐性菌になる',34,'res',{res:.4},'res1'),
   T('spore','芽胞形成','極端な環境でも生き延びる',18,'res',{res:.2,c:.2,h:.2}),
   T('stealth','無症状保菌','症状が出ず発見されにくい',10,'sym',{aware:-.35}),
   T('evade','免疫回避','感染者が回復できなくなる',15,'sym',{rec:-.012}),
   T('tox','毒素','発熱と嘔吐。死者が出始める',12,'sym',{sev:.006,aware:.2}),
   T('organ','臓器不全','腎臓と肝臓を壊す',22,'sym',{sev:.012},'tox'),
   T('hemo','出血熱','全身から出血する',35,'sym',{sev:.025},'organ'),
   T('neuro','神経麻痺','数日で命を奪う',50,'sym',{sev:.04},'hemo')]},
 nat:{n:'納豆菌',slots:{res:2},col:'#e0b04a',goal:'dom',target:.99,desc:'死者を出さずに世界を納豆の国にする。感染率99%で制覇。目立つとすぐ禁止される。',
  inf:.11,sev:0,rec:0,route:.45,aware:.3,cl:{t:1,c:.5,h:.8,w:1},cure:'納豆禁止令',
  traits:[
   T('sticky','ねばねば','糸を引いて何にでもくっつく',8,'inf',{inf:.05}),
   T('breakfast','朝食ブーム','ごはんのお供として定着',12,'inf',{inf:.05}),
   T('lunch','納豆パスタ・納豆サンド','洋食にも進出する',10,'inf',{inf:.03}),
   T('soy','大豆の輸出','大豆の貿易ルートに乗る',10,'inf',{route:.3}),
   T('ferment','発酵臭','強烈な匂い。人気は出るが目立つ',6,'sym',{inf:.04,aware:.25}),
   T('odorless','無臭納豆','においで気づかれにくくなる',14,'sym',{aware:-.1}),
   T('plane','機内食に採用','空路で大陸を飛び越える',16,'inf',{route:.4}),
   T('sneak','闇ルート納豆','封鎖された国境も抜ける',18,'inf',{sneak:.5}),
   ...ENV,
   T('res1','ナットウキナーゼ強化','禁止令の効果を弱める',20,'res',{res:.35}),
   T('res2','伝統食の誇り','文化として守られる',34,'res',{res:.4},'res1'),
   T('choke','ねばねば窒息','喉に詰まる事故が増える',20,'sym',{sev:.006,aware:.3}),
   T('weapon','もはや凶器','粘りが強すぎて命に関わる',40,'sym',{sev:.025},'choke')]},
 mus:{n:'きのこ',slots:{res:2,sym:2},col:'#b48cf2',goal:'dom',target:.9,desc:'湿った土地で爆発的に増える。人類の90%にきのこを根づかせて制覇。',
  inf:.08,sev:0,rec:0,route:.35,aware:.4,cl:{t:1,c:.6,h:.5,w:1.4},cure:'菌類駆除剤',
  traits:[
   T('spore','胞子飛散','風に乗って胞子が飛ぶ',12,'inf',{inf:.06,route:.1}),
   T('hypha','菌糸ネットワーク','地下で森じゅうがつながる',12,'inf',{inf:.04,w:.2}),
   T('logging','森林伐採に便乗','木材と一緒に運ばれる',10,'inf',{route:.3}),
   T('nabe','きのこ鍋ブーム','食卓に並び広がる',10,'inf',{inf:.05}),
   T('plane','輸入食材に混入','空路で大陸を飛び越える',16,'inf',{route:.4}),
   T('fake','食用と偽る','封鎖された国境も抜ける',18,'inf',{sneak:.5}),
   ...ENV,
   T('dry','乾燥耐性','乾いた土地でも生き延びる',14,'env',{h:.3,res:.1}),
   T('res1','菌糸の再生力','駆除されても再生する',20,'res',{res:.35}),
   T('res2','深層菌糸','土の奥深くまで根を張る',34,'res',{res:.4},'res1'),
   T('stealth','地味な見た目','雑草に紛れて発見されにくい',10,'sym',{aware:-.12}),
   T('mild','軽い中毒','腹痛を起こす者が出る',16,'sym',{sev:.004,aware:.3})]},
 psn:{n:'毒キノコ',slots:{res:2,sym:3},col:'#ee4d7a',goal:'kill',desc:'食卓から人類を毒殺する。感染力は低いが、一度かかれば助からない。',
  inf:.08,sev:.004,rec:0,route:.35,aware:.8,cl:{t:1,c:.6,h:.5,w:1.4},cure:'解毒剤',
  traits:[
   T('spore','胞子飛散','風に乗って胞子が飛ぶ',12,'inf',{inf:.05,route:.1}),
   T('tasty','見た目は美味しそう','つい手が伸びる姿になる',12,'inf',{inf:.05,aware:-.2}),
   T('table','食卓に並ぶ','食用きのこと混ざって流通',10,'inf',{inf:.04}),
   T('hypha','菌糸ネットワーク','地下で森じゅうがつながる',12,'inf',{inf:.03,w:.2}),
   T('cargo','輸入食材に混入','貿易ルートに乗る',10,'inf',{route:.3}),
   T('plane','空輸きのこ','空路で大陸を飛び越える',16,'inf',{route:.4}),
   T('sneak','そっくりきのこ','封鎖された国境も抜ける',18,'inf',{sneak:.5}),
   ...ENV,
   T('res1','解毒困難','胃洗浄が効きにくい',20,'res',{res:.35}),
   T('res2','解毒不能','既存の解毒剤が通じない',34,'res',{res:.4},'res1'),
   T('amani','ベニテングタケ成分','幻覚と錯乱',14,'sym',{sev:.008,aware:.15}),
   T('amatox','アマトキシン','肝臓を溶かす猛毒',30,'sym',{sev:.02},'amani'),
   T('necro','肝臓壊死','回復しても助からない',45,'sym',{sev:.035},'amatox')]}
};
Object.assign(ORGS.bac,{cat:'細菌'});Object.assign(ORGS.nat,{cat:'細菌'});Object.assign(ORGS.mus,{cat:'菌類'});Object.assign(ORGS.psn,{cat:'菌類'});
/* generic trait set for bacteria / fungi; each microbe adds its own extras */
const SYM={bact:['毒素','臓器不全','出血熱','神経麻痺'],fungus:['毒成分','肝臓障害','内臓出血','神経毒'],virus:['発熱・咳','肺炎','重症肺炎','多臓器不全']};
export function gen(s){
 const L=[];
 if(s.kind==='virus')L.push(T('air','飛沫・エアロゾル','咳やくしゃみ、会話で広がる',12,'inf',{inf:.05}),T('contact','接触感染','手や物の表面から広がる',9,'inf',{inf:.03}),T('asym','無症状の感染者','症状がなくても人にうつす',12,'inf',{inf:.03,aware:-.1}),T('animal','動物からの飛び火','動物を介して新たな地域へ',14,'inf',{inf:.02,route:.15}));
 else if(s.kind==='bact')L.push(T('air','空気感染','くしゃみや咳で広がる',12,'inf',{inf:.04}),T('water','水系感染','汚染された水から広がる',10,'inf',{inf:.03,w:.15}),T('food','食品汚染','食べ物を介して広がる',9,'inf',{inf:.03}),T('animal','動物媒介','ネズミや鳥が運ぶ',14,'inf',{inf:.02,route:.15}));
 else L.push(T('spore','胞子飛散','風に乗って胞子が飛ぶ',12,'inf',{inf:.05,route:.1}),T('hypha','菌糸ネットワーク','地下や食材の中で広がる',12,'inf',{inf:.04,w:.2}),T('table','食卓に定着','料理を通じて広がる',10,'inf',{inf:.04}));
 L.push(...TRAVEL,...ENV,T('res1','耐性 Ⅰ','駆除や薬が効きにくくなる',20,'res',{res:.35}),T('res2','耐性 Ⅱ','対策を何度もくぐり抜ける',34,'res',{res:.4},'res1'),T('stealth','目立たない','気づかれにくくなる',10,'sym',{aware:-.2}));
 if(s.rec>0)L.push(T('evade','免疫回避','感染者が回復できなくなる',15,'sym',{rec:-s.rec}));
 const y=SYM[s.kind];
 L.push(T('tox',y[0],'死者が出始める',12,'sym',{sev:.006,aware:.2}),T('organ',y[1],'重症化しやすくなる',22,'sym',{sev:.012},'tox'),T('hemo',y[2],'急速に悪化する',35,'sym',{sev:.025},'organ'),T('neuro',y[3],'数日で命を奪う',50,'sym',{sev:.04},'hemo'));
 return L;
}
/* catalog: microbes humans actually use or fear (koji, yeast, lactic acid bacteria, anthrax, botulinum, C. auris ...) plus a few oddities */
const CL=(t,c,h,w)=>({t,c,h,w});
const CAT=[
 {id:'lac',n:'乳酸菌',cat:'細菌',slots: { res: 2 },col:'#b8e06a',kind:'bact',goal:'dom',target:.98,inf:.10,sev:0,rec:0,route:.45,aware:.1,cl:CL(1,.9,.5,.9),cure:'抗菌洗浄の義務化',desc:'ヨーグルトや漬物で広がる善玉菌。酸にも塩にも強い。感染率98%で制覇。',
  ex:[T('yogurt','ヨーグルトブーム','毎朝の習慣になる',10,'inf',{inf:.05}),T('pickle','漬物・チーズ','発酵食品として定着',10,'inf',{inf:.04})],fl:['整腸作用が話題になっている','ヨーグルトが品薄になった','漬物屋に行列ができた']},
 {id:'ace',n:'酢酸菌',cat:'細菌',slots: { res: 2 },col:'#ffd166',kind:'bact',goal:'dom',target:.98,inf:.09,sev:0,rec:0,route:.4,aware:.1,cl:CL(1,.5,1,1),cure:'酢の販売規制',desc:'お酢やコンブチャ、ナタデココを作る菌。酸素が好き。感染率98%で制覇。',
  ex:[T('kombucha','コンブチャ','健康飲料として世界的ブーム',12,'inf',{inf:.05}),T('nata','ナタデココ','ゼリー状のマットで広がる',10,'inf',{inf:.04,route:.1})],fl:['お酢ドリンクが売り切れ','コンブチャの瓶が各地で膨らんでいる']},
 {id:'vib',n:'コレラ菌',cat:'細菌',slots: { res: 2, sym: 5 },col:'#4cc9f0',kind:'bact',goal:'kill',inf:.10,sev:.004,rec:.01,route:.35,aware:1,cl:CL(.8,.4,1.2,1.3),cure:'経口補水と抗菌薬',desc:'汚れた水で広がり、激しい下痢をもたらす。暑く湿った土地が得意。',
  ex:[T('flood','洪水で拡散','水害のあとに爆発的に増える',12,'inf',{inf:.05,w:.2})],fl:['浄水設備の不足が問題になっている','経口補水液が足りない']},
 {id:'ant',n:'炭疽菌',cat:'細菌',slots: { sym: 5 },col:'#c77dff',kind:'bact',goal:'kill',inf:.06,sev:.006,rec:.01,route:.3,aware:.9,res0:.3,cl:CL(1,.8,.8,.8),cure:'炭疽ワクチン',desc:'芽胞をつくり土の中で何十年も生きる。広がりは遅いが駆除しにくい。',
  ex:[T('longspore','芽胞の長期生存','土の中で何十年も耐える',18,'res',{res:.3,c:.2,h:.2}),T('wool','羊毛や皮革に便乗','家畜製品と一緒に運ばれる',12,'inf',{route:.25,inf:.02})],fl:['家畜の突然死が相次いでいる','汚染された土地が立入禁止になった']},
 {id:'bot',n:'ボツリヌス菌',cat:'細菌',slots: { res: 2, sym: 5 },col:'#ff9f1c',kind:'bact',goal:'kill',inf:.06,sev:.008,rec:.005,route:.35,aware:.8,cl:CL(1,.6,.8,1),cure:'抗毒素血清',desc:'缶詰や瓶詰めの中で毒素をつくる。感染力は低いが毒が強い。',
  ex:[T('can','缶詰・瓶詰め','酸素のない容器の中で増える',10,'inf',{inf:.05}),T('honeyb','はちみつに紛れる','乳児食品にも入り込む',12,'inf',{inf:.03,aware:-.1})],fl:['缶詰の回収命令が出た','自家製の瓶詰めに注意喚起']},
 {id:'koji',n:'麹菌',cat:'菌類',slots: { res: 2 },col:'#f2e8cf',kind:'fungus',goal:'dom',target:.95,inf:.09,sev:0,rec:0,route:.4,aware:.15,cl:CL(1,.5,.8,1.4),cure:'発酵食品の規制',desc:'味噌・醤油・日本酒を作るカビ。蒸し米や大豆を伝って広がる。感染率95%で制覇。',
  ex:[T('miso','味噌・醤油','毎日の食卓に入り込む',10,'inf',{inf:.05}),T('sake','日本酒・甘酒','酒蔵から広がる',10,'inf',{inf:.04})],fl:['味噌汁の味が変わったと話題','酒蔵に見学者が殺到している']},
 {id:'yea',n:'酵母',cat:'菌類',slots: { res: 2 },col:'#f4a261',kind:'fungus',goal:'dom',target:.98,inf:.11,sev:0,rec:0,route:.45,aware:.1,cl:CL(1,.6,.9,1.1),cure:'発酵禁止令',desc:'パン・ビール・ワインを膨らませる単細胞の菌。感染率98%で制覇。',
  ex:[T('bread','パンづくり','パン屋から広がる',10,'inf',{inf:.05}),T('beer','ビール・ワイン','宴会で一気に広がる',10,'inf',{inf:.05,aware:.1})],fl:['パン屋の前に行列ができた','居酒屋が満席続き']},
 {id:'pen',n:'青カビ',cat:'菌類',slots: { env: 3, res: 2 },col:'#4895ef',kind:'fungus',goal:'dom',target:.95,inf:.09,sev:0,rec:0,route:.4,aware:.3,cl:CL(1,.9,.6,1.2),cure:'防カビ剤',desc:'チーズに青い模様を作る。冷蔵庫の中でも育つ。感染率95%で制覇。',
  ex:[T('cheese','青カビチーズ','高級食材として広がる',10,'inf',{inf:.04}),T('fridge','冷蔵庫でも育つ','低温でも活動する',10,'env',{c:.4})],fl:['冷蔵庫の奥で青いものが見つかった','チーズ専門店が増えた']},
 {id:'can',n:'カンジダ・アウリス',cat:'菌類',slots: { res: 2, sym: 5 },col:'#e5383b',kind:'fungus',goal:'kill',inf:.07,sev:.003,rec:.008,route:.4,aware:.7,res0:.4,cl:CL(1,.6,1,.8),cure:'新型抗真菌薬',desc:'病院内で広がる薬の効きにくい酵母。免疫が弱い人から倒れていく。',
  ex:[T('hospital','病院に定着','医療現場で広がる',12,'inf',{inf:.05}),T('catheter','医療器具に付着','カテーテルから体内へ',10,'inf',{inf:.03})],fl:['病院で院内感染が相次いでいる','消毒が効かないと報告された']},
 {id:'cor',n:'冬虫夏草',cat:'変わり種',slots: { res: 2 },col:'#d4a373',kind:'fungus',goal:'kill',inf:.07,sev:.003,rec:0,route:.35,aware:.8,cl:CL(1,.6,.6,1.4),cure:'駆除胞子ブロッカー',desc:'アリを操る菌が人間に適応したら、という創作。宿主を操って広がる。',
  ex:[T('zombie','宿主を操る','行動を変えて広げさせる',22,'inf',{inf:.06,sev:.002,aware:.3}),T('insect','昆虫に運ばせる','虫が胞子を拡散する',12,'inf',{route:.2,inf:.02})],fl:['「ふらふら歩く人」の目撃談が増えた','森で動かなくなったアリが大量に見つかった']},
 {id:'mat',n:'松茸',cat:'菌類',slots: { res: 2 },col:'#c9a66b',kind:'fungus',goal:'dom',target:.9,inf:.07,sev:0,rec:0,route:.35,aware:.3,cl:CL(1,.8,.4,1),cure:'山林立入禁止',desc:'赤松の根と共生する高級きのこ。人類の90%に定着で制覇。',
  ex:[T('luxury','高級食材として流通','贈答品にされて運ばれる',14,'inf',{route:.3}),T('pine','赤松林に定着','共生して広がる',10,'inf',{inf:.04,c:.3})],fl:['松茸が高値で取引されている','山の持ち主が入山を禁止した']},
 {id:'shi',n:'シイタケ',cat:'菌類',slots: { res: 2 },col:'#b08968',kind:'fungus',goal:'dom',target:.95,inf:.09,sev:0,rec:0,route:.4,aware:.2,cl:CL(1,.7,.6,1.3),cure:'原木の伐採禁止',desc:'原木栽培で全国に広がる。乾燥しても保存できる。感染率95%で制覇。',
  ex:[T('logs','原木栽培','栽培所が増える',10,'inf',{inf:.05}),T('dried','乾燥保存','長距離輸送に強くなる',10,'inf',{route:.2,h:.3})],fl:['干ししいたけが贈答品に人気','出汁の味が変わった']},
 {id:'slm',n:'粘菌',cat:'変わり種',slots: { res: 2 },col:'#ffd60a',kind:'fungus',goal:'dom',target:.9,inf:.08,sev:0,rec:0,route:.5,aware:.1,cl:CL(1,.6,.7,1.3),cure:'黄色い塊の撤去命令',desc:'脳がないのに迷路を解く黄色い生き物。自分で動いて広がる。感染率90%で制覇。',
  ex:[T('maze','最短ルートを見つける','交通網をたどって移動する',14,'inf',{route:.3}),T('crawl','自力で移動する','ゆっくり這い回る',10,'inf',{inf:.04})],fl:['公園で黄色い塊が見つかった','「迷路を解いた」と動画が話題']},
 {id:'glow',n:'ヤコウタケ',cat:'変わり種',slots: { res: 2 },col:'#7bf1a8',kind:'fungus',goal:'dom',target:.9,inf:.08,sev:0,rec:0,route:.35,aware:.5,cl:CL(1,.5,.7,1.5),cure:'夜間消灯令',desc:'夜に光るきのこ。きれいで人が集まるが、目立つのですぐ見つかる。',
  ex:[T('glow','夜に光る','人を引き寄せて広がる',10,'inf',{inf:.06,aware:.2}),T('lamp','観光名所になる','観光客が持ち帰る',12,'inf',{route:.25})],fl:['夜の森が光ると話題になった','幻想的な写真がSNSに溢れている']}
];
for(const s of CAT)ORGS[s.id]={...s,traits:[...gen(s),...s.ex],flavor:s.fl};
for(const k of Object.keys(ORGS))ORGS[k].id=k;
export const CATS=['すべて','細菌','菌類','変わり種','自作'];
/* GENE LINK(オリジナル菌の作成ページ)で作った突然変異個体を、ゲームの菌に変換する。
   m: { name, color, generation, threat, rarity, resistance, complexity }(各0〜100)
   脅威度 → 感染力(と、人類を滅ぼす場合の致死性) / 希少度 → 見つかりにくさ・国境突破
   環境耐性 → 薬剤耐性と気候への適応 / 構造複雑度 → 拡散力と回復されにくさ */
export function buildFromMutant(m,{goal}){
 const t=m.threat/100,r=m.rarity/100,s=m.resistance/100,c=m.complexity/100;
 const o={id:'cus',n:'突然変異菌',cat:'自作',col:m.color,kind:'bact',goal,target:.95,slots:{res:2,sym:5},
  inf:.06+.07*t,sev:goal==='kill'?.002+.013*t:0,rec:.02*(1-c),route:.25+.3*c,aware:1.1-.8*r,
  res0:.5*s,sneak0:r>.6?Math.min(.5,(r-.6)*1.25):0,
  cl:{t:.6+.4*s,c:.45+.4*s,h:.45+.4*s,w:.45+.4*s},
  cure:'特効薬',desc:'あなたが作った菌「'+m.name+'」(第'+m.generation+'世代)。'};
 // 固有特性の補正(以前に作った菌には quirks がない)
 for(const q of m.quirks||[])for(const [k,v] of Object.entries(q.fx)){
  if(k in o.cl)o.cl[k]+=v;else o[k]=Math.max(0,o[k]+v);
 }
 o.aware=Math.max(.02,o.aware);o.sneak0=Math.min(1,o.sneak0);
 o.traits=gen(o);return o;
}
export const GRP={inf:'感染経路',env:'環境適応',res:'耐性',sym:'症状'};
export const FLAVOR={
 bac:['各地の病院が満床になっている','抗生物質の在庫が足りない','研究者「これは新種の細菌だ」','マスクが店頭から消えた'],
 nat:['スーパーから納豆が消えた','「ねばねばが止まらない」とSNSで話題','朝食に納豆を食べる人が急増','納豆専門店に行列ができた'],
 mus:['公園にきのこが大量発生している','森林保護団体が警鐘を鳴らす','きのこ料理店が連日満席','庭先に見慣れないきのこが生えた'],
 psn:['「見慣れないきのこは食べないで」と注意喚起','救急外来に中毒患者が殺到','きのこ狩りが全面禁止に','市場から野生きのこが撤去された']
};
export const FLAVOR_RES=['国連が緊急会議を招集した','専門家が警戒を呼びかけている','製薬会社が増産に入った','各国が感染者数の公表を始めた'];
