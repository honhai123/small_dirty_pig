// 小泥猪主程序：规则 → 画面 → 菜单和结算 → 输入 → 主循环
// 关卡数值在 levels.js，声音在 sound.js，微信接口都收在 platform.js
const {PI,sin,cos,hypot,min,max,abs,sqrt,atan2,rnd,TAU,clamp,lerp,pick}=require('./util');
const {LV,CH,MAIN,TEACH,lvName,ASSIST,BIG,NAP,RAGE,R,VMAX,VEASY}=require('./levels');
const {N,PT,PARTS,dot,ap,mul,rot,upright,ease}=require('./body');
const {canvas:cv,newCanvas,font:F,screen,readSave,writeSave,vibrate,bind,testing,snapshot,share,shareMenu}=require('./platform');
const rank=require('./rank');
const snd=require('./sound'),{pig,sfx,tone}=snd;

const g=cv.getContext('2d'),W=400; // 画面固定按 400 宽来画，再整体缩放到屏幕
let H=820,SC=1,T=128,B=780; // T、B 是场地的上下边
let K=1,OX=0,OY=0,HY=20,CY=32; // K 画面单位 → 屏幕像素；OX/OY 左上角留白；HY 进度条位置；CY 左上角按钮的中心

// ---------- 存档 ----------
// star 每关最多拿到几个苹果，done 过关（1 过关 2 跳过），lost 连续失败几次，tries / best / time 是次数、最高进度、最快用时
const KEYS=['star','done','lost','tries','best','time'];
function load(o){
 const n={v:3,mute:!!(o&&o.mute),know:{...(o&&o.know)},rank:{p:'',n:0,...(o&&o.rank)}};for(const k of KEYS)n[k]=LV.map(()=>0);if(!o)return n;
 if(o.v===3){for(const k of KEYS)(o[k]||[]).forEach((v,i)=>{if(i<LV.length)n[k][i]=+v||0});return n}
 [5,6,7,8,9,11,12,13,14,15].forEach((a,j)=>{for(const k of['tries','best','time'])n[k][MAIN+j]=+(o[k]||[])[a]||0;n.done[MAIN+j]=n.time[MAIN+j]?1:0}); // 旧版的后五关和高手关搬到现在的高手关
 return n;
}
const save=load(readSave());
const store=()=>writeSave(save);
const setMode=(m,q)=>{mode=m;hush=q;snd.setQuiet(q)};
let hush=true; // 首页演示时不出音效、不震动
const buzz=p=>{if(!hush)vibrate(p)};

// ---------- 局内状态 ----------
let S,mode='menu',drag=null,keys={},shake=0;
const area=(x,y)=>[clamp(x,R+4,W-R-4),clamp(y,T+22,B)];
// 同一关连输两次，农夫就会慢一点，再多给一颗心（高手关除外）
const tired=i=>i<MAIN&&save.lost[i]>=2;
const helped=i=>{const L=LV[i];if(!tired(i))return L;const ease=q=>({...q,speed:q.speed*.8,wind:q.wind*1.25,lock:q.lock*1.25,cool:q.cool*1.3});return{...ease(L),rage:ease(L.rage),hp:L.hp+1,wash:L.wash*.7}};
function reset(i){
 const h=B-T,L=helped(i);
 S={i,L,t:0,phase:'play',pt:0,rage:0,mis:0,hits:0,hp:L.hp,got:0,part:null,order:[],
  pig:{x:200,y:T+h*.44,vx:0,vy:0,tx:200,ty:T+h*.44,m:upright(1.1),h:1.1,d:new Float32Array(N),wet:0,inv:0,face:0,roll:0,trail:0},
  fs:L.fs.map((k,j)=>({k,j,x:j?330:200,y:j?T+h*.93:T+34,s:'walk',t:L.first+j*1.5,a:PI/2,atk:'jet',n:j,walk:0,jl:0,jet:null,dir:1,mudT:0,near:999,hit:false,mem:0,look:PI/2,wp:null})).concat(L.naps.map(([x,y],j)=>({k:'old',nap:1,al:0,j:1+j,x,y:T+h*y,s:'walk',t:9,a:PI/2,atk:'jet',n:0,walk:0,jl:0,jet:null,dir:j%2?-1:1,mudT:0,near:999,hit:false,mem:0,look:PI/2,wp:null}))),
  apples:L.apples.map(([x,y])=>({x,y:T+h*y,got:0})),
  leaf:(L.leaf||[]).map(([x,y])=>({x,y:T+h*y})),flies:(L.flies||[]).map(([x,y])=>({x,y:T+h*y,off:0})),light:0,hid:false,
  valve:L.valve?{x:L.valve[0],y:T+h*L.valve[1],t:0}:null,ball:L.ball?{x:L.ball[0],y:T+h*L.ball[1],vx:0,vy:0,a:0}:null,
  pools:L.pools.map(([x,y,rx,ry])=>({x,y:T+h*y,rx,ry,a:1,dry:false,on:true,grow:1})),
  hay:L.obs.map(([x,y,k])=>({x,y:T+h*y,k,r:k==='tree'?10:22,gone:0})),
  spr:(L.spr||[]).map(([x,y,o])=>({x,y:T+h*y,o,a:o,l:0})),
  dog:L.dog?{x:330,y:T+30,s:'sit',t:4.5,dir:-1,run:0}:null,wet:0,
  lobs:[],fx:[],txt:[],marks:[]};
 S.pig.y=S.pig.ty=T+h*(L.py||.44);S.pig.snow=0;
 if(L.pit)for(const q of S.pools){q.pit=1;q.a=L.pit===2?.45:0;q.dry=L.pit!==2} // 干泥坑，要浇水才有泥
 if(L.frozen)for(const q of S.pools){q.cold=1;q.frz=1;q.dry=true} // 结冰的泥潭，要用雪球撞碎
 if(L.chase){S.pools.forEach((q,j)=>{q.chase=1;if(j){q.a=0;q.dry=true}});S.sunI=0;S.sunT=9}
 drag=null;if(bgT!==L.theme+(L.dog?'+':''))paintBg();
}
const prog=()=>{if(S.phase==='win')return 1;if(S.part)return RAGE+(1-RAGE)*S.rage;let s=0;for(const v of S.pig.d)s+=v;return min(RAGE,s/N)};
const poolR=p=>p.grow*sqrt(clamp(p.a,.12,1));
const inPool=(x,y,k=1)=>S.pools.find(p=>p.on&&!p.dry&&((x-p.x)/(p.rx*poolR(p)*k))**2+((y-p.y)/(p.ry*poolR(p)*k))**2<1);
const say=(s,x,y,c='#fff',z=22)=>{const e=min(W/2,s.length*z/2+8);S.txt.push({s,x:clamp(x,e,W-e),y,c,z,t:0});if(S.txt.length>6)S.txt.shift()};
const drops=(x,y,c,n,v=130)=>{for(let i=0;i<n;i++){const a=rnd()*TAU,s=v*(.3+rnd());S.fx.push({x,y,vx:cos(a)*s,vy:sin(a)*s*.7-v*.7,c,r:2+rnd()*4,t:.35+rnd()*.35})}if(S.fx.length>220)S.fx.splice(0,S.fx.length-220)};
const butt=()=>ap(S.pig.m,S.tv||[-1,0,0]),pressed=()=>butt()[2]<(S.L.hard?-.3:-.1),mad=()=>S.part&&(S.L.hard||S.L.boss); // 只有高手关和每章最后一关，农夫才会暴怒
const nozzle=f=>[f.x+cos(f.a)*24,f.y-24+sin(f.a)*20];
const solid=h=>h.gone<=0;
function reach(x,y,a,len){ // 草垛和树干能挡水
 for(const h of S.hay){if(!solid(h))continue;const q=h.r+5,dx=h.x-x,dy=h.y-18-y,b=dx*cos(a)+dy*sin(a),c=abs(dx*sin(a)-dy*cos(a));if(b>0&&c<q)len=min(len,max(0,b-sqrt(q*q-c*c)))}
 return len;
}
const segD=(px,py,x,y,a,l)=>{const k=clamp((px-x)*cos(a)+(py-y)*sin(a),0,l);return hypot(px-x-cos(a)*k,py-y-sin(a)*k)};

// 闯关模式：进度每过四分之一就存住，之后再怎么被冲也不会掉回去
const safe=()=>!S.L.hard&&prog()<=(S.qt||0)/4;
function wash(dt,ang,all,f){ // 朝着水的那一面会被冲干净
 const p=S.pig;if(f)f.hit=true;if(p.inv>0)return;
 if(p.snow>.5){p.snow=0;p.inv=1;drops(p.x,p.y-14,'#fff',30,200);say('雪球挡住了！',p.x,p.y-60,'#fff',24);sfx.splash();return}
 p.wet=.3;S.hits+=dt;
 if(S.part){ // 最后一步被冲到：掉一颗心，进度不退，还有一会儿冲不到
  if(--S.hp<=0){lose();return}
  p.inv=2;shake=.25;pig.squeal();buzz(50);drops(p.x,p.y-16,'#8fdcff',20,180);say(`没事，还有 ${S.hp} 颗心`,p.x,p.y-60,'#fff',24);return}
 if(!(S.sq>S.t)){S.sq=S.t+1.1;pig.squeal()}
 const w=[-cos(ang),-sin(ang),.25];
 if(!safe())for(let i=0;i<N;i++){const k=all?1:max(0,dot(ap(p.m,PT[i]),w)+.25);p.d[i]=max(0,p.d[i]-k*S.L.wash*dt)}
 if(!all)p.x+=cos(ang)*60*dt,p.y+=sin(ang)*60*dt;
 if(rnd()<.5)drops(p.x,p.y-16,pick(['#fff','#8fdcff','#4db8f0']),2);
}
function lose(){if(S.phase!=='play')return;S.phase='lose';S.pt=0;shake=.4;sfx.splash();pig.squeal();sfx.lose();pig.sad();buzz([60,40,120]);drops(S.pig.x,S.pig.y-16,'#8fdcff',40,220);say('哗！！',S.pig.x,S.pig.y-60,'#fff',40)}
function win(){S.phase='win';S.pt=0;S.fs.forEach(f=>{f.s='mud';f.jet=null});S.lobs=[];S.pig.d.fill(1);sfx.win();pig.cheer();buzz([40,40,40,40,160])}
function startRage(){
 // 提前滚好的地方一直算数：只找身上真正最干净的一块，零散的小缺口直接算滚到
 const p=S.pig;let bv=-1,seed;for(const q of PT){let v=0;PT.forEach((u,k)=>{if(dot(q,u)>.78)v+=1-p.d[k]});if(v>bv)bv=v,seed=q}
 const c=[0,0,0];S.order=[];PT.forEach((u,k)=>{if(dot(seed,u)>.78&&p.d[k]<.97){S.order.push(k);u.forEach((v,n)=>c[n]+=v*(1-p.d[k]))}else p.d[k]=1});
 const l=hypot(...c)||1;S.tv=c.map(v=>v/l);S.part=PARTS.map(q=>[dot(q[1],S.tv),q]).sort((a,b)=>b[0]-a[0])[0][1];
 S.order.sort((a,b)=>dot(PT[a],S.tv)-dot(PT[b],S.tv));S.d0=S.order.map(k=>p.d[k]);
 // 不打断：农夫、狗、水球和天气都接着原来的节奏走，只给小猪 1.5 秒泡泡，免得正好被冲到
 p.inv=max(p.inv,1.5);
 if(!mad())sfx.giggle();else{shake=.4;sfx.rage();buzz([80,50,80])}
 if(!S.L.tut)S.tip=[mad()?`农夫暴怒了！把${S.part[0]}压进泥里`:`只差${S.part[0]}，往箭头那边滚`,3];
 for(const q of S.pools)if(!q.chase){q.a=1;q.dry=false;q.pit=q.cold=q.frz=0}S.hold=S.L.hold;if(!S.hold)for(const q of S.pools)q.big=1;
 if(S.L.onePool){S.pools.forEach(q=>q.on=false);movePool()}
}
function movePool(){ // 地狱关暴怒时只剩一个会换位置的泥潭
 const p=S.pig,h=B-T;let b,bd=-1;
 for(let i=0;i<30;i++){const x=98+rnd()*204,y=T+90+rnd()*(h-150),d=hypot(x-p.x,y-p.y);if(S.hay.some(q=>hypot(x-q.x,y-q.y)<100))continue;const v=-abs(d-190);if(bd===-1||v>bd)bd=v,b=[x,y]}
 S.pools=[...S.pools.filter(q=>q.out>0),{x:b[0],y:b[1],rx:S.hold>0?64:BIG[0],ry:S.hold>0?44:BIG[1],a:1,dry:false,on:true,grow:0,life:7}];
}
function daze(o,s){o.s='slip';o.t=1.7;o.jet=null;o.wetT=1.7;sfx.slip();shake=.2;buzz(40);drops(o.x,o.y-20,'#8fdcff',20,180);mischief(s,o.x,o.y-80)}
function mischief(s,x,y){S.mis++;say(s,x,y,'#ffd94a',26);sfx.giggle();S.pig.face=1}

