const {sin,cos,hypot,sqrt,lerp}=require('./util');

// ---------- 小猪身体：球面上的 160 个点，每个点记自己有多脏 ----------
const N=160,PT=[...Array(N)].map((_,i)=>{const z=1-(2*i+1)/N,r=sqrt(1-z*z),a=i*2.399963;return[r*cos(a),r*sin(a),z]});
const PARTS=[['猪屁股',[-1,0,0]],['猪鼻子',[1,0,0]],['脑门',[.7,0,.7]],['后背',[0,0,1]],['圆肚皮',[0,0,-1]],['左边小腰',[0,1,0]],['右边小腰',[0,-1,0]]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const ap=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];
const mul=(a,b)=>{const o=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)o.push(a[i*3]*b[j]+a[i*3+1]*b[j+3]+a[i*3+2]*b[j+6]);return o};
const rot=(x,y,z,t)=>{const c=cos(t),s=sin(t),k=1-c;return[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k]};
const upright=h=>[cos(h),-sin(h),0,sin(h),cos(h),0,0,0,1];
function ease(m,t,a){ // 慢慢站回正常姿势
 const o=m.map((v,i)=>lerp(v,t[i],a)+(i===1?.0007:0));
 let x=[o[0],o[3],o[6]],z=[o[2],o[5],o[8]],l=hypot(...x)||1;x=x.map(v=>v/l);
 let d=dot(x,z);z=z.map((v,i)=>v-d*x[i]);l=hypot(...z);if(l<.01)return t;z=z.map(v=>v/l);
 const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 return[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]];
}
module.exports={N,PT,PARTS,dot,ap,mul,rot,upright,ease};
