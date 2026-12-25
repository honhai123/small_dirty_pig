const {min,max,hypot}=require('./util');

// ========== 关卡表 ==========
// 0 到 59 是闯关模式（6 章，每章 10 关，第 1 关是教学），60 到 69 是高手关。
// 时间单位秒，距离单位约等于手机像素；位置写成 [x, y]，x 是 0~400，y 是场地高度的比例 0~1。
//
// 农夫参数：speed 走路速度 / wind 预备时间 / lock 锁定后留给玩家躲的时间 / cool 两次攻击的间隔 / len 水柱长度
//          lead 预判 / wash 冲掉泥的速度 / atks 攻击顺序（jet 直射 charge 扑人 sweep 横扫 lob 抛水球）
// 其他：gain 沾泥速度 / drain 泥潭能滚多久 / hp 最后一步能被冲几次 / hard 高手关规则（一次都不能被冲）
const RG={wind:.9,lock:.5,cool:1,speed:85,dist:520,atks:['jet']};
const BASE={fs:['uncle'],speed:70,pref:138,wind:.95,lock:.42,cool:1.4,first:2.4,len:260,lead:.08,wash:2,gain:.0068,cv:290,drain:1300,atks:['jet','jet','charge'],
 pools:[[100,.26,66,45],[300,.53,68,46],[112,.83,70,47]],obs:[[296,.25,'hay'],[196,.655,'hay']]};