function blind(f){ // 猪藏进落叶堆或草丛：农夫找不到，正在瞄准的也会作罢
 if(!S.hid)return;f.mem=0;if(f.s==='wind'&&!f.locked){f.s='walk';f.t=1.4;learned('leaf');mischief('咦，猪呢？',f.x,f.y-96)}else if(f.s==='walk')f.t=max(f.t,.7);
}
const WADE=.45; // 农夫穿着水靴，能蹚过泥潭，但在泥里只能慢慢走
function stride(dt,f,vx,vy){ // 农夫走路：遇到草垛从旁边绕过去，泥潭直接蹚
 const run=f.s==='act'&&f.atk==='charge',ox=f.x,oy=f.y;f.wade=!!inPool(f.x,f.y,.9);if(f.wade&&!run){vx*=WADE;vy*=WADE}
 const v=hypot(vx,vy);f.turn=max(0,(f.turn||0)-dt);
 if(!run&&v>1)for(const h of S.hay){if(!solid(h))continue;const dx=f.x-h.x,dy=f.y-h.y,e=hypot(dx,dy)||1;if(e>h.r+26||vx*dx+vy*dy>=0)continue;
  if(!f.turn||f.by!==h)f.side=vy*dx>=vx*dy?1:-1;f.by=h;f.turn=.5; // 选定一边就绕到底，不来回犹豫
  vx=-dy/e*v*f.side;vy=dx/e*v*f.side;break}
 let x=f.x+vx*dt,y=f.y+vy*dt;
 for(const h of S.hay){if(!solid(h))continue;const q=h.r+22,e=hypot(x-h.x,y-h.y)||1;if(e<q){x=h.x+(x-h.x)/e*q;y=h.y+(y-h.y)/e*q}}
 for(const o of S.fs)if(o!==f){const e=hypot(x-o.x,y-o.y)||1;if(e<56&&!run){x=o.x+(x-o.x)/e*56;y=o.y+(y-o.y)/e*56}}
 f.x=clamp(x,30,W-30);f.y=clamp(y,T+24,B);
 const go=min(hypot(f.x-ox,f.y-oy),v*dt);f.walk+=go;
 if(!run&&f.turn&&go<v*dt*.3){f.jam=(f.jam||0)+dt;if(f.jam>.25){f.jam=0;f.side*=-1;f.turn=1}}else f.jam=0; // 这边被墙或人堵住，换另一边
}
function chaseHat(dt,f){ // 大风吹跑帽子，追帽子的时候顾不上喷水
 f.t-=dt;f.jet=null;const w=wind();f.hx=clamp(f.hx+(w.on?w.dir*(70+40*sin(S.t*3+f.j)):0)*dt,26,W-26);f.hy=clamp(f.hy+sin(S.t*2.3+f.j)*46*dt,T+40,B-6);
 const d=hypot(f.hx-f.x,f.hy-f.y)||1;f.dir=f.hx<f.x?-1:1;f.a=atan2(f.hy-f.y,f.hx-f.x);if(d>16){const v=min(d*3,112);stride(dt,f,(f.hx-f.x)/d*v,(f.hy-f.y)/d*v)}
 if(f.t<=0&&d<34||f.t<-3){f.s='walk';f.t=1.3}
}
function stepNap(dt,f){ // 睡着的农夫：在圈里待久了才会醒，喷一次水又睡着
 if(f.s==='wind'||f.s==='act'||f.s==='slip'){stepFarmer(dt,f);if(f.s==='cool'||f.s==='walk'){f.s='walk';f.t=9;f.al=-1.2;f.jet=null}return}
 const p=S.pig,d=hypot(p.x-f.x,p.y-f.y);f.t=9;
 if(d<NAP&&!(p.inv>0)&&!S.hid)f.al+=dt/1.3;else f.al=f.al>0?max(0,f.al-dt*.8):min(0,f.al+dt);
 if(f.al>=1){f.al=0;f.s='wind';f.atk='jet';f.t=f.w=S.L.wind;f.locked=false;f.near=999;f.hit=false;f.mem=1;sfx.warn();say('谁呀！',f.x,f.y-104,'#ffd94a',26)}
}
function stepFarmer(dt,f){
 const p=S.pig,L=S.L,Q=S.part?{...L,...L.rage}:L,bx=p.x,by=p.y-14,d=hypot(p.x-f.x,p.y-f.y)||1;
 f.t-=dt;f.jet=null;if(S.part)f.look=f.a,f.mem=1;f.mudT=max(0,f.mudT-dt);
 const move=(vx,vy)=>stride(dt,f,vx,vy);
 const track=()=>{const l=Q.lead;f.a=atan2(by+p.vy*l-(f.y-24),bx+p.vx*l-f.x);f.dir=cos(f.a)<0?-1:1};
 if(S.L.night&&!S.part){ // 黑夜关：只有照到或听到才会攻击
  const an=atan2(p.y-f.y,p.x-f.x),df=atan2(sin(an-f.look),cos(an-f.look));
  if(!S.hid&&(d<62||(d<250&&abs(df)<.47&&reach(f.x,f.y-18,an,d)>d-24))){if(f.mem<=0){say('谁在那儿！',f.x,f.y-104,'#ffd94a',24);sfx.warn()}f.mem=2.8}
  if(f.mem>0){f.mem-=dt;if(f.mem<=0&&f.s!=='slip'){mischief('咦，猪呢？',f.x,f.y-100)}f.look+=df*min(1,dt*7)}
  else if(f.s==='walk'||f.s==='cool'){
   if(!f.wp||hypot(f.wp[0]-f.x,f.wp[1]-f.y)<30||(f.wt-=dt)<0){for(let i=0;i<8;i++){const q=pick(S.pools),a=rnd()*TAU;f.wp=area(q.x+cos(a)*95,q.y+sin(a)*75);if(hypot(f.wp[0]-f.x,f.wp[1]-f.y)>110)break}for(const h of S.hay){const e=hypot(f.wp[0]-h.x,f.wp[1]-h.y)||1,r=h.r+30;if(solid(h)&&e<r)f.wp=area(h.x+(f.wp[0]-h.x)/e*r,h.y+(f.wp[1]-h.y)/e*r)}f.wt=5}
   const wa=atan2(f.wp[1]-f.y,f.wp[0]-f.x),hear=p.roll>.5&&d<205&&!S.hid,flip=L.hard&&(f.fl=(f.fl??5)-dt)<.0,g=hear||flip?an:wa+sin(S.t*1.5)*.75,k=atan2(sin(g-f.look),cos(g-f.look));
   if(f.fl<.55&&!f.sus){f.sus=1;say('嗯？',f.x,f.y-104,'#ffd94a',30);sfx.lock()}if(f.fl<-.7){f.fl=4+rnd()*3;f.sus=0}
   f.look+=k*min(1,dt*(flip?9:hear?1.8:2.6));f.a=f.look;f.dir=cos(f.look)<0?-1:1;move(cos(wa)*(flip||f.sus?0:88),sin(wa)*(flip||f.sus?0:88));f.t=max(f.t,.35);return}
 }
 if(f.s==='walk'||f.s==='cool'){
  f.dir=p.x<f.x?-1:1;f.a=atan2(by-(f.y-24),bx-f.x);
  const k=d>Q.pref+15?1:d<Q.pref-35?-.7:0,side=sin(S.t*.6)*.6;
  const v=Q.speed*(f.s==='cool'?.55:1);move(((p.x-f.x)/d*k-(p.y-f.y)/d*side)*v,((p.y-f.y)/d*k+(p.x-f.x)/d*side)*v);
  if(f.t<=0&&d<Q.len*1.15){
   f.s='wind';f.atk=Q.atks[f.n++%Q.atks.length];if(f.atk==='sweep'&&d>190||f.atk==='charge'&&inPool(f.x,f.y,.9))f.atk='jet';
   f.t=Q.wind*(f.atk==='sweep'?1.15:1);f.w=f.t;f.locked=false;f.near=999;f.hit=false;f.sd=rnd()<.5?-1:1;track();sfx.warn();
   if(f.atk==='charge'&&!S.tipC&&!S.L.hard){S.tipC=1;S.tip=['他要扑过来！引他踩进泥潭会滑倒',3]}
  }
 }else if(f.s==='wind'){
  if(f.t>Q.lock)track();else if(!f.locked){f.locked=true;sfx.lock()}
  if(f.t<=0){f.s='act';f.t0=f.t={jet:.55,sweep:.95,lob:.3,charge:.75}[f.atk];f.jl=0;f.a0=f.a;
   if(f.atk==='lob'){const n=S.part?3:2;for(let i=0;i<n;i++){const o=i?70+rnd()*50:0,a=rnd()*TAU,l=i===1?.55:0;const[x,y]=area(p.x+p.vx*l+(i===2?cos(a)*o:0),p.y+p.vy*l+(i===2?sin(a)*o:0));S.lobs.push({f,x,y,sx:f.x,sy:f.y-50,t:0,d:.92+i*.16,r:46})}}}
 }else if(f.s==='act'){
  if(f.atk==='jet'||f.atk==='sweep'){
   const len=f.atk==='sweep'?min(Q.len,215):Q.len;if(f.atk==='sweep')f.a=f.a0+f.sd*lerp(-.75,.75,1-f.t/f.t0);
   const[x,y]=nozzle(f);f.jl=min(len,f.jl+950*dt);const l=reach(x,y,f.a,f.jl);f.jet={x,y,a:f.a,l};for(const q of S.pools)if(q.pit&&segD(q.x,q.y,x,y,f.a,l)<q.ry+14){q.a=min(1,q.a+dt*2);learned('hose')}
   const e=segD(bx,by,x,y,f.a,l);f.near=min(f.near,e);if(e<(S.part?R*.68:R*.86)+7)wash(dt,f.a,false,f);
   for(const o of S.fs)if(o!==f&&o.s!=='slip'&&segD(o.x,o.y-26,x,y,f.a,l)<22)daze(o,'喷到自己人啦！');
   if(S.dog&&S.dog.s==='run'&&segD(S.dog.x,S.dog.y-12,x,y,f.a,l)<24)daze(S.dog,'狗狗被喷懵了');
   if(rnd()<.7)drops(x+cos(f.a)*l,y+sin(f.a)*l+8,'#bfeeff',2,80);
  }else if(f.atk==='charge'){
   const ox=f.x,oy=f.y,v=S.L.cv;f.dir=cos(f.a0)<0?-1:1;move(cos(f.a0)*v,sin(f.a0)*v);
   const e=hypot(p.x-f.x,p.y-f.y);f.near=min(f.near,e);
   if(e<40&&!f.hit){sfx.splash();wash(.25,f.a0,true,f);say('抓住你了！',f.x,f.y-90)}
   const q=inPool(f.x,f.y,.85),h=S.hay.find(h=>solid(h)&&hypot(f.x-h.x,f.y-h.y)<h.r+25&&(h.x-f.x)*cos(f.a0)+(h.y-f.y)*sin(f.a0)>h.r*.7);
   if(S.phase==='play'&&(q||h)){f.s='slip';f.t=h?(S.part?.8:1.15):S.part?1.3:1.9;if(h&&h.k==='hay')h.gone=8;f.mudT=q?5:0;sfx.slip();shake=.25;buzz(50);drops(f.x,f.y,q?'#6b4023':'#e9bd4b',26,190);mischief(q?'哎哟！滑倒啦':h.k==='tree'?'撞树上啦':'草垛撞散啦',f.x,f.y-80);return}
  }
  if(f.t<=0){f.s='cool';f.t=Q.cool*(.85+rnd()*.3);if(!f.hit&&f.atk!=='lob'&&f.near<74)mischief(pick(['嘿嘿，没冲到','差一点点！','略略略']),p.x,p.y-56)}
 }else if(f.s==='slip'&&f.t<=0){f.s='walk';f.t=.5}
}

