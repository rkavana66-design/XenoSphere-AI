import { specClass, uvLabel } from './utils.js';
import { floraParams } from './flora.js';
export function renderReport(S, floraMeta, glow){
  const {g,T,P,uv}=S,m=floraMeta,morph=floraParams(g).morph,H=m.h*6,glowOn=glow>.3,uvl=uvLabel(uv).toLowerCase();
  const prefix=morph==='bulb'?'High-Gravity':morph==='spire'?'Low-G':'Mid-Gravity';
  const starAdj=T<3800?'Infrared':T<5200?'Amber':T<6500?'Verdant':'Prismatic';
  const noun=morph==='bulb'?'Basin':morph==='spire'?'Spire Forest':(P>2.5?'Canopy Jungle':'Savanna Thicket');
  document.getElementById('biome').textContent=[prefix,glowOn?'Bioluminescent':'',starAdj,noun].filter(Boolean).join(' ');
  document.getElementById('tag').textContent=`${specClass(T)} host star at ${T.toLocaleString('en-US')} K, ${g.toFixed(2)} g, ${P.toFixed(1)} atm, ${uvl} UV`;
  const stat=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
  document.getElementById('stats').innerHTML=
    stat('about '+H.toFixed(0)+' m','Typical plant height (Earth tree: 20 m)')+
    stat('about '+(m.r*12).toFixed(1)+' m','Trunk base diameter')+
    stat('about '+(m.w*6).toFixed(0)+' m','Canopy span')+
    stat(Math.round(glow*100)+'%','Bioluminescence output');
  const height=morph==='spire'
    ?`At ${g.toFixed(2)} g a plant carries little weight, and sap needs less pressure to reach the top. Selection rewards height, so the flora climbs to ${(H/20).toFixed(1)}× an Earth tree on slender, spiralling trunks. Branches wind around the stem so every tier catches light without shading the one below.`
    :morph==='bulb'
    ?`At ${g.toFixed(2)} g, every extra metre of height costs more structural material and pumping energy, and tall stems buckle under their own weight. The flora stays squat, about ${(H/20).toFixed(1)}× Earth height, and spreads into wide bulbous canopies that keep the centre of mass low.`
    :`Near Earth gravity, structural cost and light competition are balanced. The flora grows to ${(H/20).toFixed(1)}× Earth tree height with ordinary branching trunks and rounded canopies.`;
  const thick=morph==='bulb'
    ?`Trunks are buttressed and thick, because compressive load scales with gravity. Wide bases also pool water and nutrients under the heavy canopy.`
    :morph==='spire'
    ?`Stems stay thin and light. Low load means little woody reinforcement is needed, which saves energy for growth and reproduction.`
    :`Trunk girth follows the usual balance between load and growth cost.`;
  const pig=T<3800
    ?`A ${T.toLocaleString('en-US')} K star emits most of its energy in the near-infrared and very little blue light. Leaves evolved broad-spectrum pigments that absorb nearly every photon they receive, so they look black, dark violet or crimson.`
    :T<5200
    ?`Amber K-type light is rich in red but still has usable green. Plants run a mix of olive and teal pigments to harvest both bands.`
    :T<6500
    ?`Light peaks in the visible range, so emerald chlorophyll-like pigments work efficiently, as they do on Earth.`
    :`Blue-white F-type light carries extra short-wave energy. Plants wear cyan and golden screening pigments that scatter the excess and protect their photosystems.`;
  const glw=glowOn
    ?`Strong ${uvl} UV in a ${P.toFixed(1)} atm atmosphere drives bioluminescence. Fluorescent compounds in the veins and tips convert damaging UV into harmless visible light, and the dense air supplies the oxidant these reactions need. The glow also attracts pollinators in a dim sky.`
    :uv>=60&&P<1.5
    ?`${uvl[0].toUpperCase()+uvl.slice(1)} UV reaches the surface, but the thin air (${P.toFixed(1)} atm) lacks the oxidant supply for sustained glowing. Plants rely on dark screening pigments and thick cuticles instead.`
    :`UV stress is mild for this atmosphere, so plants have no reason to pay the energy cost of glowing. They stay matte.`;
  const atm=P>2.5?`The thick atmosphere scatters light into a heavy haze and spreads heat evenly, which favours dense, jungle-like growth.`
    :P<.5?`The thin atmosphere gives long, clear sight lines and weak winds, so flora invests little in structural flexibility.`
    :`A moderate atmosphere gives a mild haze and steady winds. Plants sway to shed stress, and relief is shaped by ${g<1?'low gravity, with steeper terrain':'higher gravity, with flatter terrain'}.`;
  document.getElementById('notes').innerHTML=
    [['Height and structure',height],['Trunk thickness',thick],['Pigmentation',pig],['Glow',glw],['Atmosphere and terrain',atm]]
      .map(([h,p])=>`<h3>${h}</h3><p>${p}</p>`).join('');
}

