const {min,max,abs,rnd}=require('./util'),{PIGI,PIGB}=require('./pig-voice'),{createAudio}=require('./platform');

// ---------- 声音（全部现场合成） ----------
let ac=null,master,noise,rollG,sprayG,mus,pigBus,quiet=true,muted=false;
const link=(...q)=>{for(let i=1;i<q.length;i++)q[i-1].connect(q[i])}; // 依次相连，不依赖 connect 的返回值
function setup(ctx){ // 总线：音乐、猪叫、音效都进压限器，叠在一起也不会爆音
 ac=ctx;const lim=ac.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;lim.connect(ac.destination);
 master=ac.createGain();master.gain.value=muted?0:.6;master.connect(lim);
 mus=ac.createGain();mus.gain.value=.5;mus.connect(master);pigBus=ac.createGain();pigBus.gain.value=1.1;pigBus.connect(master);
 noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1;
 const loop=(type,f)=>{const s=ac.createBufferSource(),q=ac.createBiquadFilter(),v=ac.createGain();s.buffer=noise;s.loop=true;q.type=type;q.frequency.value=f;v.gain.value=0;link(s,q,v,master);s.start();return v};
 rollG=loop('lowpass',330);sprayG=loop('bandpass',2600);
}
function audio(){ // 第一次调用时创建，之后只负责从暂停中恢复；声音出问题不能影响游戏
 try{if(ac){if(ac.state==='suspended')resume();return}const x=createAudio();if(x)setup(x)}catch(e){console.warn('声音不可用',e);ac=null}
}
const quietly=p=>{if(p&&p.catch)p.catch(()=>{})};
function resume(){if(ac)try{quietly(ac.resume())}catch(e){}}
function suspend(){if(ac)try{quietly(ac.suspend())}catch(e){}}
function setMute(v){muted=v;if(master)master.gain.value=v?0:.6}
function setQuiet(v){quiet=v}
function levels(roll,spray,musicVol){const n=ac.currentTime;rollG.gain.setTargetAtTime(roll,n,.04);sprayG.gain.setTargetAtTime(spray,n,.03);mus.gain.setTargetAtTime(musicVol,n,.08)}

// ---------- 小猪的叫声：真实录音（数据在 pig-voice.js） ----------
let pigBuf=null;
function bytes(s){ // 小游戏里没有 atob，自己解 base64
 const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',T={};for(let i=0;i<64;i++)T[A[i]]=i;
 const n=s.replace(/=+$/,'').length,o=new Uint8Array(n*3>>2);let p=0,b=0,k=0;
 for(let i=0;i<n;i++){b=(b<<6|T[s[i]])&0xffffff;k+=6;if(k>=8){k-=8;o[p++]=b>>k&255}}
 return o;
}
function oink(kind,o={}){
 if(!ac||quiet)return;
 if(!pigBuf||pigBuf.ctx!==ac){const b=bytes(PIGB),v=new Float32Array(b.length);for(let i=0;i<b.length;i++){const m=b[i]/127.5-1;v[i]=Math.sign(m)*(256**abs(m)-1)/255}
  pigBuf={ctx:ac,list:PIGI.map(([k,p,n])=>{const q=ac.createBuffer(1,n,22050);q.getChannelData(0).set(v.subarray(p,p+n));return[k,q]})}}
 const all=pigBuf.list.filter(q=>q[0]===kind),q=all[o.i===undefined?rnd()*all.length|0:o.i%all.length][1],z=ac.createBufferSource(),v=ac.createGain();
 z.buffer=q;z.playbackRate.value=(o.k||1.22)*(.95+rnd()*.1);v.gain.value=o.v||.7;link(z,v,pigBus);z.start(ac.currentTime+(o.at||0)); // 稍微加快，听起来像小猪而不是大猪
}
const pig={
 grunt(){oink('g',{v:.5})},
 happy(){oink('o',{v:.75});oink('h',{at:.2,v:.8,k:1.28})},
 giggle(){const n=rnd()*5|0;[0,1,2].forEach(i=>oink('g',{i:n+i,at:i*.17,k:1.42+i*.06,v:.7}))},
 squeal(){oink('s',{v:.6,k:1.25})},
 cheer(){oink('o',{v:.8});oink('h',{i:0,at:.22,v:.85,k:1.3});oink('h',{i:1,at:.65,v:.85,k:1.4});[0,1,2].forEach(i=>oink('g',{i,at:1.1+i*.16,k:1.45,v:.75}));oink('h',{i:2,at:1.62,v:.9,k:1.36})},
 sad(){oink('w',{at:.35,v:.5,k:1.1})}};