const TUT=['手指放在下面拖动，把小猪带进泥潭','在泥里滚起来！碰到泥的地方才会变脏','农夫要喷水了，离开那条线','躲得漂亮！继续滚到 90%'];
function tutText(){ // 教学关下方的提示
 if(!S.part)return S.ts===2&&S.fs[0].s!=='wind'&&S.fs[0].s!=='act'?'农夫醒了！水管鼓包就是要喷水':TUT[S.ts];
 return!inPool(S.pig.x,S.pig.y)?'白圈是还没滚到的地方，回泥潭里滚它':S.rub>0?'对了！压住它，小幅来回蹭':`往箭头那边滚，把${S.part[0]}压进泥里`;
}
function stepTut(dt){
 const f=S.fs[0],p=S.pig;S.ts=S.ts||0;
 if(S.ts===0&&inPool(p.x,p.y))S.ts=1,sfx.giggle();
 else if(S.ts===1&&prog()>.45){S.ts=2;f.t=1.2;sfx.giggle()}
 else if(S.ts===2){const was=f.s;stepFarmer(dt,f);if(was==='act'&&f.s==='cool'){if(f.hit){say('没关系，再躲一次',W/2,T+120,'#fff',24)}else{S.ts=3;f.jet=null}}}
 if(S.ts!==2){f.s='walk';f.jet=null;f.t=9;const d=hypot(200-f.x,T+34-f.y);if(d>4){f.x+=(200-f.x)/d*70*dt;f.y+=(T+34-f.y)/d*70*dt;f.walk+=70*dt}}
}
const rainT=()=>S.L.hard?S.t:S.t+4; // 闯关模式的第一场雨来得早一点
const rainAt=()=>{if(!S.L.rain)return 0;const[dry,len]=S.L.hard?[4.5,10.5]:[7,12],t=rainT()%len;return t<dry?0:t<dry+2?1:2}; // 0 晴 1 预告 2 下雨
const sprOn=q=>{if(S.valve)return S.valve.t<=0?0:S.valve.t>5.4?1:2;const t=(S.t+q.o)%6;return t<2.4?0:t<3.2?1:2};
const underTree=()=>S.hay.some(h=>h.k==='tree'&&hypot(S.pig.x-h.x,S.pig.y-h.y)<66);
// ---------- 场景玩法：每种场景一个，数量和位置在 levels.js ----------
const learned=k=>{if(mode==='play'&&!S.L.hard&&!save.know[k]){save.know[k]=1;store()}};
const wind=()=>{if(!S.L.wind2)return{on:false};const t=(S.t+1)%9;return{on:t>=5,soon:t>=3.6&&t<5,dir:(S.t+1)/9%2<1?1:-1}}; // 3.6 秒预告，5 秒起风，刮 4 秒
function gimmicks(dt,pool){
 const p=S.pig,L=S.L,v=hypot(p.vx,p.vy);
 // 落叶堆、草丛：躲进去就看不见
 S.hid=S.leaf.some(q=>hypot(p.x-q.x,p.y-q.y)<34);if(S.hid&&!S.hidW)drops(p.x,p.y-10,L.theme==='autumn'?'#e88a2a':'#5fae3f',12,130);S.hidW=S.hid;S.hidT=S.hid?(S.hidT||0)+dt:0;if(S.hidT>1.2)learned('leaf');
 // 水阀：踩一下，洒水器开几秒
 const o=S.valve;if(o){o.t=max(0,o.t-dt);if(o.t<=0&&hypot(p.x-o.x,p.y-o.y)<R+16){o.t=6.2;say('开水啦！',o.x,o.y-50,'#8fdcff',26);sfx.splash();buzz(30)}}
 for(const q of S.pools)if(q.pit)for(const s of S.spr)if(s.l&&hypot(q.x-s.x,q.y-s.y)<98+q.rx){const was=q.dry;q.a=min(1,q.a+dt*.26);if(was&&q.a>.4){learned('valve');say('有泥啦！',q.x,q.y-30,'#ffd94a',24)}break}
 // 追泥潭：太阳把这一个晒干，另一个就冒出来
 if(L.chase){S.sunT-=dt;const n=S.pools.length,a=S.pools[S.sunI],b=S.pools[(S.sunI+1)%n];b.soon=S.sunT<2.5;
  if(S.sunT<=0){S.sunI=(S.sunI+1)%n;S.sunT=9;b.soon=false;b.a=1;b.dry=false;b.grow=.2;a.gone=1;say('这里有泥！',b.x,b.y-40,'#ffd94a',24);drops(b.x,b.y,'#8a5932',14,200)}
  for(const q of S.pools){if(q.gone){q.a=max(0,q.a-dt*.6);if(q.a<=0)q.gone=0}if(q===pool&&q!==S.pools[0])learned('chase')}}
 // 雨停了：冒出几个新泥坑，滚得特别快
 if(L.rain&&!L.hard){const r=rainAt();if(S.wasR===2&&r===0){let k=0;for(let i=0;i<200&&k<3;i++){const x=80+rnd()*240,y=T+50+rnd()*(B-T-80);if(S.hay.some(q=>hypot(x-q.x,y-q.y)<70)||S.pools.some(q=>hypot(x-q.x,(y-q.y)*1.3)<118)||S.fs.some(f=>f.nap&&hypot(x-f.x,y-f.y)<95))continue;S.pools.push({x,y,rx:58,ry:40,a:1,dry:false,on:true,grow:0,pud:8});drops(x,y,'#8a5932',10,170);k++}if(k)say('雨后新泥，快滚！',W/2,T+110,'#ffd94a',28)}S.wasR=r;S.pools=S.pools.filter(q=>!('pud'in q)||q.on||q.out>0);if(pool&&'pud'in pool)learned('rain')}
 // 滚雪球：在雪地上滚出一层雪，能撞飞农夫，也能挡一次水
 if(L.ice&&!L.hard){const was=p.snow;if(pool)p.snow=max(0,p.snow-dt*1.6);else p.snow=min(1,p.snow+v*dt/520);if(was<.6&&p.snow>=.6)say(S.pools.some(q=>q.frz)?'雪球滚好啦，去撞冰！':'雪球滚好啦，去撞农夫！',p.x,p.y-60,'#fff',22);
  if(p.snow>=.6)for(const q of S.pools)if(q.frz&&((p.x-q.x)/q.rx)**2+((p.y-q.y)/q.ry)**2<1){q.frz=0;q.dry=false;q.a=1;p.snow=0;learned('snow');shake=.2;buzz(40);sfx.splash();drops(q.x,q.y,'#d8f0ff',34,240);say('冰撞碎啦！',q.x,q.y-46,'#ffd94a',28);break}
  if(p.snow>=.6)for(const f of S.fs)if(f.s!=='slip'&&hypot(p.x-f.x,p.y-f.y)<R+24){p.snow=0;p.inv=max(p.inv,.8);drops(f.x,f.y-20,'#fff',34,240);daze(f,'被雪球撞飞啦！');f.t=3.2;f.al=-2;break}}
 // 大风：推着小猪走，还会吹跑农夫的帽子
 const w=wind();if(w.on){if(v>5||!pool)p.x+=w.dir*(pool?22:80)*dt;if(!S.gust){S.gust=true;tone(220,1.2,{type:'sine',to:90,v:.2});for(const f of S.fs)if(!f.nap&&f.s!=='slip'){f.s='hat';f.t=3.6;f.jet=null;f.hx=clamp(f.x+w.dir*40,26,W-26);f.hy=clamp(f.y+20,T+40,B-6);say('我的帽子！',f.x,f.y-104,'#ffd94a',24)}}}
 else if(S.gust){S.gust=false;learned('wind')}
 // 球：碰一下就滚走，狗狗会去追，也能砸晕农夫
 const b=S.ball;if(b){const dx=b.x-p.x,dy=b.y-p.y,d=hypot(dx,dy)||1;if(d<R+15){const k=max(230,v*1.5);b.vx=dx/d*k;b.vy=dy/d*k;b.x=p.x+dx/d*(R+15);b.y=p.y+dy/d*(R+15);if(!(S.kick>S.t)){S.kick=S.t+.4;tone(240,.12,{type:'sine',to:420,v:.25})}}
  const u=hypot(b.vx,b.vy),e=Math.exp(-1.1*dt);b.vx*=e;b.vy*=e;b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=b.vx*dt/14;if(b.x<20||b.x>W-20){b.vx*=-.8;b.x=clamp(b.x,20,W-20)}if(b.y<T+20||b.y>B){b.vy*=-.8;b.y=clamp(b.y,T+20,B)}
  for(const h of S.hay){const q=h.r+16,ex=b.x-h.x,ey=b.y-h.y,l=hypot(ex,ey)||1;if(solid(h)&&l<q){const n=(b.vx*ex+b.vy*ey)/l;b.x=h.x+ex/l*q;b.y=h.y+ey/l*q;if(n<0){b.vx-=1.8*n*ex/l;b.vy-=1.8*n*ey/l}}}
  if(u>90&&S.dog&&['sit','warn','run','back'].includes(S.dog.s)){S.dog.s='fetch';S.dog.t=4.5;say('球！',S.dog.x,S.dog.y-50,'#ffd94a',26)}
  if(u>150)for(const f of S.fs)if(f.s!=='slip'&&!(f.wetT>0)&&hypot(b.x-f.x,b.y-f.y)<34){daze(f,'被球砸中啦！');b.vx*=-.5;b.vy*=-.5}}
 // 萤火虫：碰一下，整个农场亮几秒
 S.light=max(0,S.light-dt);for(const q of S.flies){q.off=max(0,q.off-dt);if(!q.off&&hypot(p.x-q.x,p.y-q.y)<R+20){q.off=13;S.light=7;learned('fly');say('亮起来了！',q.x,q.y-46,'#e8ff8a',26);tone(700,.3,{type:'sine',to:1300,v:.15})}}
}
function stepWorld(dt,pool){ // 各关的机关
 const p=S.pig,L=S.L,fade=v=>{if(S.part){if(!L.hard)S.rage=max(0,S.rage-v*dt*.7);return}if(!safe())for(let i=0;i<N;i++)p.d[i]=max(0,p.d[i]-v*dt)};
 if(L.sun&&!(L.hard&&S.part)&&!pool&&S.t>2){fade(L.sun);if(rnd()<.1&&prog()>.05)drops(p.x+rnd()*30-15,p.y-10,'#a87849',1,50)}
 const ra=rainAt();if(ra!==S.ra){S.ra=ra;if(ra===1){S.tip=[L.ice?'暴风雪来了，快躲到树下！':'要下雨了，快躲到树下！',2];tone(70,.8,{type:'sawtooth',to:40,v:.25})}}
 if(ra===2){for(const q of S.pools)q.a=min(1,q.a+dt*.3);if(!underTree()){fade(L.rainFade);p.wet=max(p.wet,.05)}}
 for(const q of S.spr){const on=sprOn(q);q.a+=dt*L.sprW;q.l=on===2?min(98,q.l+300*dt):0;if(!q.l)continue;
  for(const o of[0,PI]){const l=reach(q.x,q.y-16,q.a+o,q.l);if(segD(p.x,p.y-14,q.x,q.y-16,q.a+o,l)<(S.part?R*.62:R*.8)+4){wash(dt,q.a+o);if(S.phase!=='play')return}
   for(const f of S.fs)if(f.s==='walk'&&!(f.wetT>0)&&segD(f.x,f.y-24,q.x,q.y-16,q.a+o,l)<14){daze(f,'被自家洒水器浇了');f.wetT=9}}}
 for(const f of S.fs)if(f.wetT>0)f.wetT-=dt;
 gimmicks(dt,pool);
 const g=S.dog;if(g&&g.s!=='hide'){g.t-=dt;const dx=p.x-g.x,dy=p.y-g.y,d=hypot(dx,dy)||1,go=(x,y,v)=>{const e=hypot(x-g.x,y-g.y)||1;if(e>4){g.x+=(x-g.x)/e*v*dt;g.y+=(y-g.y)/e*v*dt;g.dir=x<g.x?-1:1;g.run+=v*dt}for(const h of S.hay){const q=h.r+18,k=hypot(g.x-h.x,g.y-h.y)||1;if(solid(h)&&k<q){g.x=h.x+(g.x-h.x)/k*q+1;g.y=h.y+(g.y-h.y)/k*q}}return e};
  if(g.s==='sit'){g.dir=dx<0?-1:1;if(g.t<=0){g.s='warn';g.t=.75;say('汪！',g.x-20,g.y-50,'#ffd94a',30);tone(300,.1,{type:'sawtooth',to:160,v:.2});tone(320,.12,{type:'sawtooth',to:150,at:.16,v:.2})}}
  else if(g.s==='warn'){if(g.t<=0){g.s='run';g.t=3;g.lick=0}}
  else if(g.s==='run'){if(S.hid){g.s='back';say('汪？',g.x,g.y-50)}else if(d>36)go(p.x,p.y,L.dogV);else{g.lick+=dt;fade(L.lick);p.wet=.1;if(rnd()<.06)say(pick(['舔舔','真干净','吧唧']),g.x,g.y-44,'#ff9eb0',18)}
   if(g.t<=0||g.lick>1){if(!g.lick)mischief('甩掉狗狗啦',p.x,p.y-56);g.s='back'}}
  else if(g.s==='fetch'){const o=S.ball;if(go(o.x,o.y,235)<24){g.s='play';g.t=4;o.vx=o.vy=0;learned('ball');say('汪汪～ 好玩！',g.x,g.y-50,'#ffd94a',22)}else if(g.t<=0)g.s='back'}
  else if(g.s==='play'){if(rnd()<.05)g.dir*=-1;S.ball.a+=dt*4;if(g.t<=0)g.s='back'}
  else if(g.s==='slip'){if(g.t<=0)g.s='back'}
  else if(go(330,T+30,130)<10){g.s='sit';g.t=(L.ball?2.4:4.2)+rnd()*2}}
}
function step(dt){
 const p=S.pig,L=S.L;S.pt+=dt;shake=max(0,shake-dt);p.wet=max(0,p.wet-dt);if(S.phase==='play')p.inv=max(0,p.inv-dt);p.face=max(0,p.face-dt);if(S.tip&&(S.tip[1]-=dt)<=0)S.tip=null;
 for(const o of S.fx){o.t-=dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.vy+=420*dt}S.fx=S.fx.filter(o=>o.t>0);
 for(const o of S.txt)o.t+=dt;S.txt=S.txt.filter(o=>o.t<1.15);for(const o of S.marks)o.t-=dt;S.marks=S.marks.filter(o=>o.t>0);
 for(const q of S.pools){if(q.big){q.rx=min(BIG[0],q.rx+dt*30);q.ry=min(BIG[1],q.ry+dt*22);q.x=clamp(q.x,q.rx+6,W-q.rx-6)}
  if(q.pud&&(q.pud-=dt)<=0)q.on=false;if(q.on){q.grow=min(1,q.grow+dt*1.6)}else{q.out=(q.out??1)-dt*2;q.grow=max(0,q.out)}}
 if(S.phase==='intro'){if(S.pt>1.7){S.phase='play';S.pt=0}return}
 if(S.phase==='win'){p.m=mul(rot(0,0,1,sin(S.pt*38)*.35),p.m);p.m=ease(p.m,upright(1.2+sin(S.pt*30)*.5),.2);if(S.pt<1.5){for(let i=0;i<3;i++)drops(p.x,p.y-18,pick(['#6b4023','#4d2c17','#8a5932']),2,330);S.fs.forEach(f=>f.mudT=9)}return}
 if(S.phase==='lose'){p.wet=.2;return}
 S.t+=dt;
 if(S.hold>0){const was=Math.ceil(S.hold);S.hold-=dt;if(S.hold<=0){for(const q of S.pools)if(q.on){q.big=1;drops(q.x,q.y,'#8a5932',14,210);if(q.life)q.life=7}say('泥潭涨起来了，快滚！',W/2,H*.45,'#ffd94a',30);sfx.giggle();shake=.35;buzz(60)}else if(Math.ceil(S.hold)<was)sfx.lock()}
 // 叫声：进泥潭开心叫，滚的时候哼哼，进度每过四分之一再叫一次
 if(mode==='play'){const pl=!!inPool(p.x,p.y),qt=prog()*4|0;if(pl&&!S.wasP&&S.t>(S.cry||0)){pig.happy();S.cry=S.t+2.5}S.wasP=pl;
  if(qt>(S.qt||0)&&!S.part){S.qt=qt;pig.happy();p.face=.8;S.cry=S.t+1.5}
  else if(pl&&p.roll>.5&&S.t>(S.cry||0)){pig.grunt();S.cry=S.t+.9+rnd()*1.1}}
 // 移动
 const kx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),ky=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
 if(kx||ky){const l=hypot(kx,ky);p.tx=p.x+kx/l*50;p.ty=p.y+ky/l*50}
 const pool=inPool(p.x,p.y),vm=(L.hard?VMAX:VEASY)*(pool?.86:1);
 let dx=p.tx-p.x,dy=p.ty-p.y,d=hypot(dx,dy);const sp=min(vm,d*13),ox=p.x,oy=p.y;
 const gr=L.ice&&!pool?(L.hard?.045:.075):.38;p.vx=lerp(p.vx,d>.5?dx/d*sp:0,gr);p.vy=lerp(p.vy,d>.5?dy/d*sp:0,gr);p.x+=p.vx*dt;p.y+=p.vy*dt;
 for(const h of S.hay){if(h.gone>0)h.gone-=dt;const q=R+h.r,e=hypot(p.x-h.x,p.y-h.y)||1;if(h.gone>0&&h.gone<.4&&e<q+4)h.gone=.4;if(solid(h)&&e<q){p.x=h.x+(p.x-h.x)/e*q;p.y=h.y+(p.y-h.y)/e*q}}
 [p.x,p.y]=area(p.x,p.y);
 for(const q of S.apples)if(!q.got&&hypot(p.x-q.x,p.y-q.y)<R+18){q.got=1;S.got++;p.face=1;pig.happy();buzz(30);drops(q.x,q.y-10,'#ff5a4a',10,140);say(S.got===3?'苹果吃光啦！':'真香！',q.x,q.y-46,'#ffd94a',26)}
 // 滚动和沾泥
 const mx=p.x-ox,my=p.y-oy,ds=hypot(mx,my);p.roll=lerp(p.roll,pool&&ds>.3?1:0,.15);
 if(ds>.05){const ux=mx/ds,uy=my/ds;
  if(pool){
   p.m=mul(rot(-uy,ux,0,ds/R),p.m);if(!S.part)p.m=mul(rot(ux,uy,0,ds/R*.3),p.m);else{const b=butt(),h=hypot(b[0],b[1]);if(h>.05)p.m=mul(rot(-b[1]/h,b[0]/h,0,min(ds/R*(S.L.hard?ASSIST:.5),h)),p.m)}p.trail=130;
   if(S.part){if(!S.L.hard&&!pressed())S.rage=min(1,S.rage+ds/S.L.rage.dist*.25); // 闯关模式：没压准也会慢慢涨
    if(pressed()){S.rage=min(1,S.rage+ds/S.L.rage.dist*(S.hold>0?.35:pool.pud?1.8:1));S.rub=.25;if(rnd()<ds*.05)drops(p.x,p.y+6,'#ffb9c6',1,120)}const n=S.order.length;S.order.forEach((k,j)=>p.d[k]=max(S.d0[j],clamp(S.rage*n-j,0,1)));if(S.rage>=1){win();return}}
   else{for(let i=0;i<N;i++){const z=p.m[6]*PT[i][0]+p.m[7]*PT[i][1]+p.m[8]*PT[i][2];if(z<-.45&&!(S.L.tut&&S.ts<3&&p.d[i]>=.78))p.d[i]=min(1,p.d[i]+ds*S.L.gain*(pool.pud?2.6:1))}pool.a-=ds/(pool.pit?750:pool.cold?1000:L.drain)}
   if(rnd()<ds*.09)drops(p.x-ux*20,p.y+4,pick(['#6b4023','#8a5932']),1,110);
  }else{p.h=atan2(my,mx);if(p.trail>0&&(p.trail-=ds)%16<ds)S.marks.push({x:p.x+rnd()*14-7,y:p.y+rnd()*6,r:4+rnd()*6,t:5})}
 }
 if(!pool){const rest=hypot(p.vx,p.vy)<25;let h=rest?1.1:p.h+(sin(p.h)<-.3?(cos(p.h)<0?-.5:.5):0);p.m=ease(p.m,upright(h),rest?.08:.16)}
 for(const q of S.pools){if(q.life&&(q.life-=dt)<0&&q.on){q.on=false;movePool();break}
  if(q!==pool&&!q.life&&!q.pit&&!q.chase&&!q.cold)q.a=min(1,q.a+dt*.075);if(q.a<.14&&!q.dry){q.dry=true;if(q.cold){q.frz=1;q.a=1}if(q===pool)say(q.pit?'泥用完了，再浇点水':q.cold?'又结冰了，再滚个雪球':q.chase?'晒干了，去另一个':'泥被滚干了，换一个！',q.x,q.y-50,'#fff',20)}if(q.dry&&!q.frz&&q.a>.4)q.dry=false}
 if(L.tut)stepTut(dt);else for(const f of S.fs){if(!L.hard)blind(f);f.nap?stepNap(dt,f):f.s==='hat'?chaseHat(dt,f):stepFarmer(dt,f);if(S.phase!=='play')return}
 S.rub=max(0,(S.rub||0)-dt);
 stepWorld(dt,pool);if(S.phase!=='play')return;
 for(const o of S.lobs){o.t+=dt;if(o.t>=o.d&&!o.done){o.done=true;sfx.splash();drops(o.x,o.y,'#8fdcff',18,170);const e=hypot(p.x-o.x,(p.y-o.y)*1.3);if(e<o.r+(S.part?2:8)){wash(.2,atan2(p.y-o.y,p.x-o.x),true,o.f);if(S.phase!=='play')return}else if(e<o.r+40)p.face=.6}}
 S.lobs=S.lobs.filter(o=>o.t<o.d+.25);
 if(!S.part&&mode==='play'&&!S.bum){let v=0,n=0;PT.forEach((u,k)=>{if(u[0]<-.8){v+=p.d[k];n++}});if(v/n>.93){S.bum=1;say('屁股滚好啦！',p.x,p.y-60,'#ffb9c6',26);sfx.giggle()}}
 if(!S.part&&prog()>=RAGE-.0005)mode==='menu'?reset(S.i):startRage();
}

// 首页演示和难度测试用的自动小猪
function bot(){
 const p=S.pig,q=S.pools.filter(q=>q.on&&!q.dry).sort((a,b)=>hypot(a.x-p.x,a.y-p.y)-a.a*60-hypot(b.x-p.x,b.y-p.y)+b.a*60)[0];
 let best=-1e9,bx=p.x,by=p.y;const tree=rainAt()&&S.hay.filter(h=>h.k==='tree').sort((a,b)=>hypot(a.x-p.x,a.y-p.y)-hypot(b.x-p.x,b.y-p.y))[0];
 for(let i=0;i<17;i++){const a=i*TAU/16,r=i===16?0:60,[x,y]=area(p.x+cos(a)*r,p.y+sin(a)*r);let v=0;
  if(tree)v-=max(0,hypot(x-tree.x,y-tree.y)-55)*1.2;
  else if(q){const e=hypot((x-q.x)/q.rx,(y-q.y)/q.ry);v-=max(0,e-.5)*60;const w=S.t*4,u=butt(),l=hypot(u[0],u[1]);if(S.part&&S.smart!==0&&l>.12)v+=(cos(a)*u[0]+sin(a)*u[1])/l*(r?34:0);else v+=(cos(a)*cos(w)+sin(a)*sin(w*1.3))*18}
  else if(S.pools.some(q=>q.frz)){const z=S.pools.filter(q=>q.frz).sort((a,b)=>hypot(a.x-p.x,a.y-p.y)-hypot(b.x-p.x,b.y-p.y))[0],w=S.t*2;v-=p.snow>=.6?hypot(x-z.x,y-z.y):hypot(x-W/2-cos(w)*110,y-(T+B)/2-sin(w)*110)}
  else if(S.valve&&S.valve.t<=0)v-=hypot(x-S.valve.x,y-S.valve.y);
  for(const f of S.fs){
   if(f.s==='wind'||f.s==='act'){const[nx,ny]=nozzle(f);if(f.atk==='jet'||f.atk==='charge'){const e=segD(x,y-14,nx,ny,f.a,S.L.len);v-=max(0,64-e)*5}if(f.atk==='sweep'){const e=hypot(x-f.x,y-f.y);v-=max(0,262-e)*1.5}}
   v-=max(0,(f.nap?NAP+14:75)-hypot(x-f.x,y-f.y))*3;
   if(S.L.night&&!S.part){const d=hypot(x-f.x,y-f.y),k=atan2(y-f.y,x-f.x)-f.look;if(d<230&&abs(atan2(sin(k),cos(k)))<.6)v-=(230-d)*.6}}
  for(const o of S.lobs)if(!o.done)v-=max(0,92-hypot(x-o.x,(y-o.y)*1.3))*5;
  for(const s of S.spr)if(sprOn(s))for(const o of[0,PI])v-=max(0,56-segD(x,y-14,s.x,s.y-16,s.a+o+.25,98))*4;
  if(S.dog&&(S.dog.s==='run'||S.dog.s==='warn'))v-=max(0,130-hypot(x-S.dog.x,y-S.dog.y))*2;
  for(const h of S.hay)v-=max(0,36+h.r-hypot(x-h.x,y-h.y))*4;
  if(v>best)best=v,bx=x,by=y}
 return[bx,by];
}