// ---------- 闯关模式 ----------
// 场地布局：p 泥潭，o 草垛（雨雪天会变成树），py 小猪出生点。关卡里写 '-3' 表示第 3 种布局左右翻转
const MAP=[
 {p:[[200,.6]],o:[[70,.3],[330,.88]],py:.25},
 {p:[[100,.28],[300,.76]],o:[[200,.53]],py:.35},
 {p:[[100,.22],[300,.5],[100,.78]],o:[[290,.2]],py:.36},
 {p:[[200,.28],[200,.8]],o:[[70,.55],[330,.55]],py:.54},
 {p:[[92,.5],[308,.5]],o:[[200,.62],[200,.22]],py:.42},
 {p:[[200,.52]],o:[[75,.3],[325,.3],[75,.78],[325,.78]],py:.25},
 {p:[[92,.78],[308,.78]],o:[[200,.7],[200,.3]],py:.5},
 {p:[[100,.3],[300,.3]],o:[[200,.55],[80,.7],[320,.7]],py:.42},
 {p:[[200,.8]],o:[[110,.45],[200,.45],[290,.45]],py:.25},
 {p:[[95,.25],[305,.42],[180,.82]],o:[[80,.55]],py:.48},
 {p:[[305,.7],[105,.38]],o:[[200,.78],[260,.25]],py:.52}
];
const CH=[ // 章节
 {name:'农家小院',c:'#5fae3f'},{name:'洒水菜园',c:'#2f9a6b'},{name:'狗狗晒场',c:'#d9801e'},
 {name:'风雨雪天',c:'#4b86b5'},{name:'黑夜偷泥',c:'#27356e'},{name:'大闹农场',c:'#b8402f'},{name:'高手关',c:'#5c0f0c'}
];
// 每种场景的专属玩法。第一次遇到时屏幕上方会一直提示，用过一次就不再出现
const TEACH={
 leaf:['钻进草堆或落叶堆','农夫和狗狗就找不到你'],
 valve:['泥坑是干的！踩红色水阀','开水把它浇湿再滚'],
 hose:['泥坑快干了，引农夫朝它喷水','就会有新的泥'],
 ball:['把球撞出去','狗狗会去追球，不来舔你'],
 chase:['太阳会晒干泥潭','冒泡的地方就是下一个'],
 rain:['下雨先躲到树下','雨停后冒出的新泥坑滚得最快'],
 snow:['泥潭结冰了','先在雪地上滚成大雪球，再去撞碎它'],
 wind:['大风会吹跑农夫的帽子','趁他追帽子，赶快滚泥'],
 fly:['天太黑了，找到泥潭','碰一下萤火虫就能照亮农场']
};
// 每行一关：[场景, 布局, 机关, 开场提示]
// 农夫：nap 睡着的 / fs 醒着的 / boss 章末关（最后会暴怒）
// 场景玩法：leaf 藏身的草堆 / valve 水阀和干泥坑 / pit:2 半干的泥坑，靠农夫的水来浇 / dog 狗 / ball 球 / chase 轮流晒干的泥潭
//          rain 下雨和雨后泥坑 / ice 结冰的泥潭和滚雪球 / wind2 大风 / night 黑夜 / flies 萤火虫 / spr 自动洒水器
const ROWS=[
 ['farm',0,{tut:1},'学会滚泥、躲水和滚满全身'],
 ['farm',1,{},'今天没人管，随便滚'],
 ['farm',2,{nap:1},'农夫睡着了，别在圈里待太久'],
 ['farm',3,{fs:['old']},'水管鼓起来，就是要喷水了'],
 ['autumn',2,{fs:['old'],leaf:2},'落叶堆里可以藏猪'],
 ['autumn',5,{nap:2},'绕开睡觉的农夫'],
 ['autumn',7,{fs:['old'],atks:['charge']},'他会扑过来，引他撞草垛'],
 ['autumn',9,{fs:['uncle'],leaf:3},'滚几下，藏一会儿'],
 ['farm',6,{fs:['uncle'],ball:1},'拿球砸他试试'],
 ['autumn',-10,{fs:['uncle'],leaf:2,boss:1},'章末关：最后农夫会发火'],

 ['garden',1,{valve:1},'泥坑都干了，先去开水'],
 ['garden',4,{valve:1},'开水的时候离远一点'],
 ['garden',3,{fs:['old'],pit:2},'没有水阀？让农夫来浇'],
 ['garden',2,{valve:1,nap:1},'开水声吵不醒他'],
 ['garden',5,{spr:2},'黄灯亮了就要洒水'],
 ['garden',-10,{valve:1,fs:['old']},'一边开水，一边躲水'],
 ['garden',7,{fs:['uncle'],pit:2,leaf:1},'骗他把泥坑浇满'],
 ['garden',-1,{valve:1,nap:2},'轻手轻脚去开水'],
 ['garden',6,{valve:1,leaf:2,fs:['old']},'草丛里躲一躲，等水浇好'],
 ['garden',10,{valve:1,fs:['uncle'],boss:1},'章末关：最后农夫会发火'],

 ['yard',3,{dog:1,ball:1},'狗狗最喜欢追球'],
 ['sun',1,{chase:1},'泥潭轮流晒干，追着它跑'],
 ['yard',-1,{dog:1,ball:1,nap:1},'把球踢远一点'],
 ['sun',2,{chase:1},'三个泥潭，看哪里冒泡'],
 ['yard',9,{dog:1,ball:1,fs:['old']},'球也能砸中农夫'],
 ['sun',-10,{chase:1,nap:1},'别为了赶路吵醒他'],
 ['yard',4,{dog:1,leaf:2},'今天没有球，躲草丛吧'],
 ['sun',7,{chase:1,fs:['old']},'一边追泥，一边躲水'],
 ['yard',-2,{dog:1,ball:1,nap:2},'小心球别砸到睡觉的人'],
 ['sun',9,{chase:1,dog:1,ball:1,fs:['uncle'],boss:1},'章末关：最后农夫会发火'],

 ['rain',5,{rain:1},'雨停以后有惊喜'],
 ['snow',1,{ice:1,fs:['old']},'大雪球能撞碎冰，也能撞飞农夫'],
 ['autumn',2,{wind2:1,fs:['old']},'今天风很大，帽子要戴好'],
 ['rain',0,{rain:1,nap:1},'等雨停，追新泥坑'],
 ['snow',4,{ice:1,nap:3},'雪地保龄球，三个都能撞'],
 ['autumn',-1,{wind2:1,fs:['uncle','old']},'两顶帽子一起飞'],
 ['rain',8,{rain:1,fs:['old']},'树干也能挡水'],
 ['snow',2,{ice:1,fs:['santa'],atks:['lob','jet']},'雪球大战'],
 ['autumn',9,{wind2:1,leaf:2,fs:['uncle']},'顺着风滚得更快'],
 ['hsnow',6,{ice:1,wind2:1,fs:['santa'],boss:1},'章末关：风雪一起来'],

 ['night',1,{night:1,flies:3},'萤火虫会帮你照路'],
 ['night',5,{night:1,flies:3,nap:2},'黑灯瞎火，别踩到农夫'],
 ['night',2,{night:1,flies:2,fs:['uncle']},'躲开手电筒的光'],
 ['night',4,{night:1,leaf:3,fs:['uncle']},'他照过来，就钻草丛'],
 ['night',3,{night:1,flies:2,valve:1},'摸黑找水阀'],
 ['night',7,{night:1,flies:2,fs:['old'],nap:1},'一个醒着，一个睡着'],
 ['night',-9,{night:1,leaf:3,fs:['old','uncle']},'两支手电筒'],
 ['night',6,{night:1,flies:3,dog:1,ball:1},'狗狗在黑暗里也看得见'],
 ['night',-2,{night:1,flies:2,leaf:2,fs:['uncle']},'滚泥有声音，听到他会转头'],
 ['night',10,{night:1,flies:2,leaf:2,fs:['uncle'],boss:1},'章末关：最后农夫会发火'],

 ['dusk',3,{fs:['uncle','old'],pit:2},'两个农夫轮流帮你浇泥'],
 ['hgarden',1,{valve:1,dog:1,ball:1},'狗狗追球，你去开水'],
 ['hsun',2,{chase:1,fs:['uncle'],leaf:2},'追泥潭，躲农夫'],
 ['hsnow',5,{ice:1,nap:3,fs:['santa']},'撞飞一个算一个'],
 ['autumn',-10,{wind2:1,dog:1,ball:1,fs:['old']},'风会把球也吹走吗'],
 ['rain',4,{rain:1,dog:1,ball:1},'雨后满地都是泥'],
 ['hgarden',9,{valve:1,leaf:2,fs:['uncle']},'开水，躲好，再滚'],
 ['hsnow',-1,{ice:1,wind2:1,fs:['uncle','old']},'帽子飞了，人也撞飞了'],
 ['hsun',7,{chase:1,dog:1,ball:1,nap:1},'最热闹的一天'],
 ['hell',-2,{fs:['hell','old'],dog:1,ball:1,leaf:1,boss:1},'最后一关，全员出动']
];
const SONGS={farm:0,autumn:1,garden:2,yard:3,sun:4,rain:5,snow:6,night:7,dusk:8,hell:9,hgarden:2,hsnow:6,hsun:4};
const HREF=465; // 摆苹果、洒水器时假设的场地高度

