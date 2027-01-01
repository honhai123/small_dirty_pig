// 排行榜画面：省份榜、本省榜、选省份。数据在 rank.js
const {PROV,NAMES,nick,demo,develop,score,st,refresh,leave}=require('./rank'),{min,max,rnd}=require('./util');
module.exports=ui=>{ // ui 是 main.js 里画按钮、文字的工具
 const {INK,SUN,PLAIN,W,save,store,hot,text,rr,el,poly,arrow,bigBtn,drawApple,share}=ui;
 let tab=0,page=0,picking=false,busy='';
 const X=20,w=W-40;
 const show=(t,q)=>{tab=t;page=0;picking=q};
 const left=(c,s,x,y,z,col)=>{ui.setFont(c,z);c.textAlign='left';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y)};
 const small=(c,id,x,y,bw,s,fn,o=PLAIN)=>{const d=hot(id,x,y,bw,48,fn)?3:0;rr(c,x,y+4,bw,42,15,o.edge);rr(c,x,y+d,bw,42,15,o.bg);text(c,s,x+bw/2,y+d+21,18,o.c)};
 function join(p){
  if(!save.rank.p)save.rank.n=rnd()*NAMES|0;save.rank.p=p;store();show(1,false);refresh(save);
 }
 function quit(){
  if(busy)return;busy='正在退出…';
  leave(save).then(()=>{busy='';save.rank={p:'',n:0};store();show(0,false);refresh(save)}).catch(()=>{busy='没退成功，等会儿再试'; setTimeout(()=>busy='',2000)});
 }
 function invite(){
  const {p}=save.rank,k=!demo&&p&&st.state==='ok'?st.data.regions.findIndex(q=>q[0]===p)+1:0;
  share(k?`${p}小泥猪现在排第 ${k}，老乡快来一起攒苹果！`:p?`${p}的老乡，来农场一起滚泥攒苹果！`:'你家那边的小泥猪排第几？',true);
 }
 function drawPick(c,y0,y1){
  text(c,'你是哪里的小泥猪？',W/2,y0+30,25,INK);text(c,'只用来排名，不会定位；不选也能照常玩',W/2,y0+58,14,'#8a6a55');
  const gx=6,gw=(w-24-gx*4)/5,top=y0+80,gh=min(48,(y1-68-top)/7);
  PROV.forEach((p,i)=>{const x=X+12+(i%5)*(gw+gx),y=top+(i/5|0)*gh,on=p===save.rank.p,d=hot('p'+i,x,y,gw,gh,()=>join(p))?2:0;rr(c,x,y+d,gw,gh-7,11,on?'#ffd94a':'#f3e6d8');text(c,p,x+gw/2,y+d+(gh-7)/2,p.length>2?16:18,INK)});
  const y=y1-60;
  if(save.rank.p){small(c,'quit',X+12,y,(w-34)/2,busy||'退出排行榜',quit);small(c,'back',X+22+(w-34)/2,y,(w-34)/2,'返回',()=>show(1,false),SUN)}
  else small(c,'back',W/2-90,y,180,'先看看省份榜',()=>show(0,false),SUN);
 }
 function row(c,y,h,k,name,n,sub,me){
  rr(c,X+12,y,w-24,h-5,12,me?'#ffe98f':k%2?'#fbf4ec':'#f3e6d8');const m=y+(h-5)/2;
  if(k<=3)el(c,X+36,m,15,15,['#ffc72e','#c3cbd4','#dd9a5e'][k-1]);text(c,k||'-',X+36,m,k>99?13:18,INK);
  left(c,name,X+62,m,18,INK);if(sub){const z=ui.width(c,name,18);left(c,sub,X+70+z,m+1,13,'#8a6a55')}
  drawApple(c,X+w-82,m,9);left(c,String(n),X+w-66,m,18,INK);
 }
 function draw(c,H,y0,y1){
  c.fillStyle='rgba(59,33,20,.55)';c.fillRect(0,0,W,H);rr(c,X,y0,w,y1-y0,24,'#fff');
  if(picking){drawPick(c,y0,y1);return}
  const p=save.rank.p,tw=(w-34)/2;
  [['省份榜',()=>show(0,false)],[p?p+'榜':'我的省',()=>p?show(1,false):show(1,true)]].forEach(([s,fn],i)=>{const x=X+12+i*(tw+10),d=hot('tab'+i,x,y0+12,tw,44,fn)?2:0;rr(c,x,y0+12+d,tw,40,14,tab===i?'#6b4023':'#f3e6d8');text(c,s,x+tw/2,y0+32+d,20,tab===i?'#fff':INK)});
  text(c,demo?'示例数据，开通云开发后换成真实排名':tab?'在闯关里吃到的苹果越多，排名越高':'同省小泥猪吃到的苹果加在一起',W/2,y0+70,14,demo?'#d8362a':'#8a6a55');
  const a=y0+86,b=y1-(p?186:132),h=44;
  if(st.state==='loading'||st.state==='idle')text(c,'正在数苹果…',W/2,(a+b)/2,20,'#8a6a55');
  else if(st.state==='err'){text(c,'网络开小差了',W/2,(a+b)/2-34,20,'#8a6a55');if(develop)text(c,'如果还没上传云函数，请先按说明部署',W/2,(a+b)/2-60,14,'#d8362a');small(c,'retry',W/2-70,(a+b)/2-8,140,'再试一次',()=>refresh(save),SUN)}
  else{
   const list=tab?st.data.top:st.data.regions,per=max(1,(b-a)/h|0),pages=max(1,Math.ceil(list.length/per));page=min(page,pages-1);
   if(!list.length)text(c,'还没有人上榜，你来当第一',W/2,(a+b)/2,19,'#8a6a55');
   list.slice(page*per,page*per+per).forEach((q,i)=>{const k=page*per+i+1;tab?row(c,a+i*h,h,k,nick(q[0]),q[1],q[2]?'我':'',q[2]):row(c,a+i*h,h,k,q[0],q[1],q[2]+' 只猪',q[0]===p)});
   if(pages>1){if(page>0)arrow(c,'bp',W/2-60,b+20,-1,()=>page--);if(page<pages-1)arrow(c,'bn',W/2+60,b+20,1,()=>page++);text(c,`${page+1} / ${pages}`,W/2,b+20,16,INK)}
   const me=st.data.me;if(p&&me)row(c,y1-146,48,me.rank,nick(save.rank.n),me.score,'我在'+p,true);
  }
  if(p&&st.state!=='ok')row(c,y1-146,48,0,nick(save.rank.n),score(save),'我在'+p,true);
  const y=y1-92,bw=(w-34)/2;
  if(p){small(c,'inv',X+12,y,bw,'喊老乡来',invite,SUN);small(c,'chg',X+22+bw,y,bw,'换省份',()=>show(1,true))}
  else small(c,'chg',X+12,y,w-24,'选我的省份，一起上榜',()=>show(1,true),SUN);
  left(c,'',0,0,1,INK);const d=hot('close',W/2-60,y1-44,120,40,ui.close)?2:0;text(c,'关闭',W/2,y1-24+d,17,'#8a6a55');
 }
 return{draw,open(){show(save.rank.p?1:0,false);refresh(save)}};
};