// ---------- 画面 ----------
let bg;
// 真机的画布不一定认识 ellipse / roundRect / 八位颜色，所以都从这几个函数走
const oval=(c,x,y,rx,ry,r=0,a=0,b=TAU)=>{if(c.ellipse){c.ellipse(x,y,rx,ry,r,a,b);return}for(let i=0;i<=32;i++){const t=a+(b-a)*i/32,u=cos(t)*rx,v=sin(t)*ry,X=x+u*cos(r)-v*sin(r),Y=y+u*sin(r)+v*cos(r);i?c.lineTo(X,Y):c.moveTo(X,Y)}};
const box=(c,x,y,w,h,r)=>{const[a,b,d,e]=(Array.isArray(r)?r:[r,r,r,r]).map(v=>min(v,w/2,h/2));c.moveTo(x+a,y);c.lineTo(x+w-b,y);c.arcTo(x+w,y,x+w,y+b,b);c.lineTo(x+w,y+h-d);c.arcTo(x+w,y+h,x+w-d,y+h,d);c.lineTo(x+e,y+h);c.arcTo(x,y+h,x,y+h-e,e);c.lineTo(x,y+a);c.arcTo(x,y,x+a,y,a);c.closePath()};
const dash=(c,a)=>{if(c.setLineDash)c.setLineDash(a)};
const fade=(h,a)=>`rgba(${[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join()},${a})`;
const el=(c,x,y,rx,ry,col,r=0)=>{c.fillStyle=col;c.beginPath();oval(c,x,y,max(0,rx),max(0,ry),r);c.fill()};
const rr=(c,x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();box(c,x,y,w,h,r);c.fill()};
const poly=(c,col,...p)=>{c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.fill()};
let bgT='';
const TB={hgarden:'garden',hsnow:'snow',hsun:'sun'},TH={ // 天空 / 远山 / 草地 / 草叶 / 泥潭边 / 锁定预警色
 farm:{sky:['#58c3ee','#d3f3f2'],hill:['#a5dba0','#8bcd84'],g:['#93d160','#6dba4b'],tuft:'#4f9a3a',edge:'#4f9a3a'},
 autumn:{sky:['#f7b55c','#fdeac0'],hill:['#e0a04c','#cf8440'],g:['#dcc65a','#bfa03c'],tuft:'#8f7a28',edge:'#94792a'},
 garden:{sky:['#64cfe0','#dcf7e4'],hill:['#7ed0a0','#5cbb8a'],g:['#74cc7c','#48a868'],tuft:'#2d8452',edge:'#2d8452'},
 sun:{sky:['#ffb52e','#fff0b0'],hill:['#eec069','#dfa84e'],g:['#f6de94','#e6bd66'],tuft:'#b98e3a',edge:'#c39a48',lock:'#e2442f'},
 yard:{sky:['#7ab8f2','#e6f2ff'],hill:['#9cd67a','#7fc462'],g:['#b5da62','#86bd45'],tuft:'#5f9430',edge:'#5f9430'},
 rain:{sky:['#4d6474','#a3b9bf'],hill:['#6d9a92','#568579'],g:['#77ac8c','#548c74'],tuft:'#346a56',edge:'#346a56'},
 snow:{sky:['#8cbfe8','#eef7ff'],hill:['#dcebf7','#c5dcee'],g:['#f4f9fd','#cfe2f0'],tuft:'#a8c6dc',edge:'#a9c8de',lock:'#e2442f'},
 night:{sky:['#101a48','#38508c'],hill:['#2c4a70','#25405f'],g:['#5c9a7c','#3f7a68'],tuft:'#2c5c50',edge:'#2c5c50'},
 dusk:{sky:['#e2607a','#ffd08a'],hill:['#b86a7c','#9c5a70'],g:['#b9bf62','#8e9c4a'],tuft:'#62702c',edge:'#62702c'},
 hgarden:{sky:['#2b1b52','#b06a9c'],hill:['#4a3a78','#3c2f66'],g:['#5fa878','#37795a'],tuft:'#235c44',edge:'#235c44'},
 hsnow:{sky:['#3d5674','#a9bfd2'],hill:['#9db4c8','#839db4'],g:['#d5e4ef','#a5c0d4'],tuft:'#7f9fb8',edge:'#7f9fb8',lock:'#e2442f'},
 hsun:{sky:['#c8321c','#ffb347'],hill:['#b8562a','#9c4422'],g:['#eeb765','#d08a40'],tuft:'#965a24',edge:'#a0642a',lock:'#e2442f'},
 hell:{sky:['#2c0d1c','#e2502c'],hill:['#7c2430','#5e1a28'],g:['#d0705a','#a2443e'],tuft:'#742a2a',edge:'#742a2a'}};
