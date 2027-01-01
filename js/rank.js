// 地区排行榜的数据：省份名单、昵称、和云函数通信。画面在 board.js
const {rank,cloudEnv}=require('./config'),{develop,callCloud}=require('./platform'),{MAIN}=require('./levels');
const PROV=['北京','天津','河北','山西','内蒙古','辽宁','吉林','黑龙江','上海','江苏','浙江','安徽','福建','江西','山东','河南','湖北','湖南','广东','广西','海南','重庆','四川','贵州','云南','西藏','陕西','甘肃','青海','宁夏','新疆','香港','澳门','台湾'];
// 昵称由游戏随机起，云端只存编号，不收集微信昵称，也不用审核文字
const A=['爱打滚的','不洗澡的','偷吃的','圆滚滚的','跑得快的','爱唱歌的','没睡醒的','戴草帽的','踩水坑的','笑嘻嘻的','脏兮兮的','躲猫猫的','吃饱了的','不听话的','胆子大的','慢吞吞的'];
const B=['小花','饭团','土豆','汤圆','泥巴','红薯','团子','南瓜','芋头','包子','豆包','年糕','花卷','布丁','核桃','玉米'];
const NAMES=A.length*B.length,nick=n=>A[n/B.length|0]+B[n%B.length];
const on=(rank==='on'||rank==='dev'&&develop)&&!!cloudEnv,demo=rank==='demo'&&develop;
const enabled=on||demo;

// 只算闯关关卡的苹果，高手关没有苹果
const stars=save=>save.star.slice(0,MAIN),score=save=>stars(save).reduce((a,b)=>a+b,0);
// data：{regions:[[省份,苹果总数,人数]…], top:[[昵称编号,苹果,是不是我]…], me:{rank,score}|null}
const st={state:'idle',data:null};
let seq=0;
function fake(save){ // 示例数据，方便没开通云开发时看效果
 const me=save.rank,mine=score(save),r=PROV.map((p,i)=>[p,900+(i*7919)%5200,20+(i*37)%90]);
 if(me.p){const q=r.find(q=>q[0]===me.p);q[1]+=mine;q[2]++}
 const top=me.p?Array.from({length:23},(_,i)=>[(i*53+7)%NAMES,168-i*7,false]):[];
 if(me.p)top.push([me.n,mine,true]);top.sort((a,b)=>b[1]-a[1]||a[2]-b[2]);
 return{regions:r.sort((a,b)=>b[1]-a[1]),top,me:me.p?{rank:top.findIndex(q=>q[2])+1,score:mine}:null};
}
function request(save,extra){
 const {p,n}=save.rank;return callCloud(cloudEnv,'rank',{p,n,stars:p?stars(save):[],...extra});
}
function refresh(save){ // 打开排行榜或换省份时调用
 const id=++seq;st.state='loading';
 (on?request(save,{act:'board'}):Promise.resolve(fake(save))).then(d=>{if(id!==seq)return;st.data=d;st.state='ok'}).catch(e=>{if(id!==seq)return;st.state='err';console.warn('排行榜出错',e)});
}
function push(save){ // 过关后悄悄上传；失败也没关系，下次打开排行榜会补上
 if(on&&save.rank.p)request(save,{act:'save'}).catch(()=>{});
}
function leave(save){ // 退出排行榜，云端记录一起删掉
 return on?callCloud(cloudEnv,'rank',{act:'leave'}):Promise.resolve();
}
module.exports={PROV,NAMES,nick,enabled,demo,develop,score,st,refresh,push,leave};
