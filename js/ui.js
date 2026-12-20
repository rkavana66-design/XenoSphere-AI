/* Builds the preset dropdown and sliders, and keeps them in sync with the state object. */
import { PRESETS, SLIDERS } from './config.js';

export function initUI(state, onChange) {
  const sel = document.getElementById('preset'), box = document.getElementById('sliders');
  sel.innerHTML = PRESETS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')
    + '<option value="custom">Custom world</option>';
  box.innerHTML = SLIDERS.map(s => `
    <div class="sl">
      <div class="top"><label for="s_${s.k}">${s.name}</label><output class="val" id="v_${s.k}" for="s_${s.k}"></output></div>
      <input type="range" id="s_${s.k}" min="${s.min}" max="${s.max}" step="${s.step}">
      <div class="rng"><span>${s.lo}</span><span>${s.hi}</span></div>
    </div>`).join('');

  const show = s => {
    const txt = s.fmt(state[s.k]);
    document.getElementById('v_' + s.k).textContent = txt;
    document.getElementById('s_' + s.k).setAttribute('aria-valuetext', txt);
  };
  const sync = () => SLIDERS.forEach(s => { document.getElementById('s_' + s.k).value = state[s.k]; show(s); });

  SLIDERS.forEach(s => document.getElementById('s_' + s.k).addEventListener('input', e => {
    state[s.k] = parseFloat(e.target.value);
    show(s); sel.value = 'custom'; onChange();
  }));
  sel.addEventListener('change', () => {
    const p = PRESETS.find(p => p.id === sel.value);
    if (!p) return;
    Object.assign(state, { g: p.g, T: p.T, P: p.P, uv: p.uv });
    sync(); onChange();
  });

  return { setPreset(id) { sel.value = id; const p = PRESETS.find(p => p.id === id); Object.assign(state, { g: p.g, T: p.T, P: p.P, uv: p.uv }); sync(); } };
}