function pine(c,x,y,k){for(let i=0;i<3;i++){const w=(26-i*6)*k,h=y-i*15*k;poly(c,'#3f8a72',x-w,h,x,h-26*k,x+w,h);poly(c,'#fff',x-w*.45,h-14*k,x,h-26*k,x+w*.45,h-14*k)}}
function paintBg(){
 const th=S?S.L.theme:'farm',t=TH[th],id=TB[th]||th;bgT=th+(S&&S.L.dog?'+':'');
 bg=bg||newCanvas();bg.width=W*SC;bg.height=H*SC;const c=bg.getContext('2d');c.scale(SC,SC);
 let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;
 let q=c.createLinearGradient(0,0,0,T);q.addColorStop(0,t.sky[0]);q.addColorStop(1,t.sky[1]);c.fillStyle=q;c.fillRect(0,0,W,T);
 if(id==='sun'){el(c,120,T-62,46,46,'#fff3b8');el(c,120,T-62,34,34,'#fff')}
 if(id==='dusk')el(c,150,T-8,52,52,'#fff0a8');if(id==='hell')el(c,150,T-14,48,48,'#ff9a3c');
 if(id==='night'){for(let i=0;i<34;i++)el(c,r()*W,r()*T*.8,1+r(),1+r(),'#fff');el(c,228,T-44,18,18,'#fff3b8');el(c,236,T-49,16,16,'#26397a')}
 if(id==='rain')for(let i=0;i<9;i++)el(c,i*52,T-78+r()*16,46,20,i%2?'#6f8793':'#5d7583');
 el(c,60,T+8,150,48,t.hill[0]);el(c,330,T+14,190,60,t.hill[1]);
 if(id==='snow'){pine(c,120,T-6,1.1);pine(c,180,T-10,.8);pine(c,232,T-4,1)}
 // 谷仓
 const B1=id==='night'?['#6e3448','#582a40','#3a2038']:id==='hell'?['#7a1c1c','#5a1418','#380d14']:['#c8402f','#a32f22','#6e2a20'];
 c.fillStyle=B1[0];c.fillRect(276,T-52,84,60);poly(c,B1[1],338,T-52,360,T-52,360,T+8,338,T+8);poly(c,id==='snow'?'#fff':B1[2],266,T-48,284,T-76,318,T-90,352,T-76,370,T-48);c.fillStyle=id==='night'||id==='hell'?'#ffd94a':'#fff';c.fillRect(298,T-30,28,38);c.fillStyle=B1[2];c.fillRect(301,T-27,22,35);
 q=c.createLinearGradient(0,T,0,H);q.addColorStop(0,t.g[0]);q.addColorStop(1,t.g[1]);c.fillStyle=q;c.fillRect(0,T-2,W,H-T+2);
 c.fillStyle='rgba(255,255,255,.09)';for(let i=0;i<7;i+=2){const y=T+i*(H-T)/7,h=(H-T)/7;c.beginPath();c.moveTo(0,y+20);c.quadraticCurveTo(200,y-24,W,y+16);c.lineTo(W,y+h+16);c.quadraticCurveTo(200,y+h-24,0,y+h+20);c.fill()}
 for(let i=0;i<70;i++){const x=r()*W,y=T+20+r()*(H-T-20);c.strokeStyle=t.tuft;c.lineWidth=2;c.lineCap='round';c.beginPath();c.moveTo(x-4,y-6);c.lineTo(x,y);c.lineTo(x+1,y-8);c.moveTo(x,y);c.lineTo(x+6,y-5);c.stroke()}
 const spot=(n,f)=>{for(let i=0;i<n;i++)f(r()*W,T+36+r()*(H-T-46),i)};
 if(id==='farm'||id==='yard'||id==='dusk')spot(20,(x,y)=>{const k=r()<.5?'#fff':'#ffe16b';for(let j=0;j<5;j++)el(c,x+cos(j*TAU/5)*3.4,y+sin(j*TAU/5)*3,2.4,2.2,k);el(c,x,y,1.8,1.8,'#f29a2e')});
 if(id==='autumn')spot(34,(x,y,i)=>{el(c,x,y,6,3,['#d8562a','#e88a2a','#b8402a'][i%3],r()*3)});
 if(id==='garden')for(const[y,k]of[[.12,0],[.47,1],[.95,0]])for(let x=20;x<W;x+=30){const v=T+(B-T)*y;if(k){el(c,x,v+4,12,4,'rgba(45,132,82,.4)');el(c,x,v,11,8.5,'#f08a2a');el(c,x,v,4.5,8.5,'#ffa84e');rr(c,x-1.5,v-13,3,6,1,'#2d8452')}else{el(c,x,v+3,14,6,'rgba(45,132,82,.4)');el(c,x,v,13,10,'#3aa04e');el(c,x-3,v-2,8,7,'#8fdc72');el(c,x-2,v-3,4,3.5,'#d0f5a8')}}
 if(id==='sun')spot(16,(x,y)=>{c.strokeStyle='#cfa04a';c.lineWidth=2;c.beginPath();c.moveTo(x-16,y);c.lineTo(x-4,y+4);c.lineTo(x+4,y-5);c.lineTo(x+16,y-2);c.moveTo(x-4,y+4);c.lineTo(x,y+13);c.stroke()});
 if(id==='yard'){spot(9,(x,y)=>{el(c,x,y,4,3.4,'#6fa238');for(let j=0;j<3;j++)el(c,x-5+j*5,y-6,1.9,2.3,'#6fa238')});spot(4,(x,y)=>{c.strokeStyle='#fffbe8';c.lineWidth=5;c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y+4);c.stroke();for(const[a,b]of[[-9,-3],[-10,3],[9,1],[8,7]])el(c,x+a,y+b,3.6,3.6,'#fffbe8')})}
 if(id==='rain')spot(12,(x,y)=>{el(c,x,y,18+r()*12,7,'#8fc4c2');el(c,x-4,y-2,8,2,'#c4e6e2')});
 if(id==='snow'){spot(22,(x,y)=>el(c,x,y,20+r()*18,6,'rgba(255,255,255,.69)'));const x=34,y=T+(B-T)*.52;el(c,x,y+4,22,6,'rgba(143,179,204,.533)');el(c,x,y-8,19,17,'#fff');el(c,x,y-32,13,13,'#fff');el(c,x-4,y-35,1.8,1.8,'#2b1410');el(c,x+5,y-35,1.8,1.8,'#2b1410');poly(c,'#f08a2a',x,y-32,x+14,y-29,x,y-28);rr(c,x-12,y-23,24,6,3,'#d8362a')}
 if(id==='hell')spot(18,(x,y,i)=>{if(i%3){c.strokeStyle='#ffb04a';c.lineWidth=2.5;c.beginPath();c.moveTo(x-14,y);c.lineTo(x-3,y+4);c.lineTo(x+5,y-4);c.lineTo(x+15,y);c.stroke()}else{el(c,x,y,9,6,'#742a2a');el(c,x-1,y-2,8,5,'#8e3a36')}});
 // 栅栏
 const fc=id==='night'?['#7d7890','#5f5a78','#8f8aa2','#6a6582']:id==='hell'?['#6a2c2c','#4c1c20','#7e3836','#5a2426']:['#d9a56a','#b27c44','#f0c188','#c58e53'];
 for(const y of[T-16,T-2]){c.fillStyle=fc[0];c.fillRect(0,y,W,7);c.fillStyle=fc[1];c.fillRect(0,y+5,W,2)}
 for(let x=8;x<W;x+=44){rr(c,x,T-28,12,40,[6,6,0,0],fc[2]);c.fillStyle=fc[3];c.fillRect(x+8,T-24,4,36);el(c,x+6,T+13,11,3,fade(t.tuft,.4));if(id==='snow')rr(c,x-2,T-32,16,8,4,'#fff')}
 rr(c,24,T-22,10,36,3,'#8b99a3');rr(c,20,T-26,30,10,4,'#a9b7c0');rr(c,42,T-22,8,12,2,'#8b99a3');rr(c,18,T-34,20,6,3,'#d8362a');
 if(S&&S.L.dog){const x=352,y=T+30;rr(c,x-24,y-38,48,42,4,'#e8a35a');poly(c,'#c8402f',x-32,y-34,x,y-62,x+32,y-34);el(c,x-2,y-10,13,16,'#5a3419');c.fillStyle='#5a3419';c.fillRect(x-15,y-10,26,14)}
}
function mix(a,b,t){const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));a=p(a);b=p(b);return`rgb(${a.map((v,i)=>lerp(v,b[i],t)|0)})`}
const MUDC='#6b4023';
function drawPig(c,p,o={}){ // p: {m,d}; 中心在原点，半径 R
 const K=.7071,V=q=>[q[0]*R,(q[1]-q[2])*K*R,(q[1]+q[2])*K],w=q=>V(ap(p.m,q));
 const near=(q)=>{let b=-2,k=0;for(let i=0;i<N;i++){const d=dot(q,PT[i]);if(d>b)b=d,k=i}return p.d[k]};
 const part=[];const add=(q,r,fn,front)=>{const l=hypot(...q),u=q.map(v=>v/l),v=w(u),e=l;part.push({x:v[0]*e,y:v[1]*e,z:v[2]+(front||0),dirt:near(u),fn,r})};
 for(const s of[-1,1]){
  add([.45,.62*s,.82],0,(c,q)=>{const a=atan2(q.y,q.x)+PI/2;c.save();c.translate(q.x,q.y);c.rotate(a);poly(c,mix('#f0788f','#4d2c17',q.dirt),-10,6,0,-13,10,6);poly(c,mix('#ffb9c6',MUDC,q.dirt),-5,5,0,-7,5,5);c.restore()});
  for(const f of[.5,-.5])add([f,.42*s,-.86],0,(c,q)=>{el(c,q.x,q.y,7.5,7.5,mix('#f0849a','#5a3419',q.dirt));el(c,q.x,q.y+2.5,5.5,4,mix('#a84a5e','#3a2010',q.dirt))});
 }
 add([-1.1,0,.15],0,(c,q)=>{c.strokeStyle=mix('#f0788f','#4d2c17',q.dirt);c.lineWidth=4;c.lineCap='round';c.beginPath();for(let i=0;i<14;i++)c[i?'lineTo':'moveTo'](q.x+cos(i*.75)*4.5,q.y-i*.75+sin(i*.75)*3);c.stroke()});
 part.sort((a,b)=>a.z-b.z);for(const q of part)if(q.z<0)q.fn(c,q);
 c.save();c.beginPath();c.arc(0,0,R,0,TAU);c.fillStyle='#ffa6b7';c.fill();c.clip();
 el(c,6,10,R*1.05,R*.98,'#ff93a8');el(c,-6,-7,R*.93,R*.9,'#ffb3c1');
 for(let i=0;i<N;i++){const d=p.d[i];if(d<.06)continue;const v=w(PT[i]);if(v[2]<-.12)continue;const a=atan2(v[1],v[0]),k=.3+min(1,d*1.15)*.7;el(c,v[0],v[1],R*.27*k*max(.35,v[2]),R*.27*k,(i%5===0)?'#7a4b2a':i%7===0?'#5c351b':MUDC,a)}
 if(o.ring){const v=w(o.ring);if(v[2]>-.1){const a=atan2(v[1],v[0]);c.strokeStyle='#fff';c.lineWidth=3;dash(c,[5,4]);c.beginPath();oval(c,v[0]*.9,v[1]*.9,R*.62*max(.35,v[2]),R*.62,a,0,TAU);c.stroke();dash(c,[])}}
 c.globalAlpha=.16;c.beginPath();c.rect(-R,-R,R*2,R*2);c.arc(-7,-8,R*1.02,0,TAU,true);c.fillStyle='#2a0f12';c.fill();c.globalAlpha=1;
 c.restore();
 for(const q of part)if(q.z>=0)q.fn(c,q);
 // 脸
 const n=w([1,0,.02]);
 if(n[2]>-.35){const a=atan2(n[1],n[0]);
  for(const s of[-1,1]){const e=w([.8,.4*s,.42].map(v=>v/1)),l=1;if(e[2]>.05){if(o.sad){c.strokeStyle='#2b1410';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(e[0]-4,e[1]-3);c.lineTo(e[0]+4,e[1]+3);c.moveTo(e[0]+4,e[1]-3);c.lineTo(e[0]-4,e[1]+3);c.stroke()}else if(o.happy){c.strokeStyle='#2b1410';c.lineWidth=3.4;c.lineCap='round';c.beginPath();c.arc(e[0],e[1]+2,4.5,PI*1.05,PI*1.95);c.stroke()}else{el(c,e[0],e[1],5.6,6.2,'#fff');el(c,e[0]+n[0]*.05,e[1]+1,3.5,4.2,'#2b1410');el(c,e[0]-1,e[1]-1,1.3,1.5,'#fff')}}}
  const dirt=near([1,0,0])*.8,x=n[0]*1.1,y=n[1]*1.1,sq=max(.5,n[2]);
  el(c,x,y+2,11.5,9.5,mix('#e0667f','#3f2413',dirt));el(c,x,y,11.5,9.2,mix('#ff8298','#5a3419',dirt));
  const nx=w([1,.13,.02]),dx=(nx[0]-n[0])||0,dy=(nx[1]-n[1])||0,h=hypot(dx,dy)||1;for(const s of[-1,1])el(c,x+dx/h*4*s,y+dy/h*4*s,2,3.1,'#7d2a3c');
 }
 if(o.wet){el(c,-10,-13,4,6,'#c9f1ff');el(c,12,2,3,5,'#c9f1ff')}
}
function hat(c,dark){el(c,1,-82,28,7.5,'#c98f2c');el(c,1,-84,28,7,'#f2c14e');rr(c,-13,-101,28,18,[12,12,3,3],'#f7cf69');c.fillStyle=dark?'#2b1a12':'#d8362a';c.fillRect(-13,-90,28,5)}
function drawFarmer(c,f){
 const hell=f.k!=='old'&&f.k!=='santa',boss=f.k==='hell',santa=f.k==='santa',rage=!!mad()&&!f.nap,m=f.mudT>0,skin=rage?'#ef5a43':hell?'#eba27a':'#f2bd95',shirt=m?'#7a4b2a':boss||santa?'#d8362a':hell?'#3f9a6b':'#f4efe0',ov=m?'#54301a':boss?'#263c68':santa?'#b3241c':hell?'#8a5a34':'#4f7fb5',st=sin(f.walk*.16);
 const wade=f.s!=='slip'&&inPool(f.x,f.y,.9);
 c.save();c.translate(f.x,f.y+(wade?7:0));if(!wade)el(c,0,2,26,8,'rgba(42,90,32,.333)');
 if(f.s==='slip'){c.translate(0,-10);c.rotate(-1.45*f.dir)}
 const wd=f.s==='wind',k=boss?1.12:1;if(wd&&f.atk==='charge')c.translate(sin(S.t*50)*2,0);
 c.scale(f.dir*k,k*(wd?1-.06*sin(PI*min(1,1-f.t/f.w)):1));
 const run=f.s==='slip'?sin(S.t*22):st;
 // 腿
 for(const s of[-1,1]){const l=max(0,run*s)*6-(wade?5:0);rr(c,s*8-6,-22-l,12,16,3,ov);rr(c,s*8-7,-9-l,17,10,[5,6,3,3],hell?'#2a2320':'#7a4a26')}
 if(wade){const r=1+.08*sin(f.walk*.16);el(c,0,1,23*r,6.5*r,'#7d5030');el(c,0,2,20*r,6*r,'#5a3419')}
 if(boss||f.j){rr(c,-27,-60,15,34,6,'#4db8f0');rr(c,-27,-60,6,34,[6,0,0,6],'#8fdcff');c.fillStyle='#8b99a3';c.fillRect(-27,-48,15,4)}
 rr(c,-17,-56,34,38,11,shirt);rr(c,-15,-42,30,24,[4,4,9,9],ov);c.fillStyle=ov;c.fillRect(-12,-56,6,16);c.fillRect(6,-56,6,16);el(c,-9,-41,2.4,2.4,'#ffd94a');el(c,9,-41,2.4,2.4,'#ffd94a');
 c.fillStyle='rgba(0,0,0,.094)';c.beginPath();box(c,-17,-56,9,38,[11,0,0,11]);c.fill();
 // 头
 rr(c,-16,-84,33,31,13,skin);el(c,17,-67,6,5,rage?'#d23c2a':hell?'#d9845c':'#e59f78');
 c.strokeStyle=c.fillStyle='#2b1a12';c.lineWidth=3;c.lineCap='round';
 const nap=f.k==='old'&&(f.nap||S.L.tut)&&!rage&&(f.s==='walk'||f.s==='cool')&&f.t>.6;
 if(nap){c.beginPath();c.moveTo(-1,-72);c.lineTo(5,-71);c.moveTo(10,-71);c.lineTo(15,-72);c.stroke()}
 else if(f.s==='slip'){c.lineWidth=2.4;for(const x of[2,12]){c.beginPath();c.moveTo(x-3,-75);c.lineTo(x+3,-69);c.moveTo(x+3,-75);c.lineTo(x-3,-69);c.stroke()}}
 else{el(c,3,-71,4,4.4,'#fff');el(c,12,-71,4,4.4,'#fff');el(c,4.5,-70.5,2,2.4,'#2b1a12');el(c,13.5,-70.5,2,2.4,'#2b1a12');if(hell||rage||wd){c.beginPath();c.moveTo(-3,-80);c.lineTo(6,-76);c.moveTo(18,-80);c.lineTo(10,-76);c.stroke()}}
 if(hell){c.fillStyle='#2b1a12';c.beginPath();c.moveTo(9,-64);c.quadraticCurveTo(-3,-66,-6,-57);c.quadraticCurveTo(5,-56,9,-61);c.quadraticCurveTo(15,-56,24,-58);c.quadraticCurveTo(20,-66,9,-64);c.fill()}
 else{c.fillStyle='#fff';c.beginPath();c.moveTo(-14,-64);c.quadraticCurveTo(4,-58,18,-62);c.quadraticCurveTo(18,-42,3,-43);c.quadraticCurveTo(-13,-46,-14,-64);c.fill()}
 if(rage||wd){el(c,9,-54,5,rage?5:3.5,'#6b1510')}
 // 草帽
 if(santa){poly(c,'#d8362a',-15,-84,2,-112,18,-84);poly(c,'#d8362a',0,-110,-22,-98,-6,-92);el(c,-22,-96,6,6,'#fff');rr(c,-19,-89,40,11,5,'#fff');c.restore()}
 else{if(f.s==='hat')rr(c,-14,-88,28,10,[8,8,0,0],hell?'#5a3a22':'#e8e4dc');else hat(c,hell);c.restore()}
 if(f.s==='hat'){c.save();c.translate(f.hx,f.hy+72+sin(S.t*7)*5);c.rotate(sin(S.t*6)*.3);hat(c,hell);c.restore()}
 // 手和水枪
 if(f.s!=='slip'){const sx=f.x+f.dir*8,sy=f.y-42*k,[x,y]=nozzle(f);
  c.lineCap='round';c.strokeStyle=shirt;c.lineWidth=10;c.beginPath();c.moveTo(sx,sy);c.lineTo(lerp(sx,x,.7),lerp(sy,y,.7));c.stroke();
  el(c,lerp(sx,x,.75),lerp(sy,y,.75),6,6,skin);
  if(f.s==='mud');else{c.save();c.translate(x,y);c.rotate(f.a);rr(c,-14,-4.5,16,9,3,'#d8362a');rr(c,0,-6.5,8,13,3,'#ffd94a');c.restore()}
 }
 if(rage&&f.s!=='slip'&&f.s!=='mud')for(const s of[-1,1]){const t=(S.t*2.4+(s>0?.5:0))%1;c.globalAlpha=1-t;el(c,f.x+s*(20+t*14),f.y-92*k-t*20,5+t*7,5+t*7,'#fff');c.globalAlpha=1}
 if(nap){const t=S.t*.7%1;label(c,'Z',f.x+22+t*10,f.y-96-t*20,14+t*8,'#fff')}
 if(f.s==='slip')for(let i=0;i<3;i++){const a=S.t*5+i*2.1;label(c,'★',f.x-f.dir*58+cos(a)*20,f.y-26+sin(a)*7,15,'#ffd94a')}
 if(wd){const z=f.locked?44:34;label(c,'！',f.x+3,f.y-112*k,z,f.locked?'#ff4a36':'#ffd94a')}
}
function label(c,s,x,y,z,col,ln='#3b2114'){c.font=`${z}px ${F}`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=max(3,z*.24);c.strokeStyle=ln;c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y)}
function drawPool(c,q){
 const k=poolR(q);if(k<=.02)return;const x=q.x,y=q.y,a=q.rx*k,b=q.ry*k;
 if(q.frz){const z=1.08;el(c,x,y+4,q.rx*z,q.ry*z,TH[S.L.theme].edge);el(c,x,y,q.rx*z,q.ry*z,'#8fc4e8');el(c,x,y-2,q.rx*.94,q.ry*.92,'#c3e6fa');el(c,x-q.rx*.35,y-q.ry*.4,q.rx*.3,q.ry*.1,'#fff',-.25);c.strokeStyle='#fff';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(x-18,y+14);c.lineTo(x-2,y+2);c.lineTo(x+16,y+10);c.moveTo(x-2,y+2);c.lineTo(x+8,y-16);c.stroke();return}
 if(q.dry){const z=q.pit||q.chase?.95:.55;if(z>.9)el(c,x,y,q.rx*z*1.08,q.ry*z*1.08,TH[S.L.theme].edge);el(c,x,y,q.rx*z,q.ry*z,'#c19a63');if(q.pit&&q.a>.02)el(c,x,y,q.rx*z*q.a*1.6,q.ry*z*q.a*1.6,'#9a7040');if(q.soon){c.globalAlpha=.5+.4*sin(S.t*9);el(c,x,y,q.rx*.6,q.ry*.6,'#6b4023');c.globalAlpha=1;for(let i=0;i<4;i++){const u=(S.t*1.4+i*.27)%1;el(c,x+sin(i*2.4)*q.rx*.4,y+cos(i*3.1)*q.ry*.35-u*12,5*u+2,5*u+2,'#8a5932')}}c.strokeStyle='#9a7443';c.lineWidth=2;c.beginPath();c.moveTo(x-24,y-4);c.lineTo(x-6,y+3);c.lineTo(x+8,y-7);c.lineTo(x+24,y+2);c.moveTo(x-6,y+3);c.lineTo(x-2,y+15);c.stroke();return}
 if('pud'in q){c.globalAlpha=.55+.3*sin(S.t*6);c.strokeStyle='#ffd94a';c.lineWidth=5;c.beginPath();oval(c,x,y,a*1.2,b*1.2);c.stroke();c.globalAlpha=1}
 const blob=(m,oy,col)=>{c.fillStyle=col;c.beginPath();for(let i=0;i<=40;i++){const t=i/40*TAU,w=1+.05*sin(t*3+q.x)+.035*sin(t*5+S.t*1.6);c[i?'lineTo':'moveTo'](x+cos(t)*a*w*m,y+oy+sin(t)*b*w*m)}c.fill()};
 blob(1.13,3,TH[S.L.theme].edge);blob(1.07,1,'#8a5932');blob(.98,3,'#6b4023');blob(.72,5,'#5a3419');
 el(c,x-a*.36,y-b*.42,a*.26,b*.1,'#a87849',-.25);el(c,x-a*.02,y-b*.55,a*.07,b*.06,'#a87849');
 const t=(S.t*.5+q.x)%1;c.globalAlpha=1-t;c.strokeStyle='#a87849';c.lineWidth=2;c.beginPath();oval(c,x+a*.35,y+b*.25,3+t*8,2+t*5,0,0,TAU);c.stroke();c.globalAlpha=1;
}
function drawTree(c,h){const a=S.pig&&hypot(S.pig.x-h.x,S.pig.y-h.y)<74?.5:1;c.globalAlpha=a;if(S.L.ice){for(let i=0;i<4;i++){const w=58-i*11,y=h.y-22-i*26;poly(c,i%2?'#3f8a72':'#347a64',h.x-w,y,h.x,y-46,h.x+w,y);poly(c,'#fff',h.x-w*.5,y-23,h.x,y-46,h.x+w*.5,y-23,h.x+w*.2,y-18,h.x,y-25,h.x-w*.22,y-17)}c.globalAlpha=1;return}for(const[x,y,q,k]of[[0,-74,44,'#2c6b4c'],[-30,-58,32,'#2c6b4c'],[32,-60,33,'#2c6b4c'],[-4,-82,38,'#3f8a5e'],[-28,-66,24,'#3f8a5e'],[24,-72,24,'#3f8a5e'],[-14,-94,18,'#5aa874']])el(c,h.x+x,h.y+y,q,q*.86,k);c.globalAlpha=1}
function drawSpr(c,q){const on=sprOn(q);el(c,q.x,q.y+2,15,6,'rgba(42,90,32,.333)');rr(c,q.x-4,q.y-14,8,16,3,'#8b99a3');rr(c,q.x-13+(on===1?rnd()*3:0),q.y-21,26,9,4,on===1?'#ffd94a':'#d8362a');if(on===1)label(c,'！',q.x,q.y-40,26,'#ffd94a')}
function drawDog(c,g){const r=g.s==='run'||g.s==='back'||g.s==='fetch',st=r?sin(g.run*.2)*6:0,Y='#e8a23c',D='#b87424';c.save();c.translate(g.x,g.y);el(c,0,2,22,7,'rgba(42,58,16,.333)');if(g.s==='slip')c.rotate(-.3);c.scale(g.dir,1);
 c.strokeStyle=Y;c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(-17,-18);c.quadraticCurveTo(-28,-24,-25+sin(S.t*16)*4,-36);c.stroke();
 for(const[x,k]of[[-13,1],[-6,-1],[7,-1],[13,1]])rr(c,x-3+st*k*.6,-10,7,12,3,k>0?Y:D);
 rr(c,-20,-27,38,20,10,Y);el(c,0,-10,12,4,'#fff3d6');rr(c,6,-46,27,24,11,Y);el(c,30,-30,9,7,'#fff3d6');el(c,36,-33,4,3.2,'#2b1410');el(c,10,-38,6,11,D,.25);
 if(g.s==='slip')label(c,'×',22,-38,14,'#fff');else el(c,22,-38,2.6,3.2,'#2b1410');if(r||g.s==='warn')rr(c,27,-26,7,g.lick?14:9,3.5,'#ff7a90');rr(c,5,-26,14,5,2,'#d8362a');c.restore();if(g.s==='warn')label(c,'！',g.x,g.y-66,38,'#ff4a36')}