// 在空地上找位置：离 far 里的每个 [x,y,距离] 都够远。用关卡号做种子，所以每次摆出来都一样
function spots(seed,n,far,gap,y0=.12,y1=.95){
 let s=seed*7919+17;const r=()=>(s=s*16807%2147483647)/2147483647,out=[];
 for(let t=0;t<4000&&out.length<n;t++){const g=gap*(1-t/5200),x=45+r()*310,y=y0+r()*(y1-y0);
  if(far.every(q=>hypot(x-q[0],(y-q[1])*HREF)>q[2])&&out.every(q=>hypot(x-q[0],(y-q[1])*HREF)>g))out.push([x|0,+y.toFixed(3)])}
 return out;
}
const mixv=(a,b,t)=>+(a+(b-a)*t).toFixed(4);
function casual([theme,map,m,tip],i){ // 把一行展开成完整关卡；d 从 0 到 1，越往后稍微难一点，每章开头会松一口气
 const ch=i/10|0,n=i%10,d=min(1,ch*.12+n*.035+(m.boss?.06:0)),flip=map<0,M=MAP[Math.abs(map)],X=x=>flip?400-x:x,v=(a,b)=>mixv(a,b,d);
 const wet=m.rain,pools=M.p.map(([x,y])=>[X(x),y,m.tut?90:80,m.tut?62:55]),obs=m.tut?[]:M.o.map(([x,y])=>[X(x),y,wet?'tree':'hay']);
 const start=[200,M.py,85],walls=[...pools.map(p=>[p[0],p[1],100]),...obs.map(o=>[o[0],o[1],70])];
 const O=obs.map(o=>[o[0],o[1],62]),S0=[200,M.py,80];
 // 有水阀时，每个泥坑旁边配一个洒水器；水阀放在水冲不到的地方
 let spr;if(m.valve){spr=[];pools.forEach(([x,y],j)=>{for(let a=0;a<24;a++){const t=(a%2?-1:1)*(a>>1)*.27+(x<200?0:3.14),u=x+Math.cos(t)*122,w=y+Math.sin(t)*100/HREF;if(u>45&&u<355&&w>.14&&w<.93&&[...O,S0,...pools.map(p=>[p[0],p[1],86]),...spr.map(q=>[q[0],q[1],70])].every(q=>hypot(u-q[0],(w-q[1])*HREF)>q[2])){spr.push([u|0,+w.toFixed(3),j*1.1]);break}}})}
 else spr=spots(i+100,m.spr||0,[...O,...pools.map(p=>[p[0],p[1],88]),[200,M.py,110]],150,.2,.9).map((q,j)=>[...q,j*3]);
 const pf=pools.map(p=>[p[0],p[1],98]),sf=spr.map(q=>[q[0],q[1],112]);
 const valve=m.valve?spots(i+400,1,[...pf,...O,...sf,[200,M.py,60]],1,.1,.95)[0]:null;
 const VF=valve?[[...valve,70]]:[];
 const ball=m.ball?spots(i+500,1,[...pools.map(p=>[p[0],p[1],70]),...O,...sf,...VF,[200,M.py,70]],1,.25,.8)[0]:null;
 const leaf=spots(i+600,m.leaf||0,[...pf,...O.map(o=>[o[0],o[1],75]),...sf,...VF,[200,M.py,70],...(ball?[[...ball,55]]:[])],130,.12,.93);
 const naps=spots(i+200,m.nap||0,[...walls,...spr.map(q=>[q[0],q[1],80]),...VF.map(q=>[q[0],q[1],110]),...leaf.map(q=>[q[0],q[1],70]),[200,M.py,125]],120,.14,.95);
 const flies=spots(i+700,m.flies||0,[...pools.map(p=>[p[0],p[1],92]),...O,...naps.map(q=>[q[0],q[1],105]),...leaf.map(q=>[q[0],q[1],70]),...VF,[200,M.py,60]],140,.12,.92);
 const kinds=['leaf','valve','ball','chase','rain','flies'].filter(k=>m[k]&&(k!=='ball'||m.dog)).map(k=>k==='flies'?'fly':k).concat(m.pit?['hose']:[],m.ice?['snow']:[],m.wind2?['wind']:[]);
 const apples=m.tut?[]:spots(i+300,3,[...obs.map(o=>[o[0],o[1],62]),...naps.map(q=>[q[0],q[1],68]),...spr.map(q=>[q[0],q[1],50]),...VF,...leaf.map(q=>[q[0],q[1],50]),...flies.map(q=>[q[0],q[1],45]),start],150,.1,.96);
 const fight={speed:v(48,78),wind:v(1.5,.95),lock:v(.85,.48),cool:v(2.4,1.4),lead:0};
 return{...BASE,name:CH[ch].name,c:CH[ch].c,theme,tip,song:m.tut?10:SONGS[theme],hp:3,fs:[],atks:['jet'],first:v(3,1.8),len:v(220,260),wash:v(.8,1.4),gain:v(.005,.0032),cv:230,drain:4000,
  ...fight,...m,...(m.rain?{gain:v(.0036,.0024)}:{}),py:M.py,pools,obs,spr,naps,apples,valve,ball,leaf,flies,kinds,pit:m.valve?1:m.pit||0,sun:m.chase?.004:0,rainFade:.045,lick:m.ball?.3:.18,dogV:m.ball?245:205,frozen:m.ice,sprW:.7,
  rage:{...fight,cool:fight.cool*(m.boss?.8:1),speed:fight.speed*(m.boss?1.2:1),dist:m.boss?460:v(300,440),atks:m.boss?['jet','jet','charge']:m.atks||['jet']},
  ...(m.tut?{fs:['old'],speed:60,wind:1.7,lock:1,cool:1.6,first:1,len:260,gain:.0085}:{}),hold:m.boss?2.4:0};
}

