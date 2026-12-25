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
let testing=false;try{testing=wx.getAccountInfoSync().miniProgram.envVersion!=='release'}catch(e){}

function bind(on){
 const each=fn=>e=>{for(const t of e.changedTouches)fn({id:t.identifier,x:t.clientX,y:t.clientY})};
 wx.onTouchStart(each(on.down));wx.onTouchMove(each(on.move));
 wx.onTouchEnd(each(t=>on.up(t,false)));wx.onTouchCancel(each(t=>on.up(t,true)));
 wx.onHide(on.hide);wx.onShow(on.show);
 if(wx.onAudioInterruptionEnd)wx.onAudioInterruptionEnd(on.show); // 接完电话恢复声音
 if(wx.onWindowResize)wx.onWindowResize(on.resize);
 if(wx.onKeyDown){wx.onKeyDown(e=>on.key(e.key,true));wx.onKeyUp(e=>on.key(e.key,false))}
}
module.exports={canvas,newCanvas,font,screen,readSave,writeSave,vibrate,createAudio,bind,testing};
