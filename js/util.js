// 通用小工具
const {PI,sin,cos,hypot,min,max,abs,sqrt,atan2,random:rnd}=Math,TAU=PI*2;
const clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,pick=a=>a[rnd()*a.length|0];
module.exports={PI,sin,cos,hypot,min,max,abs,sqrt,atan2,rnd,TAU,clamp,lerp,pick};