// ---------- 高手关：保留最早的高难度玩法，最后一步一次都不能被冲到 ----------
const HARD=[
 {song:5,name:'雷雨天',s:'雷雨',c:'#4b7f95',theme:'rain',tip:'下雨会冲掉泥，快躲到大树下',rain:1,speed:80,wind:.9,lock:.4,cool:1.3,gain:.0078,atks:['jet','sweep','charge'],
  pools:[[92,.3,64,44],[312,.46,62,43],[110,.86,66,45]],obs:[[206,.33,'tree'],[196,.68,'tree']],rage:{...RG,wind:.92,lock:.5,cool:1}},
 {song:6,name:'下雪啦',s:'雪地',c:'#5aa2d8',theme:'snow',tip:'雪地打滑，要提前刹车',ice:1,fs:['santa'],speed:82,wind:.92,lock:.44,cool:1.25,atks:['lob','jet','charge'],rage:{...RG,wind:.95,lock:.54,cool:1.1,dist:380,atks:['jet','lob']}},
 {song:7,name:'黑夜偷泥',s:'黑夜',c:'#27356e',theme:'night',py:.6,tip:'滚泥有声音，农夫还会猛回头',night:1,speed:122,wind:.62,lock:.28,cool:.55,lead:.18,wash:4,gain:.0043,atks:['jet','charge','sweep'],
  pools:[[88,.26,60,42],[312,.4,60,42],[100,.68,60,42],[300,.86,62,42]],obs:[[212,.24,'hay'],[196,.52,'hay'],[196,.8,'hay']],rage:{...RG,wind:.86,lock:.46,cool:1.2,speed:95,dist:500,atks:['jet','sweep']}},
 {song:8,name:'双人夹击',s:'双人',c:'#d4573f',theme:'dusk',tip:'站在两个农夫中间，让他们互相喷',fs:['uncle','old'],speed:80,wind:.9,lock:.38,cool:1.6,first:1.8,lead:.1,wash:2.3,gain:.0072,atks:['jet','charge','jet','sweep'],rage:{...RG,wind:.9,lock:.46,cool:1.35,dist:850,atks:['jet','jet','charge']}},
 {song:9,name:'地狱农夫',s:'地狱',c:'#8c1712',theme:'hell',tip:'没有机关，只有一个很凶的农夫',fs:['hell'],speed:105,pref:135,wind:.68,lock:.27,cool:.6,first:1.6,len:300,lead:.22,wash:3.4,gain:.0088,cv:360,drain:850,atks:['jet','sweep','lob','charge','jet'],onePool:true,
  rage:{wind:.58,lock:.29,cool:.36,speed:125,dist:1050,atks:['jet','lob','sweep','jet','charge']}},
 {song:11,name:'疯狗菜园',s:'狗园',c:'#5b3a8c',theme:'hgarden',py:.58,tip:'洒水器和大黄狗一起上',fs:['hell'],dog:1,spr:[[196,.42,0],[214,.8,3]],speed:88,wind:.78,lock:.33,cool:.95,first:2,len:280,lead:.15,wash:2.8,gain:.0078,cv:330,drain:1000,atks:['jet','lob','charge','jet'],
  pools:[[96,.27,64,44],[306,.56,64,44],[106,.68,64,44]],obs:[[250,.24,'hay']],rage:{wind:.62,lock:.3,cool:.42,speed:112,dist:1050,atks:['jet','lob','sweep']}},
 {song:12,name:'暴风雪',s:'风雪',c:'#3c6e9e',theme:'hsnow',tip:'脚下打滑，还要赶在暴风雪前躲到树下',ice:1,rain:1,fs:['santa'],speed:92,wind:.78,lock:.35,cool:.9,len:280,lead:.14,wash:2.4,gain:.0094,cv:320,drain:1000,atks:['lob','jet','sweep','charge'],
  pools:[[92,.3,64,44],[312,.46,62,43],[110,.86,66,45]],obs:[[206,.33,'tree'],[196,.68,'tree']],rage:{wind:.66,lock:.33,cool:.5,speed:105,dist:850,atks:['jet','lob','sweep']}},
 {song:13,name:'黑夜双煞',s:'双煞',c:'#1a1f4a',theme:'night',py:.6,tip:'两支手电筒，别被夹在中间',night:1,fs:['hell','uncle'],speed:105,wind:.74,lock:.34,cool:1,lead:.14,wash:3,gain:.0058,cv:320,atks:['jet','charge','jet','sweep'],
  pools:[[88,.26,60,42],[312,.4,60,42],[100,.68,60,42],[300,.86,62,42]],obs:[[212,.24,'hay'],[196,.52,'hay'],[196,.8,'hay']],rage:{wind:.66,lock:.33,cool:.65,speed:108,dist:1300,atks:['jet','jet','charge']}},
 {song:14,name:'烈日狂奔',s:'狂奔',c:'#c4521a',theme:'hsun',py:.33,tip:'泥一直在晒干，农夫一直在冲过来',sun:.03,fs:['hell'],speed:100,wind:.7,lock:.3,cool:.55,len:280,lead:.18,wash:2.8,gain:.0085,cv:390,drain:800,atks:['charge','charge','jet','charge','sweep'],
  pools:[[92,.3,62,43],[304,.44,64,44],[110,.82,66,45]],obs:[[196,.5,'hay'],[214,.72,'hay']],rage:{wind:.56,lock:.28,cool:.38,speed:125,dist:1250,atks:['jet','charge','sweep']}},
 {song:15,name:'全员出动',s:'全员',c:'#5c0f0c',theme:'hell',py:.58,tip:'两个农夫、大黄狗、洒水器，祝你好运',fs:['hell','old'],dog:1,spr:[[200,.42,0]],speed:88,wind:.8,lock:.35,cool:1.25,first:2,len:280,lead:.14,wash:2.8,gain:.0088,cv:330,drain:1100,atks:['jet','lob','jet','charge'],onePool:true,
  obs:[[296,.27,'hay'],[196,.72,'hay']],rage:{wind:.68,lock:.34,cool:.75,speed:104,dist:1250,atks:['jet','lob','jet']}}
].map((l,n)=>({...BASE,naps:[],apples:[],...l,hard:1,hp:1,hold:3+min(n+5,9)*.12,rainFade:.1,lick:.42,dogV:232,sprW:.95}));

const LV=[...ROWS.map(casual),...HARD].map(l=>({...l,pools:l.pools.map(([x,y,a,b])=>[x,y,max(a,70),max(b,49)])}));
// 最后阶段只有剩下的那一块压在泥里滚动才涨进度；dist 是压着泥要滚的总距离
const BUTT=.5,ASSIST=.3;
for(const l of LV)l.rage={...l.rage,dist:l.rage.dist*BUTT};
const MAIN=ROWS.length; // 从这个编号开始是高手关
const lvName=i=>i<MAIN?`第 ${i+1} 关`:`高手关 ${LV[i].name}`;
const BIG=[90,62]; // 最后阶段每个泥潭至少这么大
const NAP=88; // 睡着的农夫能听到多远
const RAGE=.95,R=30,VMAX=265,VEASY=300; // 小猪速度：高手关 / 闯关模式
module.exports={LV,CH,TEACH,MAIN,lvName,ASSIST,BIG,NAP,RAGE,R,VMAX,VEASY};
