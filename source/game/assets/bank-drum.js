
function mountDrum(root, setting, commit) {
  const ins = root.querySelector('.instrument'), drum = ins.querySelector('.drum-housing');
  const ap = drum.querySelector('.drum-aperture'), barrel = drum.querySelector('.drum-barrel');
  const tag = drum.querySelector('.drum-tag');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const values = Array.from({ length: setting.max - setting.min + 1 }, (_, n) => setting.min + n);
  if (!values.includes(setting.value)) { values.push(setting.value); values.sort((a, b) => a - b); }
  const n = values.length, show = v => setting.label(v) + '%';
  const at = (v, fn) => { const keep = RULES.rate; RULES.rate = v / 100; try { return fn(); } finally { RULES.rate = keep; } };
  let index = values.indexOf(setting.value), pos = index, drag = null, frame = 0;
  let width = 0, pitch = 0, step = 0, faces = [], on = null;
  const near = i => clamp(Math.round(i), 0, n - 1);

  // the line under the columns: what the interest being set would do, while you hold the drum
  function preview(v, on) {
    if (setting.onPreview) { setting.onPreview(v, on); return; }
    const el = $('bankOutlook'); if (!el) return;
    el.classList.toggle('pending', !!on);
    if (!on) { el.innerHTML = kc(at(values[index], termsWords)); return; }   // (the value set on it, which may not be in force yet)
    const w = at(v, termsWords);
    const lead = typeof winHTML === 'function' ? winHTML('banker', 'outlookPending', { rate: show(v) }) : `At ${show(v)}:`;
    el.innerHTML = kc(`<b>${lead}</b> ${w.charAt(0).toLowerCase()}${w.slice(1)}`);
  }
  // the faces, a seventh of the window wide (34 to 60 px), and blank ones beyond the ends
  function layout() {
    width = ap.clientWidth; if (!width) return;
    pitch = clamp(width / 7, 34, 60); step = pitch / (width / 2);
    barrel.style.setProperty('--pitch', pitch + 'px');
    const extra = Math.ceil(Math.PI / (2 * step)) + 1, frag = document.createDocumentFragment();
    faces = [];
    for (let i = -extra; i < n + extra; i++) {
      const f = document.createElement('span'), real = i >= 0 && i < n;
      f.className = 'drum-face' + (real && values[i] % 5 === 0 ? ' five' : '') + (real ? '' : ' blank');
      if (real) f.innerHTML = `<span class="n">${setting.label(values[i])}</span><span class="u">%</span>`;
      faces.push({ f, i }); frag.append(f);
    }
    barrel.replaceChildren(frag);
    on = null; draw();
  }
  // each face where the turning drum puts it: as wide as it looks from in front, faded out towards the edges; the one
  // between the marks larger, with its unit
  function draw() {
    if (!pitch) return;
    const r = width / 2, half = Math.PI / 2;
    for (const { f, i } of faces) {
      const a = (i - pos) * step;
      f.hidden = Math.abs(a) >= half + step / 2; if (f.hidden) continue;
      const L = r * (1 + Math.sin(Math.max(-half, a - step / 2))), R = r * (1 + Math.sin(Math.min(half, a + step / 2)));
      const k = (R - L) / pitch;
      f.style.transform = `translateX(${L.toFixed(2)}px) scaleX(${k.toFixed(4)})`;
      f.style.setProperty('--o', clamp((k - .42) / .4, 0, 1).toFixed(3));
    }
    const mid = faces.find(q => q.i === near(pos))?.f;
    if (mid !== on) { on?.classList.remove('on'); mid?.classList.add('on'); on = mid; }
    const v = values[drag ? near(pos) : index];   // (not held: the value set, while the drum turns to it)
    tag.textContent = show(v);
    drum.setAttribute('aria-valuenow', v); drum.setAttribute('aria-valuetext', setting.describe(v));
  }
  // after you let go, the drum turns into its notch
  function settle() {
    cancelAnimationFrame(frame);
    if (reduced.matches || Math.abs(index - pos) < .001) { pos = index; draw(); return; }
    const from = pos, t0 = performance.now();
    const go = now => { const t = clamp((now - t0) / 170, 0, 1); pos = index + (from - index) * (1 - t) ** 3; draw(); if (t < 1) frame = requestAnimationFrame(go); };
    frame = requestAnimationFrame(go);
  }
  function choose(i) {
    const changed = index !== i;
    index = i; setting.value = values[i];
    preview(values[i], false);
    commit(values[i], changed);
  }
  function finish(apply) {
    if (!drag) return;
    const { id } = drag; drag = null;
    ins.classList.remove('held');
    if (apply) choose(near(pos)); else preview(values[index], false);
    if (drum.hasPointerCapture(id)) drum.releasePointerCapture(id);
    settle();
  }
  drum.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || e.button !== 0 || !pitch) return;
    cancelAnimationFrame(frame);   // (not prevented, so that a mouse focuses it as a click does: no keyboard ring)
    pos = index; drag = { id: e.pointerId, x: e.clientX, p: index };
    drum.setPointerCapture(e.pointerId);
    ins.classList.add('held'); draw(); preview(values[index], true);
  });
  drum.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    const was = near(pos);
    pos = clamp(drag.p - (e.clientX - drag.x) / pitch, 0, n - 1); draw();
    if (near(pos) !== was) { preview(values[near(pos)], true); Sound.tick(); }
  });
  drum.addEventListener('pointerup', e => { if (e.pointerId === drag?.id) finish(true); });
  for (const type of ['pointercancel', 'lostpointercapture']) drum.addEventListener(type, e => { if (e.pointerId === drag?.id) finish(false); });
  drum.addEventListener('contextmenu', e => e.preventDefault());
  drum.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drag) { e.preventDefault(); e.stopPropagation(); finish(false); return; }
    if (drag) return;
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -n, End: n };
    if (!(e.key in steps)) return;
    e.preventDefault(); choose(clamp(index + steps[e.key], 0, n - 1)); settle();
  });

  const controls = root.querySelector('.split') || root.querySelector('.act');
  let tap = null;
  const onStart = e => { const b = e.target.closest('button'), t = e.touches[0]; tap = b && e.touches.length === 1 ? { b, id: t.identifier, x: t.clientX, y: t.clientY } : null; };
  const onMove = e => { const t = e.touches[0]; if (tap && (e.touches.length !== 1 || Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 8)) tap = null; };
  const onCancel = () => { tap = null; };
  const onEnd = e => {
    const button = tap?.b, t = e.changedTouches[0];
    const activate = button && t.identifier === tap.id && !e.touches.length && e.cancelable && button.contains(document.elementFromPoint(t.clientX, t.clientY));
    tap = null;
    if (activate) { e.preventDefault(); button.click(); }
  };
  controls.addEventListener('touchstart', onStart, { passive: true });
  controls.addEventListener('touchmove', onMove, { passive: true });
  controls.addEventListener('touchcancel', onCancel);
  controls.addEventListener('touchend', onEnd, { passive: false });
  const cancel = () => finish(false), onVisibility = () => { if (document.hidden) cancel(); };
  window.addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', onVisibility);
  ins.querySelector('.setting-name').innerHTML = setting.name;
  ins.querySelector('.ends').textContent = typeof winRaw === 'function'
    ? winRaw('banker', 'drumRange', { min: setting.label(values[0]), max: setting.label(values[n - 1]) })
    : setting.label(values[0]) + ' to ' + setting.label(values[n - 1]) + '%';
  drum.setAttribute('aria-valuemin', values[0]); drum.setAttribute('aria-valuemax', values[n - 1]);
  const ro = new ResizeObserver(() => { if (ap.clientWidth !== width) layout(); keepPopIn(); });
  ro.observe(ap); ro.observe(root);
  layout();
  return () => {
    window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', onVisibility);
    ro.disconnect(); finish(false); cancelAnimationFrame(frame);
  };
}