function dark(c){ // 黑夜：只看得清手电筒照到的地方
 if(!nc)nc=newCanvas();const n=nc,k=.5;if(n.width!==(W*k|0)||n.height!==(H*k|0)){n.width=W*k|0;n.height=H*k|0}const x=n.getContext('2d');x.setTransform(k,0,0,k,0,0);x.globalCompositeOperation='source-over';x.clearRect(0,0,W,H);x.fillStyle=`rgba(11,20,64,${S.flies.length?S.light>0?.8-.55*min(1,S.light):.94:.8})`;x.fillRect(0,0,W,H);x.globalCompositeOperation='destination-out';
 const hole=(a,b,q,v)=>{const l=x.createRadialGradient(a,b,0,a,b,q);l.addColorStop(0,`rgba(0,0,0,${v})`);l.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=l};
 hole(S.pig.x,S.pig.y-12,95,.85);x.fillRect(0,0,W,H);
 for(const q of S.apples)if(!q.got){hole(q.x,q.y-8,34,.7);x.fillRect(0,0,W,H)}
 for(const f of S.fs){hole(f.x,f.y-30,60,.8);x.fillRect(0,0,W,H);if(f.s==='slip'||f.nap)continue;hole(f.x,f.y-18,290,1);x.beginPath();x.moveTo(f.x,f.y-18);x.arc(f.x,f.y-18,272,f.look-.47,f.look+.47);x.fill()}
 c.drawImage(n,0,0,W,H);
 for(const f of S.fs)if(f.s!=='slip'&&!f.nap){const l=c.createRadialGradient(f.x,f.y-18,0,f.x,f.y-18,272);l.addColorStop(0,f.mem>0?'rgba(255,106,74,.533)':'rgba(255,226,122,.533)');l.addColorStop(1,f.mem>0?'rgba(255,106,74,.133)':'rgba(255,226,122,.133)');c.fillStyle=l;c.beginPath();c.moveTo(f.x,f.y-18);c.arc(f.x,f.y-18,258,f.look-.47,f.look+.47);c.fill()}
 for(const q of S.flies)if(!q.off)for(let i=0;i<9;i++){const a=S.t*(1+i%3*.4)+i*2.1,z=6+i*2.2;c.globalAlpha=.3;el(c,q.x+cos(a)*z,q.y-10+sin(a*1.3)*z*.8,8,8,'#e8ff8a');c.globalAlpha=1;el(c,q.x+cos(a)*z,q.y-10+sin(a*1.3)*z*.8,3,3,'#f6ffc0')}
 if(!S.flies.length)for(let i=0;i<12;i++){const a=.5+.5*sin(S.t*2+i*2);c.globalAlpha=a;el(c,(i*67+sin(S.t*.4+i)*24)%W,T+60+(i*113%(H-T-90))+cos(S.t*.5+i)*14,2.4,2.4,'#e8ff8a')}c.globalAlpha=1}
let nc;
function weather(c){
 const id=TB[S.L.theme]||S.L.theme,t=S.t+S.pt*.001,ice=S.L.ice;
 if(S.L.rain){const v=rainAt();if(v){c.fillStyle=ice?(v===2?'rgba(255,255,255,.439)':'rgba(93,122,148,.267)'):v===2?'rgba(27,52,74,.227)':'rgba(27,52,74,.133)';c.fillRect(-20,-20,W+40,H+40)}if(v===2){c.strokeStyle=ice?'rgba(255,255,255,.867)':'rgba(213,241,255,.6)';c.lineWidth=ice?4:2;c.lineCap='round';c.beginPath();for(let i=0;i<70;i++){const x=(i*97+t*(ice?620:140))%(W+40)-20,y=(i*211+t*(ice?300:900))%(H+40)-20;c.moveTo(x,y);c.lineTo(x-(ice?13:4),y+(ice?-6:18))}c.stroke();if(!ice&&rainT()%(S.L.hard?10.5:12)<(S.L.hard?6.62:9.12)){c.fillStyle='rgba(255,255,255,.467)';c.fillRect(-20,-20,W+40,H+40)}}}
 if(id==='snow')for(let i=0;i<44;i++){const q=1.5+i%4*.8;el(c,(i*83+sin(t+i)*18+W)%W,(i*137+t*(28+i%5*9))%H,q,q,i%2?'#fff':'#b6d2e6')}
 if(id==='autumn')for(let i=0;i<9;i++)el(c,(i*71+t*16+sin(t*1.4+i)*22)%W,(i*149+t*34)%H,6,3,['#d8562a','#e88a2a','#b8402a'][i%3],t*1.5+i);
 if(id==='sun'){const l=c.createRadialGradient(120,60,20,120,60,H*.8);l.addColorStop(0,'rgba(255,246,176,.4)');l.addColorStop(1,'rgba(255,138,0,.094)');c.fillStyle=l;c.fillRect(-20,-20,W+40,H+40)}
 if(id==='hell')for(let i=0;i<22;i++){c.globalAlpha=.5+.5*sin(t*5+i);const q=1.5+i%3;el(c,(i*79+sin(t+i)*14+W)%W,H-(i*131+t*(40+i%4*16))%H,q,q,'#ffc14a')}c.globalAlpha=1;
}
function drawHay(c,h){if(h.k==='tree'){el(c,h.x,h.y+2,64,34,'rgba(31,74,58,.267)');rr(c,h.x-9,h.y-56,18,62,5,'#7a5230');rr(c,h.x+2,h.y-56,7,62,4,'#5e3d22');return}
 if(h.gone>0){for(let i=0;i<16;i++){const a=i*2.4,q=9+i*2.1;c.strokeStyle=i%2?'#f2c14e':'#d49a2e';c.lineWidth=3;c.lineCap='round';const x=h.x+cos(a)*q,y=h.y-4+sin(a)*q*.5;c.beginPath();c.moveTo(x-6*cos(i),y-3*sin(i));c.lineTo(x+6*cos(i),y+3*sin(i));c.stroke()}if(h.gone<1.2){c.globalAlpha=.4;const g=h.gone;h.gone=0;drawHay(c,h);h.gone=g;c.globalAlpha=1}return}
 el(c,h.x,h.y+7,36,12,'rgba(42,90,32,.333)');rr(c,h.x-31,h.y-34,62,42,15,'#d49a2e');rr(c,h.x-31,h.y-38,62,38,17,'#f2c14e');c.strokeStyle='#d49a2e';c.lineWidth=2.5;c.lineCap='round';for(let i=0;i<8;i++){const x=h.x-22+i*6.3,y=h.y-28+(i*7%18);c.beginPath();c.moveTo(x,y);c.lineTo(x+(i%2?7:-5),y+7);c.stroke()}c.fillStyle='#c4472f';c.fillRect(h.x-18,h.y-38,5,45);c.fillRect(h.x+13,h.y-38,5,45);if(S.L.ice)rr(c,h.x-31,h.y-43,62,14,8,'#fff')}
