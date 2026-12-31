// 所有微信接口都收在这里，其他文件不直接碰 wx
const canvas=wx.createCanvas(); // 第一次创建的是屏幕画布，之后创建的都是离屏画布
const newCanvas=()=>wx.createCanvas();

// 字体：fonts/title.ttf 只含游戏里用到的字，改文案后要重新生成（见 README）
let family=null;
try{family=wx.loadFont('fonts/title.ttf')}catch(e){}
const font=(family?`"${family}",`:'')+'"PingFang SC","Microsoft YaHei",sans-serif';

function screen(){ // 屏幕尺寸，以及右上角胶囊按钮、底部横条占的位置（单位：屏幕像素）
 const i=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync(),w=i.windowWidth,h=i.windowHeight;
 let c=null;try{c=wx.getMenuButtonBoundingClientRect()}catch(e){}
 const top=i.statusBarHeight||20,a=i.safeArea;
 return{w,h,dpr:i.pixelRatio||1,bottom:a&&a.bottom>0?Math.max(0,h-a.bottom):0,capsule:c&&c.bottom>0?{top:c.top,bottom:c.bottom}:{top:top+4,bottom:top+36}};
}

const KEY='muddy-pig';
function readSave(){try{return wx.getStorageSync(KEY)||null}catch(e){return null}}
function writeSave(o){wx.setStorage({key:KEY,data:o,fail(){}})}

function vibrate(p){const long=Array.isArray(p);(long?wx.vibrateLong:wx.vibrateShort)(long?{fail(){}}:{type:'medium',fail(){}})}
const createAudio=()=>wx.createWebAudioContext?wx.createWebAudioContext():null; // 基础库 2.19.0 起支持，更低版本没有声音

// 只有正式版才按顺序解锁关卡；开发版、体验版和模拟器里全部打开，方便试玩
let testing=false,develop=false;try{const v=wx.getAccountInfoSync().miniProgram.envVersion;testing=v!=='release';develop=v==='develop'}catch(e){} // develop：开发者工具和预览

function bind(on){
 const each=fn=>e=>{for(const t of e.changedTouches)fn({id:t.identifier,x:t.clientX,y:t.clientY})};
 wx.onTouchStart(each(on.down));wx.onTouchMove(each(on.move));
 wx.onTouchEnd(each(t=>on.up(t,false)));wx.onTouchCancel(each(t=>on.up(t,true)));
 wx.onHide(on.hide);wx.onShow(on.show);
 if(wx.onAudioInterruptionEnd)wx.onAudioInterruptionEnd(on.show); // 接完电话恢复声音
 if(wx.onWindowResize)wx.onWindowResize(on.resize);
 if(wx.onKeyDown){wx.onKeyDown(e=>on.key(e.key,true));wx.onKeyUp(e=>on.key(e.key,false))}
}
// ---------- 分享 ----------
const COVER='images/share.jpg'; // 默认分享图，5:4
function snapshot(c){ // 把画布存成分享图，失败就用默认图
 try{return c.toTempFilePathSync({x:0,y:0,width:c.width,height:c.height,destWidth:c.width,destHeight:c.height,fileType:'jpg',quality:.9})||COVER}catch(e){return COVER}
}
const share=(title,imageUrl=COVER)=>{if(wx.shareAppMessage)wx.shareAppMessage({title,imageUrl,query:'from=share'})};
function shareMenu(title){ // 右上角菜单里的“转发”和“分享到朋友圈”；朋友圈目前只有安卓支持
 if(wx.showShareMenu)wx.showShareMenu({menus:['shareAppMessage','shareTimeline'],fail(){}});
 if(wx.onShareAppMessage)wx.onShareAppMessage(()=>({title:title(),imageUrl:COVER,query:'from=share'}));
 if(wx.onShareTimeline)wx.onShareTimeline(()=>({title:title(),imageUrl:COVER,query:'from=timeline'}));
}

// ---------- 云开发，只有排行榜用到 ----------
let cloudOn=false;
function callCloud(env,name,data){
 return new Promise((ok,no)=>{
  if(!wx.cloud)throw Error('这个微信版本不支持云开发');
  if(!cloudOn){wx.cloud.init({env});cloudOn=true}
  wx.cloud.callFunction({name,data,success:r=>r.result&&!r.result.error?ok(r.result):no(r.result),fail:no});
 });
}
module.exports={develop,snapshot,share,shareMenu,callCloud,canvas,newCanvas,font,screen,readSave,writeSave,vibrate,createAudio,bind,testing};
