const {min,max}=require('./util');

// ---------- 关卡表：每关的场景、机关和农夫都在这里（时间单位秒，距离单位约等于手机像素） ----------
// wind 预备时间 / lock 锁定后留给玩家躲的时间 / cool 两次攻击的间隔 / lead 预判 / wash 冲掉泥的速度 / gain 沾泥速度
const BASE={fs:['uncle'],speed:70,pref:138,wind:.95,lock:.42,cool:1.4,first:2.4,len:260,lead:.08,wash:2,gain:.0068,cv:290,drain:1300,atks:['jet','jet','charge'],
 pools:[[100,.26,66,45],[300,.53,68,46],[112,.83,70,47]],obs:[[296,.25,'hay'],[196,.655,'hay']]};
const lvName=i=>i===10?'教学关':i<10?`第${i+1}关 ${LV[i].name}`:`高手关 ${LV[i].name}`,BUTT=.5,ASSIST=.3,RG={wind:.9,lock:.5,cool:1,speed:85,dist:520,atks:['jet']};
const LV=[
 {name:'农家小院',s:'小院',c:'#5fae3f',theme:'farm',tip:'躲开打瞌睡的老大爷',fs:['old'],speed:48,wind:1.15,lock:.6,cool:2.1,first:3.2,len:230,lead:0,wash:1.5,gain:.0062,cv:250,drain:1700,rage:{wind:1.3,lock:.75,cool:1.9,speed:50,dist:300}},
 {name:'草垛场',s:'草垛',c:'#d99a1e',theme:'autumn',py:.33,tip:'引农夫撞草垛，但草垛会被撞散',speed:62,wind:1.02,lock:.5,cool:1.6,atks:['charge','jet','charge'],
  pools:[[92,.3,62,43],[304,.44,64,44],[110,.82,66,45]],obs:[[205,.2,'hay'],[196,.46,'hay'],[330,.68,'hay'],[214,.72,'hay']],rage:{wind:1.1,lock:.62,cool:1.4,speed:62,dist:380,atks:['jet','charge']}},
 {name:'洒水菜园',s:'菜园',c:'#2f9a6b',theme:'garden',py:.58,tip:'洒水器会转圈，看准空档再过去',speed:62,wind:1.05,lock:.5,cool:1.9,spr:[[196,.42,0],[214,.8,3]],
  pools:[[96,.27,64,44],[306,.56,64,44],[106,.68,64,44]],obs:[[300,.24,'hay']],rage:{wind:1.1,lock:.6,cool:1.5,speed:66,dist:400}},
 {name:'大黄狗',s:'狗狗',c:'#c9713a',theme:'yard',tip:'大黄狗会把你舔干净，快跑！',dog:1,speed:72,cool:1.5,atks:['jet','lob','charge'],obs:[[296,.25,'hay'],[190,.69,'hay']],rage:{...RG,wind:.94,lock:.5,cool:1,dist:640,atks:['jet','lob']}},
 {name:'大晒场',s:'烈日',c:'#ef8a1d',theme:'sun',py:.37,tip:'太阳会晒掉身上的泥，别离开泥潭太久',sun:.016,speed:76,gain:.0075,drain:1500,atks:['jet','charge','jet','sweep'],
  pools:[[84,.24,56,40],[312,.36,58,40],[92,.62,58,40],[300,.85,60,42]],obs:[[200,.5,'hay']],rage:{...RG,dist:440,wind:1.02,lock:.56,cool:1.2}},
 {name:'雷雨天',s:'雷雨',c:'#4b7f95',theme:'rain',tip:'下雨会冲掉泥，快躲到大树下',rain:1,speed:80,wind:.9,lock:.4,cool:1.3,gain:.0078,atks:['jet','sweep','charge'],
  pools:[[92,.3,64,44],[312,.46,62,43],[110,.86,66,45]],obs:[[206,.33,'tree'],[196,.68,'tree']],rage:{...RG,wind:.92,lock:.5,cool:1}},
 {name:'下雪啦',s:'雪地',c:'#5aa2d8',theme:'snow',tip:'雪地打滑，要提前刹车',ice:1,fs:['santa'],speed:82,wind:.92,lock:.44,cool:1.25,atks:['lob','jet','charge'],rage:{...RG,wind:.95,lock:.54,cool:1.1,dist:380,atks:['jet','lob']}},
 {name:'黑夜偷泥',s:'黑夜',c:'#27356e',theme:'night',py:.6,tip:'滚泥有声音，农夫还会猛回头',night:1,speed:122,wind:.62,lock:.28,cool:.55,lead:.18,wash:4,gain:.0043,atks:['jet','charge','sweep'],
  pools:[[88,.26,60,42],[312,.4,60,42],[100,.68,60,42],[300,.86,62,42]],obs:[[212,.24,'hay'],[196,.52,'hay'],[196,.8,'hay']],rage:{...RG,wind:.86,lock:.46,cool:1.2,speed:95,dist:500,atks:['jet','sweep']}},
 {name:'双人夹击',s:'双人',c:'#d4573f',theme:'dusk',tip:'站在两个农夫中间，让他们互相喷',fs:['uncle','old'],speed:80,wind:.9,lock:.38,cool:1.6,first:1.8,lead:.1,wash:2.3,gain:.0072,atks:['jet','charge','jet','sweep'],rage:{...RG,wind:.9,lock:.46,cool:1.35,dist:850,atks:['jet','jet','charge']}},
 {name:'地狱农夫',s:'地狱',c:'#8c1712',theme:'hell',tip:'前九关学的都用上吧',fs:['hell'],speed:105,pref:135,wind:.68,lock:.27,cool:.6,first:1.6,len:300,lead:.22,wash:3.4,gain:.0088,cv:360,drain:850,atks:['jet','sweep','lob','charge','jet'],onePool:true,
  rage:{wind:.58,lock:.29,cool:.36,speed:125,dist:1050,atks:['jet','lob','sweep','jet','charge']}},
 {name:'教学关',s:'教学',c:'#e8708a',theme:'farm',tut:1,tip:'学会滚泥、躲水和滚满全身',py:.3,fs:['old'],speed:60,wind:1.7,lock:1,cool:1.6,first:1,len:260,lead:0,wash:1.2,gain:.0085,drain:1e9,atks:['jet'],pools:[[200,.56,90,62]],obs:[],rage:{dist:330}},
 // 高手关：把前面的机关两两混搭，农夫也更凶
 {name:'疯狗菜园',s:'狗园',c:'#5b3a8c',theme:'hgarden',py:.58,tip:'洒水器和大黄狗一起上',fs:['hell'],dog:1,spr:[[196,.42,0],[214,.8,3]],speed:88,wind:.78,lock:.33,cool:.95,first:2,len:280,lead:.15,wash:2.8,gain:.0078,cv:330,drain:1000,atks:['jet','lob','charge','jet'],
  pools:[[96,.27,64,44],[306,.56,64,44],[106,.68,64,44]],obs:[[250,.24,'hay']],rage:{wind:.62,lock:.3,cool:.42,speed:112,dist:1050,atks:['jet','lob','sweep']}},
 {name:'暴风雪',s:'风雪',c:'#3c6e9e',theme:'hsnow',tip:'脚下打滑，还要赶在暴风雪前躲到树下',ice:1,rain:1,fs:['santa'],speed:92,wind:.78,lock:.35,cool:.9,len:280,lead:.14,wash:2.4,gain:.0094,cv:320,drain:1000,atks:['lob','jet','sweep','charge'],
  pools:[[92,.3,64,44],[312,.46,62,43],[110,.86,66,45]],obs:[[206,.33,'tree'],[196,.68,'tree']],rage:{wind:.66,lock:.33,cool:.5,speed:105,dist:850,atks:['jet','lob','sweep']}},
 {name:'黑夜双煞',s:'双煞',c:'#1a1f4a',theme:'night',py:.6,tip:'两支手电筒，别被夹在中间',night:1,fs:['hell','uncle'],speed:105,wind:.74,lock:.34,cool:1,lead:.14,wash:3,gain:.0058,cv:320,atks:['jet','charge','jet','sweep'],
  pools:[[88,.26,60,42],[312,.4,60,42],[100,.68,60,42],[300,.86,62,42]],obs:[[212,.24,'hay'],[196,.52,'hay'],[196,.8,'hay']],rage:{wind:.66,lock:.33,cool:.65,speed:108,dist:1300,atks:['jet','jet','charge']}},
 {name:'烈日狂奔',s:'狂奔',c:'#c4521a',theme:'hsun',py:.33,tip:'泥一直在晒干，农夫一直在冲过来',sun:.03,fs:['hell'],speed:100,wind:.7,lock:.3,cool:.55,len:280,lead:.18,wash:2.8,gain:.0085,cv:390,drain:800,atks:['charge','charge','jet','charge','sweep'],
  pools:[[92,.3,62,43],[304,.44,64,44],[110,.82,66,45]],obs:[[196,.5,'hay'],[214,.72,'hay']],rage:{wind:.56,lock:.28,cool:.38,speed:125,dist:1250,atks:['jet','charge','sweep']}},
 {name:'全员出动',s:'全员',c:'#5c0f0c',theme:'hell',py:.58,tip:'两个农夫、大黄狗、洒水器，祝你好运',fs:['hell','old'],dog:1,spr:[[200,.42,0]],speed:88,wind:.8,lock:.35,cool:1.25,first:2,len:280,lead:.14,wash:2.8,gain:.0088,cv:330,drain:1100,atks:['jet','lob','jet','charge'],onePool:true,
  obs:[[296,.27,'hay'],[196,.72,'hay']],rage:{wind:.68,lock:.34,cool:.75,speed:104,dist:1250,atks:['jet','lob','jet']}}
].map(l=>({...BASE,...l})).map(l=>({...l,pools:l.pools.map(([x,y,a,b])=>[x,y,max(a,70),max(b,49)])}));
// 暴怒阶段只有剩下的那一块压在泥里滚动才涨进度；dist 是压着泥要滚的总距离
for(const l of LV)if(!l.tut)l.rage={...l.rage,dist:l.rage.dist*BUTT};
const HOLD=i=>i===10?0:3+min(i,9)*.12; // 暴怒后要先撑多少秒，泥潭才变大：第一关 3 秒，第十关约 4 秒
const BIG=[90,62]; // 最后阶段每个泥潭至少这么大，教学关也一样
const RAGE=.95,R=30,VMAX=265;
module.exports={LV,lvName,BUTT,ASSIST,HOLD,BIG,RAGE,R,VMAX};
