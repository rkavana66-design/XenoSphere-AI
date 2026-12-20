import * as THREE from 'three';

/* Pure helpers: maths, seeded RNG, noise, star colour. No DOM access. */
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>t*t*(3-2*t);
export const specClass=T=>T<3700?'M-type':T<5200?'K-type':T<6000?'G-type':'F-type';
export const uvLabel=v=>v<20?'Low':v<50?'Moderate':v<75?'High':'Extreme';
export function mulberry32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// Value noise + fBm (Simplex-style layered noise, dependency-free)
export const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
export function vnoise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);
  return lerp(lerp(hash(ix,iy),hash(ix+1,iy),fx),lerp(hash(ix,iy+1),hash(ix+1,iy+1),fx),fy)}
export function fbm(x,y){let a=.5,f=1,s=0;for(let i=0;i<4;i++){s+=a*vnoise(x*f,y*f);f*=2.03;a*=.5}return s}

// Black-body temperature to RGB (Tanner Helland approximation), nudged toward deep red-orange for cool stars
export function starColor(T){
  const t=T/100,c=v=>clamp(v,0,255)/255;
  const r=t<=66?255:329.7*Math.pow(t-60,-.1332);
  const g=t<=66?99.47*Math.log(t)-161.1:288.1*Math.pow(t-60,-.0755);
  const b=t>=66?255:t<=19?0:138.5*Math.log(t-10)-305;
  const col=new THREE.Color().setRGB(c(r),c(g),c(b),THREE.SRGBColorSpace);
  if(T<4000) col.lerp(new THREE.Color('#ff4a12'),(1-(T-2500)/1500)*.55);
  return col;
}
// Interpolate between colour keyframes keyed by star temperature
export function sampleKeys(keys,T){
  let i=0;while(i<keys.length-2&&T>keys[i+1].T)i++;
  const a=keys[i],b=keys[i+1],f=clamp((T-a.T)/(b.T-a.T));
  return a.c.map((h,j)=>new THREE.Color(h).lerp(new THREE.Color(b.c[j]),f));
}