// ---------- 背景音乐：每关一段原创旋律，现场演奏 ----------
// mel 每格是半拍，数字是音阶里的第几个音，. 是休止，- 是延长；ch 是每小节的和弦根音；k/s/h 是鼓点
const MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10],HAR=[0,2,3,5,7,8,11],PEN=[0,2,4,7,9],DOR=[0,2,3,5,7,9,10];
const SONG=[
 {bpm:112,key:60,sc:MAJ,in:'pluck',ch:[0,3,4,0,5,3,4,0],mel:'4 . 2 . 4 5 4 . 3 . 5 . 7 . 5 . 4 . 6 . 8 6 4 . 2 4 2 1 0 . . . 5 . 4 . 2 . 0 . 3 5 7 5 3 . . . 4 4 6 8 6 . 4 . 7 . 4 2 0 . . .',k:'x...x...',s:'..x...x.',h:'.x.x.x.x'},
 {bpm:126,key:55,sc:MAJ,in:'banjo',ch:[0,0,4,4,3,0,4,0],mel:'0 2 4 2 7 4 2 4 0 2 4 7 9 7 4 . 1 4 6 4 8 6 4 6 4 6 8 6 4 . 1 . 3 5 7 5 10 7 5 7 2 4 7 4 9 7 4 2 4 6 8 6 4 3 1 . 0 . 4 . 7 . . .',k:'x.x.x.x.',s:'.x.x.x.x',h:'........'},
 {bpm:120,key:65,sc:MAJ,in:'marimba',ch:[0,5,1,4,0,5,3,4],mel:'0 . 4 . 2 . 4 . 5 . 2 . 0 . 2 . 1 . 3 . 5 . 3 1 4 . . 3 1 . . . 7 . 4 . 2 . 4 . 5 . 7 . 9 . 7 . 5 3 5 7 5 . 3 . 4 . 6 . 4 . . .',k:'x..x..x.',s:'....x...',h:'x.xxx.xx'},
 {bpm:138,key:62,sc:MAJ,in:'reed',ch:[0,3,0,4,0,3,4,0],mel:'0 0 . 2 . 4 . . 5 5 . 3 . 0 . . 4 4 . 2 . 0 . 2 1 . 4 . 1 . . . 0 0 . 2 . 4 . 7 8 . 7 . 5 . 3 . 4 6 . 4 . 3 . 1 0 . 0 . 0 . . .',k:'x...x...',s:'..x...x.',h:'x.x.x.xx'},
 {bpm:96,key:57,sc:PEN,in:'steel',ch:[0,0,2,3,0,0,3,0],mel:'5 . . 4 3 . 2 . 3 . . . . . 2 3 4 . . 3 2 . 0 . 1 . . . . . . . 5 . . 6 7 . 5 . 6 . . 5 4 . 3 . 4 . 3 . 1 . 2 . 0 . . . . . . .',k:'x..x....',s:'....x...',h:'x.xxx.xx'},
 {bpm:100,key:57,sc:MIN,in:'flute',ch:[0,5,3,4,0,5,6,0],mel:'0 - 2 - 4 - - . 5 - 4 - 2 - - . 3 - 5 - 7 - 5 . 4 - - - . . 4 . 7 - 6 - 4 - - . 5 - 7 - 9 - 7 . 6 - 4 - 1 - 3 . 2 - 1 - 0 - - .',k:'x.....x.',s:'....x...',h:'xxxxxxxx'},
 {bpm:118,key:67,sc:MAJ,in:'bell',ch:[0,4,5,3,0,4,3,0],mel:'7 . 4 . 2 . 4 7 8 . 6 . 4 . . . 9 . 7 5 . 5 7 . 5 . 3 . 0 . . . 7 9 7 4 2 . 4 . 6 . 8 . 11 . 8 . 10 9 7 5 3 . 5 . 7 . . . 7 . . .',k:'x...x...',s:'........',h:'x.xxx.xx'},
 {bpm:92,key:52,sc:DOR,in:'pizz',ch:[0,0,3,3,0,0,4,0],mel:'0 . . 2 . . 4 . . . 6 . 4 . . . 3 . . 5 . . 7 . . . 5 . 3 . . . 0 . . 2 . . 4 . 7 . . . . 6 . 4 . 3 . 1 . . . 2 0 . . . . . . .',k:'x.......',s:'......x.',h:'..x...x.'},
 {bpm:124,key:57,sc:HAR,in:'duo',ch:[0,0,3,3,4,4,0,0],mel:'7 . 4 . 2 . 0 . 4 5 4 2 0 . . . 7 . 5 . 3 . 5 . 7 8 7 5 3 . . . 8 . 6 . 4 . 6 . 8 9 8 6 4 . . . 7 6 7 4 2 . 4 . 0 . 4 . 7 . . .',k:'x..x..x.',s:'...x..x.',h:'........'},
 {bpm:150,key:50,sc:HAR,in:'lead',ch:[0,0,5,4,0,3,4,0],mel:'7 . 7 6 7 . 4 . 7 . 9 8 7 . 4 . 5 7 9 7 12 . 9 . 11 . 8 6 4 . . . 7 7 . 9 . 10 . 9 10 . 7 . 5 . 3 . 6 8 11 8 6 4 3 1 0 . 7 . 0 . . .',k:'x.x.x.x.',s:'..x...x.',h:'xxxxxxxx'},
 {bpm:100,key:60,sc:PEN,in:'pluck',ch:[0,0,3,3,2,2,0,0],mel:'0 . 2 . 3 . 2 . 4 . 3 . 2 . . . 5 . 4 . 3 . 4 . 3 . 2 . 1 . . . 2 . 3 . 4 . 3 . 5 . 4 . 3 . . . 2 . 3 2 1 . 0 . 0 . . . . . . .',k:'x...x...',s:'........',h:'..x...x.'}
].map(q=>({...q,mel:q.mel.split(' ')}));
// 高手关的音乐：把原曲改成小调、加速、换乐器和鼓点
SONG.push({...SONG[2],bpm:146,key:62,sc:HAR,in:'reed',k:'x..xx.x.',s:'..x...x.'},{...SONG[6],bpm:134,key:64,sc:MIN,in:'bell',k:'x.....x.',s:'....x..x',h:'xxxxxxxx'},{...SONG[7],bpm:116,key:50,sc:HAR,in:'duo',k:'x..x..x.',s:'....x...'},{...SONG[4],bpm:148,key:55,sc:PEN,in:'lead',k:'x.x.x.x.',s:'..x...xx',h:'xxxxxxxx'},{...SONG[9],bpm:162,key:52,sc:HAR,in:'duo',k:'x.xxx.x.',s:'..x...x.'});
const IN={pluck:['triangle',.32,.34],banjo:['square',.15,.11],marimba:['sine',.22,.42,4],reed:['sawtooth',.2,.12],steel:['triangle',.7,.3,2],flute:['sine',.55,.24],bell:['sine',.6,.3,3],pizz:['triangle',.16,.42],duo:['square',.2,.11],lead:['sawtooth',.2,.13]};
function note(kind,m,at,len,v=1){
 const[w,d,g,ov]=IN[kind],f=440*2**((m-69)/12),t=max(d,len),a=ac.createGain(),lp=ac.createBiquadFilter(),slow=kind==='flute';lp.type='lowpass';lp.frequency.value=min(9000,f*(w==='sawtooth'?5:7));
 a.gain.setValueAtTime(.0001,at);a.gain.exponentialRampToValueAtTime(g*v,at+(slow?.05:.006));if(slow)a.gain.setValueAtTime(g*v,at+t*.6);a.gain.exponentialRampToValueAtTime(.0006,at+t);
 for(const[k,q]of ov?[[1,1],[ov,.28]]:[[1,1]]){const o=ac.createOscillator(),x=ac.createGain();o.type=w;o.frequency.value=f*k;x.gain.value=q;
  if(slow||kind==='steel'){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=5;lg.gain.value=f*.007;try{link(l,lg,o.frequency);l.start(at);l.stop(at+t)}catch(e){}}
  link(o,x,lp);o.start(at);o.stop(at+t+.02)}
 link(lp,a,mus);
}
function drum(k,at,v){const a=ac.createGain();a.connect(mus);
 if(k==='k'){const o=ac.createOscillator();o.frequency.setValueAtTime(130,at);o.frequency.exponentialRampToValueAtTime(42,at+.12);a.gain.setValueAtTime(.4*v,at);a.gain.exponentialRampToValueAtTime(.001,at+.17);o.connect(a);o.start(at);o.stop(at+.18);return}
 const z=ac.createBufferSource(),b=ac.createBiquadFilter(),t=k==='s'?.11:.035;z.buffer=noise;b.type=k==='s'?'bandpass':'highpass';b.frequency.value=k==='s'?1700:7000;a.gain.setValueAtTime((k==='s'?.3:.12)*v,at);a.gain.exponentialRampToValueAtTime(.001,at+t);link(z,b,a);z.start(at,rnd()*.8);z.stop(at+t+.01)}