function warnings(c,f){
 if(f.s==='wind'){const[x,y]=nozzle(f),Q=S.part?{...S.L,...S.L.rage}:S.L,on=f.locked,al=on?.62:.2+.25*(1-f.t/f.w);
  c.save();c.globalAlpha=al;c.fillStyle=on?TH[S.L.theme].lock||'#fff':'#39b4f5';
  if(f.atk==='jet'){const l=reach(x,y,f.a,Q.len);c.translate(x,y);c.rotate(f.a);c.beginPath();box(c,4,-13,max(0,l),26,13);c.fill()}
  if(f.atk==='sweep'){c.beginPath();c.moveTo(x,y);c.arc(x,y,215,f.a-.8,f.a+.8);c.fill();c.globalAlpha=1;for(let i=0;i<3;i++){const a=f.a+f.sd*(-.45+i*.4);c.save();c.translate(x+cos(a)*150,y+sin(a)*150);c.rotate(a+f.sd*PI/2);poly(c,'#1674b8',-8,-10,8,0,-8,10);c.restore()}}
  if(f.atk==='charge'){c.fillStyle=on?'#ff4a36':'#ff9a4a';c.translate(f.x,f.y);c.rotate(f.a);const l=S.L.cv*.7;for(let i=0;i<5;i++){const u=30+i*(l-30)/5;poly(c,on?'#ff4a36':'#ff9a4a',u,-20,u+22,0,u,20,u+9,0)}}
  c.restore();
 }
}
function drawLeaf(c,q){ // 秋天是落叶堆，其他季节是草丛
 const A=S.L.theme==='autumn'?['#b8502a','#d8702a','#e88a2a','#f2b04a']:S.L.theme==='night'?['#2c6b4c','#367d5a','#3f8a5e','#5aa874']:['#2f8a45','#3fa055','#55b868','#7ed07e'],s=S.hid&&hypot(S.pig.x-q.x,S.pig.y-q.y)<34?sin(S.t*22)*1.5:0;
 el(c,q.x,q.y+12,46,13,'rgba(42,58,16,.33)');for(let i=0;i<26;i++){const u=i/26,a=i*2.4,w=42*(1-u*.72);el(c,q.x+cos(a)*w+s,q.y+10-u*44+sin(a)*6,12,7,A[i%4],a)}
}
function drawValve(c,q){const on=q.t>0;el(c,q.x,q.y+3,25,11,'rgba(42,58,16,.33)');el(c,q.x,q.y+(on?1:-3),22,10,'#8b99a3');el(c,q.x,q.y+(on?-1:-8),18,8,on?'#4db8f0':'#d8362a');el(c,q.x,q.y+(on?-2:-10),7,3.4,'#fff');if(!on){const b=abs(sin(S.t*4))*7;poly(c,'#3b2114',q.x-13,q.y-46-b,q.x+13,q.y-46-b,q.x,q.y-24-b);poly(c,'#ffd94a',q.x-8,q.y-43-b,q.x+8,q.y-43-b,q.x,q.y-29-b)}}
function drawBall(c,b){el(c,b.x,b.y+3,14,5,'rgba(42,58,16,.33)');c.save();c.translate(b.x,b.y-11);c.rotate(b.a);el(c,0,0,15,15,'#fff');c.fillStyle='#e23b2e';c.beginPath();c.moveTo(0,0);c.arc(0,0,15,0,PI/3);c.fill();c.beginPath();c.moveTo(0,0);c.arc(0,0,15,TAU/3,PI);c.fill();c.beginPath();c.moveTo(0,0);c.arc(0,0,15,TAU*2/3,TAU*5/6);c.fill();el(c,0,0,4,4,'#ffd94a');c.restore()}
function drawWind(c){ // 起风前有箭头预告，起风后满屏飘叶子
 const w=wind();if(w.soon){const x=W/2,y=T+122,s=w.dir,o=sin(S.t*12)*6;c.globalAlpha=.9;poly(c,'#3b2114',x-s*44+o,y-9,x+s*14+o,y-9,x+s*14+o,y-22,x+s*50+o,y,x+s*14+o,y+22,x+s*14+o,y+9,x-s*44+o,y+9);poly(c,'#fff',x-s*39+o,y-5,x+s*19+o,y-5,x+s*19+o,y-13,x+s*41+o,y,x+s*19+o,y+13,x+s*19+o,y+5,x-s*39+o,y+5);c.globalAlpha=1;label(c,'要刮风了',x,y-36,20,'#fff')}
 if(!w.on)return;c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=3;c.lineCap='round';c.beginPath();for(let i=0;i<16;i++){const u=(i*83+S.t*620)%(W+160)-80,x=w.dir>0?u:W-u,y=T+20+(i*137)%(B-T);c.moveTo(x,y);c.quadraticCurveTo(x+w.dir*30,y-7,x+w.dir*62,y+2)}c.stroke();
 for(let i=0;i<14;i++){const u=(i*61+S.t*430)%(W+60)-30;el(c,w.dir>0?u:W-u,T+(i*97)%(B-T)+sin(S.t*5+i)*14,7,3.5,['#d8562a','#e88a2a','#b8402a'][i%3],S.t*6+i)}
}
function napRing(c,f){ // 睡着的农夫能听到的范围，快醒时圈会变红
 if(!f.nap||f.s!=='walk')return;const u=clamp(f.al,0,1);
 c.globalAlpha=.16+u*.2;el(c,f.x,f.y,NAP,NAP,u>.5?'#ff4a36':'#fff');c.globalAlpha=.8;c.strokeStyle=u>0?'#ff4a36':'#fff';c.lineWidth=3;dash(c,[7,8]);c.beginPath();oval(c,f.x,f.y,NAP,NAP);c.stroke();dash(c,[]);
 if(u>0){c.globalAlpha=1;c.lineWidth=6;c.lineCap='round';c.beginPath();c.arc(f.x,f.y,NAP,-PI/2,-PI/2+TAU*u);c.stroke()}c.globalAlpha=1;
}
function drawApple(c,x,y,r,on=true){ // on=false 是还没拿到的灰色空位
 if(!on){el(c,x,y,r*.95,r*.85,'rgba(0,0,0,.25)');return}
 el(c,x-r*.36,y,r*.72,r*.86,'#e23b2e');el(c,x+r*.36,y,r*.72,r*.86,'#e23b2e');
 el(c,x-r*.5,y-r*.3,r*.2,r*.28,'#ff9a8a',.5);c.strokeStyle='#5a3419';c.lineWidth=r*.2;c.lineCap='round';c.beginPath();c.moveTo(x,y-r*.55);c.lineTo(x+r*.12,y-r*1.15);c.stroke();el(c,x+r*.5,y-r*1.05,r*.42,r*.2,'#6fc04a',-.4);
}
function drawHeart(c,x,y,r,on){const k=on?'#ff5a6e':'rgba(0,0,0,.3)';c.fillStyle=k;c.beginPath();c.moveTo(x,y+r);c.quadraticCurveTo(x-r*1.5,y-r*.1,x-r*.9,y-r*.75);c.quadraticCurveTo(x-r*.3,y-r*1.15,x,y-r*.4);c.quadraticCurveTo(x+r*.3,y-r*1.15,x+r*.9,y-r*.75);c.quadraticCurveTo(x+r*1.5,y-r*.1,x,y+r);c.fill()}
function fingerView(c){ // 手指盖住小猪时，在手指上方开一个小窗，看得到小猪和脚下是不是泥
 const p=S.pig;if(!drag||S.phase!=='play'){S.cover=0;return}
 const x=drag.x/K-OX,y=drag.y/K-OY,py=p.y-17,on=abs(x-p.x)<55&&py>y-42&&py<y+110;S.cover=clamp((S.cover||0)+(on?.08:-.12),0,1);if(S.cover<.3)return;
 const r=46,cx=clamp(x,r+10,W-r-10),up=y-118>T-10,cy=up?y-118:y+150,z=min(1,(S.cover-.3)*3),q=TH[S.L.theme];
 c.save();c.globalAlpha=z;el(c,cx,cy,r+5,r+5,'#fff');c.save();c.beginPath();c.arc(cx,cy,r,0,TAU);c.clip();c.fillStyle=inPool(p.x,p.y)?'#6b4023':q.g[0];c.fillRect(cx-r,cy-r,r*2,r*2);c.translate(cx,cy+2);
 drawPig(c,p,{wet:p.wet>0,sad:p.wet>0,happy:p.face>0||p.roll>.5,ring:S.part?S.tv:null});c.restore();
 if(S.part&&S.rub<=0&&inPool(p.x,p.y)){const b=butt(),a=atan2(b[1],b[0]);c.translate(cx,cy);c.rotate(a);poly(c,'#3b2114',r-4,-15,r+20,0,r-4,15);poly(c,'#ff9eb0',r,-9,r+14,0,r,9)}
 c.restore();
}
function lobMarks(c){
 for(const o of S.lobs)if(!o.done){const t=o.t/o.d;c.globalAlpha=.35;el(c,o.x,o.y,o.r,o.r*.76,'#1b86c9');c.globalAlpha=.6;el(c,o.x,o.y,o.r*t,o.r*.76*t,'#8fdcff');c.globalAlpha=1;c.strokeStyle=S.L.ice?'#1674b8':'#fff';c.lineWidth=3;c.beginPath();oval(c,o.x,o.y,o.r,o.r*.76,0,0,TAU);c.stroke()}
}
function drawJet(c,j,z=1){
 const L=(w,col,a=1)=>{c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=w*z;c.lineCap='round';c.beginPath();c.moveTo(j.x,j.y);c.lineTo(j.x+cos(j.a)*j.l,j.y+sin(j.a)*j.l);c.stroke()};
 L(27,'#2a9be0',.35);L(20,'#4db8f0');L(11,'#a8e6ff');L(4,'#fff');c.globalAlpha=1;
 for(let i=0;i<9;i++){const u=((i/9+S.t*3)%1)*j.l,o=sin(i*9+S.t*30)*11;el(c,j.x+cos(j.a)*u-sin(j.a)*o,j.y+sin(j.a)*u+cos(j.a)*o,3.4,3.4,'#dff7ff')}
 const x=j.x+cos(j.a)*j.l,y=j.y+sin(j.a)*j.l;for(let i=0;i<6;i++){const a=i+S.t*20;el(c,x+cos(a)*13,y+sin(a)*10,7,7,'#e9faff')}
}
function hose(c,f){ // 水管会先鼓起一个包，这是最早的预告
 if(f.j)return;const a=[46,T-10],b=[f.x-f.dir*4,f.y-26],m=[lerp(a[0],b[0],.35)-24,max(a[1],b[1])+34],P=t=>[(1-t)**2*a[0]+2*t*(1-t)*m[0]+t*t*b[0],(1-t)**2*a[1]+2*t*(1-t)*m[1]+t*t*b[1]];
 c.lineCap='round';for(const[w,k]of[[9,'#1f7a52'],[5,'#35b57c']]){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...m,...b);c.stroke()}
 if(f.s==='wind'&&f.atk!=='charge')for(let i=0;i<3;i++){const t=clamp(1.1-f.t/f.w-i*.09,0,1),q=P(t);el(c,...q,11-i*2,11-i*2,'#35b57c');el(c,q[0]-3,q[1]-3,3,3,'#a5efcb')}
}
let shown=0;
function buttGuide(c){ // 箭头指向屁股所在的一侧，往那边滚就能把屁股压到泥里
 const p=S.pig,b=butt(),h=hypot(b[0],b[1]),x=p.x,y=p.y-14;if(!inPool(p.x,p.y))return;
 if(S.rub>0){c.globalAlpha=.9;c.strokeStyle='#ff9eb0';c.lineWidth=6;c.beginPath();oval(c,x,p.y+3,R*1.45,R*.75,0,0,TAU);c.stroke();c.globalAlpha=1;label(c,'蹭到了！',x,y-52,22,'#ffb9c6');return}
 if(b[2]<-.3||h<.12)return;const a=atan2(b[1],b[0]),o=sin(S.t*12)*4;
 c.save();c.translate(x,y);c.rotate(a);c.translate(o,0);poly(c,'#3b2114',36,-13,56,-13,56,-25,86,0,56,25,56,13,36,13);poly(c,'#ff9eb0',41,-8,61,-8,61,-15,78,0,61,15,61,8,41,8);c.restore();
}
function holdMarks(c){const n=Math.ceil(S.hold),z=1-(n-S.hold);for(const q of S.pools)if(q.on&&!q.dry){c.strokeStyle='#ffd94a';c.lineWidth=3;dash(c,[8,7]);c.beginPath();oval(c,clamp(q.x,BIG[0]+6,W-BIG[0]-6),q.y,BIG[0],BIG[1],0,0,TAU);c.stroke();dash(c,[]);label(c,n,q.x,q.y,30+z*16,'#ffd94a')}}
function hud(c){
 const v=prog(),r=!!mad();shown=lerp(shown,v,.15);if(abs(shown-v)>.6)shown=v;const x=22,y=HY,w=W-44,h=25;
 rr(c,x-4,y-4,w+8,h+10,17,'#3b2114');rr(c,x,y,w,h,13,r&&sin(S.t*12)>0?'#ff7a66':'#ffc4cf');
 c.save();c.beginPath();box(c,x,y,w,h,13);c.clip();c.fillStyle='#6b4023';c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y);const e=x+w*shown;c.lineTo(e-3,y);for(let i=0;i<=h;i+=3)c.lineTo(e+sin(i*.5+S.t*6)*3,y+i);c.lineTo(x,y+h);c.fill();c.fillStyle='#8a5932';c.fillRect(x,y+4,max(0,e-x-6),5);c.restore();
 const k=x+w*RAGE;c.fillStyle='#d8362a';c.fillRect(k-1.5,y-2,3,h+4);if(!S.L.hard)for(let i=1;i<4;i++){c.fillStyle=(S.qt||0)>=i?'#ffd94a':'rgba(59,33,20,.35)';c.fillRect(x+w*i/4-1.5,y+3,3,h-6)}
 label(c,`${v*100|0}%`,W/2,y+h/2+1,20,'#fff');
 label(c,S.phase==='win'?'全身滚满啦！':r?S.hold>0?'泥少滚得慢，先躲！':S.L.hard?`还差${S.part[0]}，被冲到就失败！`:`还差${S.part[0]}，小心水柱`:S.part?`只差${S.part[0]}了`:S.L.tut?'第 1 关 教学':lvName(S.i),W/2,y+h+23,17,r?'#ffd94a':'#fff',r?'#a51b12':'#3b2114');
}
function dragPad(c){ // 拖动区：手指放在这里拖，就不会挡住小猪
 const py=B+20,ph=H-BOT+16-py,pc=S.L.night?'#0b1440':TH[S.L.theme].tuft;rr(c,10,py,W-20,ph,26,fade(pc,.55));c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2.5;dash(c,[9,8]);c.beginPath();box(c,14,py+4,W-28,ph-8,22);c.stroke();dash(c,[]);
 const my=py+ph/2-9;for(const s of[-1,1])poly(c,'rgba(255,255,255,.8)',W/2+s*34,my-9,W/2+s*50,my,W/2+s*34,my+9);el(c,W/2,my,17,17,'rgba(255,255,255,.35)');el(c,W/2,my,10,10,'rgba(255,255,255,.85)');
 text(c,'手指放在这里拖，不会挡住小猪',W/2,py+ph-19,15,'rgba(255,255,255,.95)');
}
function counters(c){ // 右上角胶囊左边：苹果；最后一步时：剩几颗心
 for(let i=0;i<S.L.apples.length;i++)drawApple(c,132+i*32,CY+2,12,i<S.got);
 if(S.part&&!S.L.hard)for(let i=0;i<S.L.hp;i++)drawHeart(c,34+i*24,HY+49,9,i<S.hp);
}
function draw(){
 const c=g,p=S.pig;c.setTransform(SC,0,0,SC,OX*SC,OY*SC);c.drawImage(bg,0,0,W,H);
 if(shake>0)c.translate((rnd()-.5)*18*shake,(rnd()-.5)*18*shake);
 for(const q of S.pools)drawPool(c,q);
 for(const o of S.marks){c.globalAlpha=min(.6,o.t*.3);el(c,o.x,o.y,o.r,o.r*.6,'#6b4023')}c.globalAlpha=1;
 if(mad()){c.fillStyle='rgba(140,18,0,.122)';c.fillRect(-20,-20,W+40,H+40)}
 for(const f of S.fs)napRing(c,f);lobMarks(c);if(!S.L.night)for(const f of S.fs)warnings(c,f);for(const f of S.fs)hose(c,f);
 const list=[...S.hay.map(h=>[h.y,()=>drawHay(c,h)]),...S.fs.map(f=>[f.y,()=>drawFarmer(c,f)]),...S.spr.map(q=>[q.y,()=>drawSpr(c,q)]),...S.leaf.map(q=>[q.y+14,()=>drawLeaf(c,q)]),...(S.valve?[[S.valve.y-30,()=>drawValve(c,S.valve)]]:[]),...(S.ball?[[S.ball.y,()=>drawBall(c,S.ball)]]:[]),...S.apples.filter(q=>!q.got).map(q=>[q.y,()=>{el(c,q.x,q.y+4,13,5,'rgba(42,58,16,.35)');drawApple(c,q.x,q.y-10-abs(sin(S.t*2.6+q.x))*5,14)}]),...(S.dog&&S.dog.s!=='hide'?[[S.dog.y,()=>drawDog(c,S.dog)]]:[]),[p.y+3,()=>{
  el(c,p.x,p.y+5,R*.95,R*.36,'rgba(42,58,16,.4)');c.save();const v=hypot(p.vx,p.vy),hop=p.roll<.4&&v>30?abs(sin(S.t*16))*5:0;c.translate(p.x,p.y-17-hop+p.roll*4);if(p.wet>0)c.translate(sin(S.t*70)*2,0);
  if(S.phase==='win'){const z=1+min(.5,S.pt);c.scale(z,z)}drawPig(c,p,{wet:p.wet>0,sad:S.phase==='lose'||p.wet>0,happy:p.face>0||S.phase==='win'||p.roll>.5,ring:S.part&&S.phase!=='win'?S.tv:null});if(p.snow>.04){const z=R*(1+.42*p.snow);c.globalAlpha=.3+.45*p.snow;el(c,0,0,z,z,'#fff');c.globalAlpha=min(1,p.snow*1.4);c.strokeStyle=p.snow>=.6?'#5aa2d8':'#c5dcee';c.lineWidth=3.5;c.beginPath();c.arc(0,0,z,0,TAU);c.stroke();for(let i=0;i<7;i++){const a=i*2.4+S.t*(hypot(p.vx,p.vy)>25?7:0);el(c,cos(a)*z*.68,sin(a)*z*.68,5,4,'#fff')}c.globalAlpha=1}if(p.inv>0){c.globalAlpha=.35+.25*sin(S.t*14);el(c,0,0,R+13,R+13,'#bfeeff');c.globalAlpha=1}c.restore();
  if(p.roll>.3){const q=inPool(p.x,p.y);if(q){c.globalAlpha=p.roll;c.strokeStyle='#8a5932';c.lineWidth=5;c.lineCap='round';c.beginPath();oval(c,p.x,p.y+1,R*.95,R*.42,0,.15,PI-.15);c.stroke();c.globalAlpha=1}}
 }]];list.sort((a,b)=>a[0]-b[0]).forEach(o=>o[1]());
 for(const h of S.hay)if(h.k==='tree')drawTree(c,h);
 if(S.L.night&&S.phase!=='win'){dark(c);for(const f of S.fs)napRing(c,f);for(const f of S.fs)warnings(c,f)}
 for(const q of S.spr)if(q.l)for(const o of[0,PI])drawJet(c,{x:q.x,y:q.y-16,a:q.a+o,l:reach(q.x,q.y-16,q.a+o,q.l)},.6);
 for(const f of S.fs)if(f.jet)drawJet(c,f.jet);
 for(const o of S.lobs)if(!o.done){const t=o.t/o.d,x=lerp(o.sx,o.x,t),y=lerp(o.sy,o.y,t)-sin(t*PI)*130;el(c,x,y+2,13,14,S.L.ice?'#8fb3cc':'#1b86c9');el(c,x,y,13,13,S.L.ice?'#fff':'#4db8f0');el(c,x-4,y-5,4,3,'#fff')}
 for(const o of S.fx)el(c,o.x,o.y,o.r,o.r,o.c);
 weather(c);drawWind(c);
 if(mad()&&S.phase==='play'){const q=c.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,H*.62);q.addColorStop(0,'rgba(216,54,42,0)');q.addColorStop(1,'rgba(216,54,42,.667)');c.fillStyle=q;c.fillRect(-20,-20,W+40,H+40)}
 if(S.part&&S.phase==='play'&&mode!=='menu'){if(S.hold>0)holdMarks(c);buttGuide(c)}
 for(const o of S.txt){c.globalAlpha=min(1,(1.15-o.t)*3);const z=o.z*(o.t<.12?.5+o.t/.24:1);label(c,o.s,o.x,o.y-o.t*26,z,o.c)}c.globalAlpha=1;
 if(mode==='menu')return;
 hud(c);if(mode==='play'){dragPad(c);counters(c);fingerView(c)}
 if(S.phase==='intro'){const z=min(1,S.pt*6);c.save();c.translate(W/2,H*.4);c.fillStyle=S.L.c;c.fillRect(-W,-58*z,W*2,116*z);if(z===1){label(c,lvName(S.i),0,-16,S.i>=MAIN?34:40,'#fff');label(c,tired(S.i)?'农夫今天有点累，动作变慢了':S.L.tip,0,30,18,'#ffd94a')}c.restore()}
 if(S.L.tut&&S.phase==='play'){const y=B-58,st=S.part?4:S.ts||0;rr(c,18,y-38,W-36,80,20,'#3b2114');rr(c,22,y-34,W-44,72,17,'#fff');c.font=`20px ${F}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#3b2114';{const s=tutText(),q=min(1,(W-60)/c.measureText(s).width);c.font=`${20*q}px ${F}`;c.fillText(s,W/2,y-8)};for(let i=0;i<5;i++)el(c,W/2-44+i*22,y+20,i===st?6.5:5,i===st?6.5:5,i<=st?'#e8708a':'#e6d8cc');
  if(st===0||(st===4&&!inPool(S.pig.x,S.pig.y))){const q=S.pools[0],b=abs(sin(S.t*4))*10;poly(c,'#3b2114',q.x-24,q.y-68-b,q.x+24,q.y-68-b,q.x,q.y-34-b);poly(c,'#ffd94a',q.x-16,q.y-63-b,q.x+16,q.y-63-b,q.x,q.y-41-b)}}
 const teach=!S.L.hard&&(S.L.kinds||[]).find(k=>!save.know[k]);
 if(S.tip&&S.phase==='play')label(c,S.tip[0],W/2,T+34,20,'#fff','#a51b12');
 else if(teach&&!S.part&&S.phase==='play')TEACH[teach].forEach((s,i)=>label(c,s,W/2,T+26+i*25,18,'#ffd94a')); // 没用过的玩法一直提示，用过一次就不再出现
}

// ---------- 菜单和结算（都画在画布上） ----------
const INK='#3b2114';
let btns=[],press=null,end=null; // btns 是当前画面上能点的按钮，每帧重建
function hot(id,x,y,w,h,fn){btns.push({id,x,y,w,h,fn});return press===id}
const setFont=(c,z)=>c.font=`${z}px ${F}`;
function text(c,s,x,y,z,col){c.font=`${z}px ${F}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y)}
function bigBtn(c,id,y,h,o,fn,x=40,w=320){ // 大按钮：按下去会陷一点
 const m=x+w/2,d=hot(id,x,y,w,h+6,fn)?4:0;
 rr(c,x,y+6,w,h,20,o.edge);rr(c,x,y+d,w,h,20,o.bg);
 if(o.icon)o.icon(c,m,y+d+h/2-11);
 if(o.sub){text(c,o.s,m,y+d+h/2-10,21,o.c);text(c,o.sub,m,y+d+h/2+15,14,o.c)}else if(o.icon)text(c,o.s,m,y+d+h-14,14,o.c);else text(c,o.s,m,y+d+h/2,21,o.c);
}
const SUN={bg:'#ffd94a',edge:'#c98f12',c:INK},HELL={bg:'#d8362a',edge:'#8a1b14',c:'#fff'},PLAIN={bg:'#fff',edge:'#cbb9a8',c:INK};
function wrap(c,s,z,w){ // 按宽度折行，\n 强制换行
 c.font=`${z}px ${F}`;const o=[];for(const l of s.split('\n')){let t='';for(const k of l){if(t&&c.measureText(t+k).width>w){o.push(t);t=''}t+=k}o.push(t)}return o;
}
function iconBtn(c,id,x,fn,draw){
 const d=hot(id,x-24,CY-24,48,48,fn)?2:0;el(c,x,CY+3,20,20,'rgba(0,0,0,.2)');el(c,x,CY+d,20,20,'#fff');
 c.save();c.translate(x-11,CY+d-11);c.scale(22/24,22/24);c.strokeStyle=INK;c.lineWidth=2.4;c.lineCap=c.lineJoin='round';c.beginPath();draw(c);c.stroke();c.restore();
}
function icons(c){
 iconBtn(c,'mute',32,()=>{save.mute=!save.mute;store();snd.audio();snd.setMute(save.mute)},c=>{
  c.moveTo(4,9);c.lineTo(4,15);c.lineTo(8,15);c.lineTo(13,19);c.lineTo(13,5);c.lineTo(8,9);c.closePath();
  if(save.mute){c.moveTo(17,9);c.lineTo(22,15);c.moveTo(22,9);c.lineTo(17,15)}
  else{c.moveTo(16,9);c.quadraticCurveTo(18,12,16,15);c.moveTo(19,6);c.quadraticCurveTo(23,12,19,18)}});
 if(mode==='play')iconBtn(c,'home',82,menu,c=>{c.moveTo(4,11);c.lineTo(12,4);c.lineTo(20,11);c.lineTo(20,20);c.lineTo(15,20);c.lineTo(15,14);c.lineTo(9,14);c.lineTo(9,20);c.lineTo(4,20);c.closePath()});
}
let page=0;
const open=i=>testing||i===0||i>=MAIN||!!save.done[i-1]||!!save.done[i]; // 开发版和体验版不锁关，方便试玩
function arrow(c,id,x,y,s,fn){const d=hot(id,x-24,y-24,48,48,fn)?2:0;el(c,x,y+d,17,17,'#f3e6d8');poly(c,INK,x-s*4,y+d-8,x+s*7,y+d,x-s*4,y+d+8)}
const cup=(c,x,y)=>{c.strokeStyle='#c98f12';c.lineWidth=3;for(const s of[-1,1]){c.beginPath();oval(c,x+s*10,y-4,5,6);c.stroke()}poly(c,'#ffc72e',x-11,y-13,x+11,y-13,x+7,y+3,x-7,y+3);rr(c,x-2,y+2,4,6,1,'#c98f12');rr(c,x-8,y+7,16,5,2,'#c98f12')};
const plane=(c,x,y)=>{poly(c,'#2f9e5b',x-15,y-1,x+15,y-13,x+6,y+12,x-2,y+4);poly(c,'#1f7a44',x-2,y+4,x+15,y-13,x-5,y+11)};
// ---------- 分享 ----------
function shareCard(){ // 500×400 的分享图：把这一局滚成什么样画上去
 const v=newCanvas();v.width=500;v.height=400;const c=v.getContext('2d'),e=end;
 c.fillStyle='#8fdcff';c.fillRect(0,0,500,400);el(c,250,430,420,230,'#7cc458');el(c,250,345,215,48,'#8a5932');el(c,250,345,190,38,'#5a3419');
 c.save();c.translate(250,250);c.scale(3,3);drawPig(c,{m:e.m,d:S.pig.d},{happy:e.ok,sad:!e.ok,ring:e.ok?null:S.tv});c.restore();
 label(c,e.ok?'全身滚满泥！':`就差${S.part?S.part[0]:'一点'}！`,250,48,58,'#fff');label(c,e.ok?`${lvName(S.i)}，只用 ${S.t.toFixed(1)} 秒`:`${lvName(S.i)}，滚到 ${e.pc}%`,250,104,30,'#ffd94a');
 return snapshot(v);
}
const TITLES=['我家小猪不肯洗澡，农夫追了一路','躲开农夫，滚满一身泥，你敢来吗','别让农夫把你冲干净！'];
function shareEnd(){
 share(end.ok?`${lvName(S.i)}我用 ${S.t.toFixed(1)} 秒滚满全身泥，你要几秒？`:`就差${S.part?S.part[0]:'一点'}没滚到，农夫太坏了！你来试试`,shareCard());
}
let sheet=false; // 首页上盖着的排行榜
const board=require('./board')({INK,SUN,PLAIN,W,save,store,hot,text,rr,el,poly,arrow,bigBtn,drawApple,setFont,width:(c,s,z)=>{setFont(c,z);return c.measureText(s).width},share:t=>share(t),close(){sheet=false}});
function drawMenu(c){
 const ty=HY+44;c.lineJoin='round';c.font=`80px ${F}`;c.textAlign='center';c.textBaseline='middle';c.strokeStyle='#6b4023';c.lineWidth=12;c.strokeText('小泥猪',W/2,ty);c.fillStyle='#fff';c.fillText('小泥猪',W/2,ty);
 rr(c,W/2-108,ty+52,216,37,18,'#fff');text(c,'躲开农夫，滚满一身泥',W/2,ty+71,19,INK);
 const i=nextLv(),fresh=!save.tries.some(Boolean),gap=8,x0=24,w=W-48,ph=248,y0=H-BOT-ph,tw=(w-20-gap*4)/5,th=70,ch=CH[page],from=page*10,big=page*10>=MAIN;
 bigBtn(c,'go',y0-14-72,66,{...SUN,s:fresh?'开始捣蛋':'继续捣蛋',sub:fresh?'先花半分钟学打滚':save.done[MAIN-1]?'全部通关！再玩一次最后一关':lvName(i)},()=>play(i),rank.enabled?98:24,rank.enabled?204:278);
 if(rank.enabled)bigBtn(c,'rank',y0-86,66,{...PLAIN,s:'排行榜',icon:cup},()=>{sheet=true;board.open()},24,66);
 bigBtn(c,'share',y0-86,66,{...PLAIN,s:'分享',icon:plane},()=>share(pick(TITLES)),310,66);
 rr(c,x0,y0,w,ph,22,'#fff');text(c,big?ch.name:`第 ${page+1} 章 ${ch.name}`,W/2,y0+29,22,ch.c);
 if(page>0)arrow(c,'prev',x0+30,y0+29,-1,()=>page--);if(page<CH.length-1)arrow(c,'next',x0+w-30,y0+29,1,()=>page++);
 for(let n=0;n<10;n++){
  const k=from+n,L=LV[k],ok=open(k),lit=ok&&(k===0||k>=MAIN||save.done[k-1]||save.done[k]),x=x0+10+(n%5)*(tw+gap),y=y0+56+(n/5|0)*(th+gap),q=ok&&hot('t'+k,x,y,tw,th,()=>play(k))?2:0;
  rr(c,x,y+q,tw,th,14,lit?ch.c:'#c9bdb2');
  if(big){tileText(c,'★',x+tw/2,y+q+24,24);tileText(c,L.s,x+tw/2,y+q+50,15);if(save.done[k]===1)check(c,x+tw-5,y+4);continue}
  tileText(c,k+1,x+tw/2,y+q+26,L.boss?30:26);
  if(!L.apples.length){if(save.done[k])check(c,x+tw/2,y+q+53)}else for(let a=0;a<3;a++)drawApple(c,x+tw/2-17+a*17,y+q+54,7,a<save.star[k]);
  if(L.boss)label(c,'！',x+tw-7,y+q+8,22,'#ffd94a');
 }
 const all=save.star.reduce((a,b)=>a+b,0),yy=y0+ph-18;
 if(big)text(c,'最后一步一次都不能被冲到，敢来吗',W/2,yy,15,'#8c1712');else{drawApple(c,W/2-46,yy,9);text(c,`${all} / ${(MAIN-1)*3}`,W/2+12,yy,17,INK)}
}
function tileText(c,s,x,y,z){text(c,s,x,y+2,z,'rgba(0,0,0,.4)');text(c,s,x,y,z,'#fff')}
function check(c,x,y){el(c,x,y,10,10,'#ffd94a');c.strokeStyle=INK;c.lineWidth=3;c.lineCap='butt';c.lineJoin='miter';c.beginPath();c.moveTo(x-5,y);c.lineTo(x-1,y+4);c.lineTo(x+5,y-3);c.stroke()}

