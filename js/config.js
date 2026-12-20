import { specClass, uvLabel } from './utils.js';
export const PRESETS = [
  { id:'earth',    name:'Earth (baseline)',            g:1.0,  T:5778, P:1.0, uv:40 }, // Moderate UV
  { id:'trappist', name:'TRAPPIST-1e',                 g:0.93, T:2566, P:1.2, uv:72 }, // High flare UV
  { id:'proxima',  name:'Proxima Centauri b',          g:1.1,  T:3042, P:0.8, uv:92 }, // Extreme UV
  { id:'kepler',   name:'Kepler-452b (Super-Earth)',   g:1.6,  T:5757, P:2.0, uv:40 }, // Moderate UV
  { id:'gliese',   name:'Gliese 667 Cc',               g:1.3,  T:3350, P:1.5, uv:68 }  // High UV
];
export const SLIDERS = [ // slider definitions
  { k:'g',  name:'Surface gravity',      min:0.3,  max:3.0,  step:0.05, lo:'0.3 g',          hi:'3.0 g',          fmt:v=>v.toFixed(2)+' g' },
  { k:'T',  name:'Host star temperature',min:2500, max:7500, step:50,   lo:'2,500 K red dwarf', hi:'7,500 K F-type', fmt:v=>v.toLocaleString('en-US')+' K, '+specClass(v) },
  { k:'P',  name:'Atmospheric density',  min:0.1,  max:5.0,  step:0.1,  lo:'0.1 atm',        hi:'5.0 atm',        fmt:v=>v.toFixed(1)+' atm' },
  { k:'uv', name:'Radiation / UV index', min:0,    max:100,  step:1,    lo:'Low',            hi:'Extreme',        fmt:v=>uvLabel(v)+' ('+v+')' }
];