let mStep=0,mNext=0,mId=null;
function music(id,hot,hold){ // id 是第几首；hot 是农夫暴怒或发现你时加速；hold 是倒计时
 const n=ac.currentTime;if(id!==mId){mId=id;mStep=0;mNext=n+.08}
 if(id===null)return;if(mNext<n-.3)mNext=n+.03;
 while(mNext<n+.14){
  const q=SONG[id],st=30/(q.bpm*(hot?1.25:1)),i=mStep%64,b=i%8,bar=i>>3,up=hot?2:0,p=(d,o=0)=>q.key+up+o+q.sc[((d%q.sc.length)+q.sc.length)%q.sc.length]+12*Math.floor(d/q.sc.length),root=q.ch[bar],t=mNext;
  const m=q.mel[i];if(m!=='.'&&m!=='-'&&!hold){let L=1;while(q.mel[i+L]==='-')L++;const kind=q.in==='duo'?(bar%2?'reed':'banjo'):q.in;note(kind,p(+m,q.key<56?12:0),t,L*st*.95)}
  const bk=root+(b===4?4:0)*(q.sc.length===5?.5:1);if(hot?b%2===0:b===0||b===4)note('pizz',p(Math.round(bk),q.key>=55?-12:0),t,st*1.5,hot?1.1:.95);
  if((b===2||b===6)&&!hold&&id!==7)for(const c of[0,2,4])note('pluck',p(root+(q.sc.length===5?c/2+(c===4?1:0):c),q.key<56?12:0),t,.12,.17);
  if(q.k[b]==='x'||hot&&b%2===0)drum('k',t,1);if(q.s[b]==='x'&&!hold||hold&&b%2)drum('s',t,hold?.6:1);if(q.h[b]==='x'||hot)drum('h',t,1);
  mStep++;mNext+=st}
}
function tone(f,t,o={}){if(!ac||quiet)return;const n=ac.currentTime+(o.at||0),s=ac.createOscillator(),v=ac.createGain();s.type=o.type||'square';s.frequency.setValueAtTime(f,n);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,n+t);v.gain.setValueAtTime(o.v||.12,n);v.gain.exponentialRampToValueAtTime(.001,n+t);link(s,v,master);s.start(n);s.stop(n+t)}
const sfx={
 warn(){tone(620,.09);tone(820,.12,{at:.1})},lock(){tone(1150,.07,{v:.1})},
 splash(){tone(500,.25,{type:'sine',to:90,v:.3})},slip(){tone(900,.5,{type:'triangle',to:110,v:.25})},
 giggle(){pig.giggle()},
 rage(){for(let i=0;i<4;i++)tone(180+i*40,.22,{type:'sawtooth',to:420+i*50,at:i*.2,v:.16})},
 win(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.18,{at:i*.11,type:'triangle',v:.3}))},
 lose(){[392,349,311,220].forEach((f,i)=>tone(f,.24,{at:i*.17,type:'triangle',v:.28}))}};
// 任何一个声音出错都不能打断游戏
sfx.tone=tone;
for(const o of[pig,sfx])for(const k of Object.keys(o)){const f=o[k];o[k]=(...a)=>{try{f(...a)}catch(e){console.warn('声音出错',e)}}}

module.exports={audio,resume,suspend,setMute,setQuiet,levels,music,pig,sfx,tone:sfx.tone,ready:()=>!!ac};