function facing(part){let b=-9,m;for(let y=0;y<TAU;y+=.2)for(let t=-1.5;t<=1.5;t+=.25){const q=mul(rot(1,0,0,t),upright(y)),v=ap(q,part),k=(v[1]+v[2])*.7071-abs(t)*.12;if(k>b)b=k,m=q}return m}
function finish(ok){
 setMode('end',hush);const i=S.i,L=S.L,v=prog(),pc=ok?100:min(99,v*100|0),nx=ok&&i!==MAIN-1&&i<LV.length-1,skip=!ok&&i<MAIN-1&&save.lost[i]>=2&&!save.done[i];
 if(ok){save.time[i]=save.time[i]?min(save.time[i],S.t):S.t;save.done[i]=1;save.lost[i]=0;save.star[i]=max(save.star[i],S.got)}else save.lost[i]++;
 save.best[i]=max(save.best[i],pc);store();if(ok)rank.push(save);
 end={ok,pc,m:ok?upright(1.2):facing(S.tv),apples:ok&&L.apples.length?S.got:-1,
  title:ok?(L.hard?`高手！\n${L.name}被你拿下`:L.tut?'出师了！\n一点粉色都没剩':i===MAIN-1?'全部通关！\n农场归你了':L.boss?`第 ${i/10+1|0} 章通关！\n农夫气哭了`:pick(['捣蛋得逞！','农夫气炸了！','全身都是泥！'])):`就差一点点！\n${S.part[0]}没滚到`,
  line:ok?`用时 ${S.t.toFixed(1)} 秒，捣蛋 ${S.mis} 次`+(L.apples.length&&S.got<3?'\n还有苹果没吃到，可以再来找找':''):L.hard?`第 ${save.tries[i]} 次挑战，最高 ${save.best[i]}%\n技巧：往箭头那边滚，压住后来回蹭`:save.lost[i]>=2?'下一局农夫会慢一点，还多一颗心':'往箭头那边滚，压住后来回蹭',
  go:nx?(i<MAIN?'下一关':`下一关：${LV[i+1].name}`):'再来一局',hell:L.hard&&nx,next:nx?i+1:i,
  alt:skip?['跳过这一关',()=>{save.done[i]=2;save.lost[i]=0;store();play(i+1)}]:nx&&S.got<L.apples.length?['再玩一次这一关',()=>play(i)]:null};
}
function drawEnd(c){
 const e=end;c.fillStyle=e.ok?'rgba(107,64,35,.85)':'rgba(59,33,20,.8)';c.fillRect(0,0,W,H);
 const hs=e.title.split('\n'),ls=wrap(c,e.line,17,W-48),z=H<760?.82:1,h=hs.length*45+12+210*z+12+58+10+ls.length*26+12+64+12+64+(e.alt?76:0);
 let y=max(HY-10,(H-h)/2);
 for(const s of hs){text(c,s,W/2,y+22,min(40,(W-40)/s.length),'#fff');y+=45}
 y+=12;el(c,W/2,y+105*z,105*z,105*z,'#ffd94a');
 c.save();c.translate(W/2,y+111*z);c.scale(2.2*z,2.2*z);el(c,0,R+3,R*.9,6,'#c98f12');drawPig(c,{m:e.m,d:S.pig.d},{happy:e.ok,sad:!e.ok,ring:e.ok?null:S.tv});c.restore();
 y+=210*z+12;if(e.apples>=0)for(let i=0;i<3;i++)drawApple(c,W/2-66+i*66,y+32,24,i<e.apples);else text(c,e.pc+'%',W/2,y+29,58,'#ffd94a');y+=68;
 for(const s of ls){text(c,s,W/2,y+13,17,'#fff');y+=26}
 y+=12;bigBtn(c,'e1',y,58,{...(e.hell?HELL:SUN),s:e.go},()=>play(e.next));y+=76;
 if(e.alt){bigBtn(c,'e3',y,58,{...PLAIN,s:e.alt[0]},e.alt[1]);y+=76}
 bigBtn(c,'e2',y,58,{...PLAIN,s:'回首页选关'},menu,40,155);bigBtn(c,'share',y,58,{...PLAIN,s:e.ok?'分享给好友':'喊好友来试试'},shareEnd,205,155);
}
let lastI=-1;
const nextLv=()=>{const n=save.done.findIndex((v,i)=>!v&&i<MAIN);return n<0?MAIN-1:n};
function play(i){snd.audio();sheet=false;setMode('play',false);reset(i);if(lastI!==i&&!S.L.tut)S.phase='intro';lastI=i;shown=0;save.tries[i]++;store();pig.happy()}
function menu(){const i=lastI>=0?lastI:nextLv();page=i/10|0;setMode('menu',true);lastI=-1;reset(max(1,min(i,MAIN-1)))}

// ---------- 输入：手指放哪都行，小猪跟着手指的位移走 ----------
// 每个触点是 {id,x,y}，坐标是屏幕像素
const at=(b,t)=>{const x=t.x/K-OX,y=t.y/K-OY;return x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h};
let tap=null; // 正按着的按钮和手指
const input={
 down(t){
  snd.audio();const b=btns.find(b=>at(b,t));
  if(b){if(!tap){tap={id:t.id,b};press=b.id}return}
  if(mode!=='play'||drag)return;drag={id:t.id,x:t.x,y:t.y};S.pig.tx=S.pig.x;S.pig.ty=S.pig.y;
 },
 move(t){
  if(tap&&t.id===tap.id){press=at(tap.b,t)?tap.b.id:null;return}
  if(!drag||t.id!==drag.id||mode!=='play')return;const p=S.pig,s=1.7/K;let x=p.tx+(t.x-drag.x)*s,y=p.ty+(t.y-drag.y)*s;drag.x=t.x;drag.y=t.y;
  const d=hypot(x-p.x,y-p.y);if(d>80){x=p.x+(x-p.x)/d*80;y=p.y+(y-p.y)/d*80}[p.tx,p.ty]=area(x,y);
 },
 up(t,cancel){
  if(tap&&t.id===tap.id){const b=tap.b;tap=null;press=null;if(!cancel&&at(b,t))b.fn();return}
  if(drag&&t.id===drag.id)drag=null;
 },
 key(k,on){keys[k.length===1?k.toLowerCase():k]=on}, // 电脑版微信可以用方向键
 hide(){drag=tap=press=null;keys={};snd.suspend()},
 show(){snd.resume()},
 resize(){fit()}
};

// ---------- 尺寸和主循环 ----------
let BOT=28; // 底部留白，避开全面屏的横条
function fit(){
 const v=screen(),w=min(v.w,v.h*.62),h=v.h,oldB=B,oldT=T,r=min(v.dpr,2);
 if(S)S.fs.forEach(f=>f.wp=null);
 cv.width=v.w*r|0;cv.height=v.h*r|0;K=w/W;SC=K*r;H=h/K;OX=(v.w-w)/2/K;OY=0;
 const cap=v.capsule;CY=max(26,(cap.top+cap.bottom)/2/K-OY);HY=max(CY+28,cap.bottom/K-OY+10);
 T=HY+(H>800?88:76);BOT=max(28,v.bottom/K-OY+12);
 const pad=clamp(H*.13,86,124);B=H-BOT-pad-4; // 场地下面留出拖动区
 const far=max(0,B-T-560);T+=far*.4;B-=far*.6; // 特别长的屏幕：场地不再变大，难度才一致
 paintBg();
 if(S){const m=y=>T+(y-oldT)*(B-T)/(oldB-oldT);for(const o of[S.pig,...S.fs,...S.pools,...S.hay,...S.lobs,...S.spr,...(S.dog?[S.dog]:[])])o.y=m(o.y);S.pig.ty=m(S.pig.ty)}
}
function tick(dt){
 if(mode==='menu'){[S.pig.tx,S.pig.ty]=bot()}
 if(mode!=='end'||S.phase==='win')step(dt);
 if(mode==='play'&&S.phase==='win'&&S.pt>2.2)finish(true);if(mode==='play'&&S.phase==='lose'&&S.pt>.95)finish(false);
}
function sound(){
 if(!snd.ready())return;const on=mode==='play'&&S.phase==='play',p=S.pig,over=S.phase==='win'||S.phase==='lose';
 const fast=on&&(mad()||S.L.night&&S.fs.some(f=>!f.nap&&f.mem>0));
 snd.levels(on&&p.roll>.3?min(.6,hypot(p.vx,p.vy)/320):0,on?S.fs.some(f=>f.jet)?.28:S.spr.some(q=>q.l)||rainAt()===2||S.gust?.09:0:0,mode==='play'&&over||mode==='end'?0:mode==='menu'?.45:.68);
 snd.music(mode==='end'||over?null:mode==='menu'?0:S.L.song,fast,fast&&S.hold>0);
}
function paint(){
 const c=g,edge=OX>0||OY>0;
 if(edge){c.setTransform(1,0,0,1,0,0);c.fillStyle='#4d9440';c.fillRect(0,0,cv.width,cv.height);c.save();c.beginPath();c.rect(OX*SC,OY*SC,W*SC,H*SC);c.clip()}
 draw();c.setTransform(SC,0,0,SC,OX*SC,OY*SC);c.globalAlpha=1;btns=[];
 if(mode==='menu'){if(sheet)board.draw(c,H,HY,H-BOT);else drawMenu(c)}else if(mode==='end')drawEnd(c);
 icons(c);if(edge)c.restore();
}
let last=0,acc=0,sick=0;
function frame(){
 const t=Date.now(),dt=clamp((t-last)/1000,0,.05);last=t;acc+=dt;while(acc>=1/60){tick(1/60);acc-=1/60}
 if(sick<3)try{sound()}catch(e){sick++;console.warn('声音出错',e)} // 连续出错就只关掉声音，游戏照常
 paint();requestAnimationFrame(frame);
}
function start(){snd.setMute(save.mute);fit();menu();bind(input);shareMenu(()=>pick(TITLES));snd.audio();last=Date.now();requestAnimationFrame(frame)}

module.exports={start,play,menu,tick,paint,bot,prog,LV,save,get S(){return S},get mode(){return mode},set page(v){page=v},get buttons(){return btns},get field(){return[T,B,H]},set field(v){[T,B,H]=v}};
